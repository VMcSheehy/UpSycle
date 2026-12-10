// Writes a paid booking or an included-week claim, and copies it onto each
// weekly period it covers. Capacity is checked again inside the transaction.

import type { PlacementPageType, PlacementTerm, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { PAID_SLOT_COUNT } from "@/lib/placement";
import {
  addUtcDays,
  bookingCoversWeek,
  coveredWeekKeys,
  reserveDecision,
  slotPriceCents,
  weekKey,
  type CapacityHold,
  type PaidPlacementTerm,
} from "@/lib/placement-terms";

type Tx = Prisma.TransactionClient;

export interface PaidBookingInput {
  periodId: string;
  pageType: PlacementPageType;
  categoryId: string | null;
  sellerProfileId: string;
  stripePaymentId: string;
  term: PaidPlacementTerm;
  priceCents: number;
  weekStarts: string[];
}

function holdFromBooking(booking: {
  sellerProfileId: string;
  startsAt: Date;
  weekCount: number;
  term: PlacementTerm;
  pageType: PlacementPageType;
}): CapacityHold | null {
  if (booking.term === "INCLUDED" && booking.pageType === "HOME") return null;
  return {
    sellerId: booking.sellerProfileId,
    weekStarts: coveredWeekKeys(booking.startsAt, booking.weekCount),
  };
}

export async function loadCapacityHolds(
  pageType: PlacementPageType,
  categoryId: string | null,
  weekStarts: string[],
): Promise<CapacityHold[]> {
  if (weekStarts.length === 0) return [];
  const earliest = new Date(`${weekStarts[0]}T00:00:00.000Z`);
  const latest = new Date(`${weekStarts[weekStarts.length - 1]}T00:00:00.000Z`);
  const [bookings, periods] = await Promise.all([
    prisma.placementBooking.findMany({
      where: {
        pageType,
        categoryId,
        startsAt: { lte: latest, gte: addUtcDays(earliest, -21) },
      },
    }),
    prisma.placementPeriod.findMany({
      where: { startsAt: { gte: earliest, lte: addUtcDays(latest, 1) } },
    }),
  ]);
  const holds = bookings.flatMap((booking) => {
    const hold = holdFromBooking(booking);
    return hold ? [hold] : [];
  });
  const periodIds = periods.map((period) => period.id);
  if (periodIds.length === 0) return holds;
  const slots = await prisma.featuredSlotPurchase.findMany({
    where: { periodId: { in: periodIds }, pageType, categoryId, bookingId: null },
    select: { sellerProfileId: true, periodId: true },
  });
  for (const slot of slots) {
    const period = periods.find((row) => row.id === slot.periodId);
    if (!period) continue;
    holds.push({ sellerId: slot.sellerProfileId, weekStarts: [weekKey(period.startsAt)] });
  }
  return holds;
}

async function nextOpenSlot(
  tx: Tx,
  periodId: string,
  pageType: PlacementPageType,
  categoryId: string | null,
): Promise<number | null> {
  const taken = await tx.featuredSlotPurchase.findMany({
    where: { periodId, pageType, categoryId },
    select: { slotNumber: true },
  });
  const takenSet = new Set(taken.map((slot) => slot.slotNumber));
  for (let number = 1; number <= PAID_SLOT_COUNT; number += 1) {
    if (!takenSet.has(number)) return number;
  }
  return null;
}

export async function placeBookingOnPeriod(
  tx: Tx,
  booking: {
    id: string;
    sellerProfileId: string;
    pageType: PlacementPageType;
    categoryId: string | null;
    term: PlacementTerm;
    startsAt: Date;
    weekCount: number;
    priceCents: number;
    stripePaymentId: string | null;
  },
  period: { id: string; startsAt: Date },
): Promise<{ id: string } | null> {
  if (booking.term === "INCLUDED" && booking.pageType === "HOME") return null;
  if (!bookingCoversWeek(booking.startsAt, booking.weekCount, period.startsAt)) return null;

  const existing = await tx.featuredSlotPurchase.findFirst({
    where: {
      periodId: period.id,
      pageType: booking.pageType,
      categoryId: booking.categoryId,
      sellerProfileId: booking.sellerProfileId,
    },
    select: { id: true },
  });
  if (existing) return existing;

  const slotNumber = await nextOpenSlot(tx, period.id, booking.pageType, booking.categoryId);
  if (slotNumber === null) return null;

  const first = weekKey(booking.startsAt) === weekKey(period.startsAt);
  return tx.featuredSlotPurchase.create({
    data: {
      periodId: period.id,
      pageType: booking.pageType,
      categoryId: booking.categoryId,
      slotNumber,
      sellerProfileId: booking.sellerProfileId,
      priceCents: slotPriceCents(booking.term === "INCLUDED" ? "INCLUDED" : booking.term, first, booking.priceCents),
      isRandomFill: false,
      term: booking.term,
      bookingId: booking.id,
      stripePaymentId: first ? booking.stripePaymentId : null,
    },
    select: { id: true },
  });
}

export async function materializeBookingsForPeriod(
  tx: Tx,
  period: { id: string; startsAt: Date },
): Promise<void> {
  const bookings = await tx.placementBooking.findMany({
    where: { startsAt: { lte: period.startsAt, gte: addUtcDays(period.startsAt, -21) } },
  });
  for (const booking of bookings) {
    await placeBookingOnPeriod(tx, booking, period);
  }
}

export async function sellerIdsReservedFor(
  tx: Tx,
  pageType: PlacementPageType,
  categoryId: string | null,
  weekStart: Date,
): Promise<Set<string>> {
  const bookings = await tx.placementBooking.findMany({
    where: {
      pageType,
      categoryId,
      startsAt: { lte: weekStart, gte: addUtcDays(weekStart, -21) },
    },
    select: { sellerProfileId: true, startsAt: true, weekCount: true, term: true, pageType: true },
  });
  const ids = new Set<string>();
  for (const booking of bookings) {
    if (booking.term === "INCLUDED" && booking.pageType === "HOME") continue;
    if (bookingCoversWeek(booking.startsAt, booking.weekCount, weekStart)) ids.add(booking.sellerProfileId);
  }
  return ids;
}

export async function recordPaidPlacement(input: PaidBookingInput): Promise<{ id: string } | null> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${input.stripePaymentId})::bigint)`;
    const already = await tx.placementBooking.findUnique({
      where: { stripePaymentId: input.stripePaymentId },
      select: { id: true },
    });
    if (already) return already;

    const period = await tx.placementPeriod.findUnique({ where: { id: input.periodId } });
    if (!period || weekKey(period.startsAt) !== input.weekStarts[0]) return null;

    const latest = new Date(`${input.weekStarts[input.weekStarts.length - 1]}T00:00:00.000Z`);
    const bookings = await tx.placementBooking.findMany({
      where: {
        pageType: input.pageType,
        categoryId: input.categoryId,
        startsAt: { lte: latest, gte: addUtcDays(period.startsAt, -21) },
      },
    });
    const holds = bookings.flatMap((booking) => {
      const hold = holdFromBooking(booking);
      return hold ? [hold] : [];
    });
    const periods = await tx.placementPeriod.findMany({
      where: { startsAt: { gte: period.startsAt, lte: addUtcDays(latest, 1) } },
      select: { id: true, startsAt: true },
    });
    const looseSlots = await tx.featuredSlotPurchase.findMany({
      where: {
        periodId: { in: periods.map((row) => row.id) },
        pageType: input.pageType,
        categoryId: input.categoryId,
        bookingId: null,
      },
      select: { sellerProfileId: true, periodId: true },
    });
    for (const slot of looseSlots) {
      const row = periods.find((periodRow) => periodRow.id === slot.periodId);
      if (!row) continue;
      holds.push({ sellerId: slot.sellerProfileId, weekStarts: [weekKey(row.startsAt)] });
    }

    if (reserveDecision({ capacity: PAID_SLOT_COUNT, holds, sellerId: input.sellerProfileId, weekStarts: input.weekStarts }) !== "ok") {
      return null;
    }

    const booking = await tx.placementBooking.create({
      data: {
        sellerProfileId: input.sellerProfileId,
        pageType: input.pageType,
        categoryId: input.categoryId,
        term: input.term,
        startsAt: period.startsAt,
        weekCount: input.weekStarts.length,
        priceCents: input.priceCents,
        stripePaymentId: input.stripePaymentId,
      },
    });
    const placed = await placeBookingOnPeriod(tx, booking, period);
    if (!placed) {
      throw new Error("Paid placement had room in the plan but not on the open week.");
    }
    return { id: booking.id };
  });
}
