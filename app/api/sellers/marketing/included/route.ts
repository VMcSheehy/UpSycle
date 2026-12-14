// Reserves the one highlight week included with the seller's plan.
// Top Artist claims a homepage week (this replaces the automatic week).
// Featured Artist claims a subcategory week. Artist claims a category week.
// A second week in the same month is refused. Nothing carries into next month.

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import type { PlacementPageType } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { resolveSellerAuth, sellerAuthErrorResponse } from "@/lib/seller-auth";
import { PAID_SLOT_COUNT } from "@/lib/placement";
import { loadCapacityHolds, placeBookingOnPeriod } from "@/lib/placement-booking";
import {
  homeClaimFits,
  includedClaimDecision,
  includedClaimError,
  includedHighlightForTier,
  monthWeeks,
} from "@/lib/included-highlight";
import { reserveDecision, weekKey } from "@/lib/placement-terms";
import { monthKeyFromDate, weeksInMonth } from "@/lib/top-artist-rotation";
import { publicArtistShopWhere } from "@/lib/public-catalog";
import type { SellerTierId } from "@/lib/tiers";

interface ClaimBody {
  weekIndex?: number;
  categoryId?: string | null;
}

export async function POST(request: NextRequest) {
  const auth = await resolveSellerAuth();
  if (!auth.ok) return sellerAuthErrorResponse(auth.failure);

  let body: ClaimBody;
  try {
    body = (await request.json()) as ClaimBody;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const weekIndex = body.weekIndex;
  if (!Number.isInteger(weekIndex)) {
    return NextResponse.json({ error: "Choose a week this month." }, { status: 400 });
  }

  const now = new Date();
  const monthKey = monthKeyFromDate(now);
  const highlight = includedHighlightForTier(auth.seller.tier as SellerTierId);
  const categoryId = highlight.needsCategory ? (body.categoryId ?? null) : null;
  const week = monthWeeks(monthKey).find((row) => row.weekIndex === weekIndex);

  const [subscription, existing, category] = await Promise.all([
    prisma.sellerSubscription.findUnique({ where: { sellerProfileId: auth.seller.sellerProfileId } }),
    prisma.placementBooking.findFirst({
      where: { sellerProfileId: auth.seller.sellerProfileId, term: "INCLUDED", monthKey },
    }),
    categoryId ? prisma.category.findUnique({ where: { id: categoryId }, select: { id: true, parentId: true } }) : Promise.resolve(null),
  ]);

  let hasCategory = false;
  if (highlight.pageType === "SUBCATEGORY" && category?.parentId) {
    const count = await prisma.product.count({
      where: { sellerProfileId: auth.seller.sellerProfileId, categoryId: category.id },
    });
    hasCategory = count > 0;
  } else if (highlight.pageType === "CATEGORY" && category && !category.parentId) {
    const count = await prisma.product.count({
      where: {
        sellerProfileId: auth.seller.sellerProfileId,
        category: { OR: [{ id: category.id }, { parentId: category.id }] },
      },
    });
    hasCategory = count > 0;
  }

  const fitsCapacity = await claimFits({
    sellerProfileId: auth.seller.sellerProfileId,
    pageType: highlight.pageType,
    categoryId,
    weekIndex: weekIndex as number,
    sunday: week?.sunday ?? null,
    now,
  });

  const existingSunday = existing ? monthWeeks(monthKey).find((row) => row.weekIndex === existing.weekIndex)?.sunday : null;
  const decision = includedClaimDecision({
    status: subscription?.status ?? "CANCELED",
    monthKey,
    currentMonthKey: monthKey,
    week,
    now,
    alreadyClaimed: Boolean(existing),
    existingWeekHasStarted: existingSunday ? existingSunday.getTime() <= now.getTime() : false,
    needsCategory: highlight.needsCategory,
    hasCategory: highlight.needsCategory ? hasCategory : true,
    fitsCapacity,
  });
  const error = includedClaimError(decision);
  if (error || !week?.sunday) {
    return NextResponse.json({ error: error ?? "Choose a week this month." }, { status: 409 });
  }

  try {
    await prisma.$transaction(async (tx) => {
      if (existing) {
        await tx.placementBooking.delete({ where: { id: existing.id } });
      }
      const booking = await tx.placementBooking.create({
        data: {
          sellerProfileId: auth.seller.sellerProfileId,
          pageType: highlight.pageType,
          categoryId,
          term: "INCLUDED",
          startsAt: week.sunday!,
          weekCount: 1,
          priceCents: 0,
          monthKey,
          weekIndex: week.weekIndex,
        },
      });
      if (highlight.pageType !== "HOME") {
        const periods = await tx.placementPeriod.findMany({
          where: { startsAt: week.sunday!, status: { in: ["PENDING", "ACTIVE"] } },
        });
        for (const period of periods) {
          await placeBookingOnPeriod(tx, booking, period);
        }
      }
    });
  } catch (err) {
    console.error("Included highlight claim failed", err);
    return NextResponse.json({ error: "That week could not be reserved." }, { status: 409 });
  }

  return NextResponse.json({ ok: true, monthKey, weekIndex });
}

async function claimFits(input: {
  sellerProfileId: string;
  pageType: PlacementPageType;
  categoryId: string | null;
  weekIndex: number;
  sunday: Date | null;
  now: Date;
}): Promise<boolean> {
  if (input.pageType === "HOME") {
    const monthKey = monthKeyFromDate(input.now);
    const { weekCount } = weeksInMonth(input.now);
    const [artists, claims] = await Promise.all([
      prisma.sellerProfile.findMany({
        where: { tier: "TIER_1", ...publicArtistShopWhere(input.now) },
        select: { id: true },
      }),
      prisma.placementBooking.findMany({
        where: { term: "INCLUDED", pageType: "HOME", monthKey },
        select: { sellerProfileId: true, weekIndex: true },
      }),
    ]);
    return homeClaimFits(
      artists,
      weekCount,
      claims.flatMap((claim) =>
        claim.weekIndex === null ? [] : [{ sellerId: claim.sellerProfileId, weekIndex: claim.weekIndex }],
      ),
      input.sellerProfileId,
      input.weekIndex,
    );
  }
  if (!input.sunday || !input.categoryId) return false;
  const key = weekKey(input.sunday);
  const holds = await loadCapacityHolds(input.pageType, input.categoryId, [key]);
  return (
    reserveDecision({
      capacity: PAID_SLOT_COUNT,
      holds: holds.filter((hold) => hold.sellerId !== input.sellerProfileId),
      sellerId: input.sellerProfileId,
      weekStarts: [key],
    }) === "ok"
  );
}
