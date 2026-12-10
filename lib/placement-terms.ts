// Paid highlight prices and the 28-day cycle they reserve.
// Weekly prices are unchanged. A four-week spot is every week of that cycle.
// Stripe lookup keys follow the seller-plan pattern (a stable key, not a
// price id in the repo). The three four-week keys can be overridden with env
// vars; weekly keys stay in code.

export type PlacementPage = "HOME" | "SUBCATEGORY" | "CATEGORY";
export type PaidPlacementTerm = "WEEK" | "CYCLE";

export const CYCLE_WEEK_COUNT = 4;
export const CYCLE_LENGTH_DAYS = CYCLE_WEEK_COUNT * 7;

export const PAID_SLOT_PRICE_CENTS: Record<PlacementPage, number> = {
  HOME: 999,
  SUBCATEGORY: 799,
  CATEGORY: 599,
};

export const PAID_SLOT_CYCLE_PRICE_CENTS: Record<PlacementPage, number> = {
  HOME: 3499,
  SUBCATEGORY: 2799,
  CATEGORY: 2099,
};

const FOUR_WEEK_LOOKUP_ENV: Record<PlacementPage, string> = {
  HOME: "STRIPE_PLACEMENT_HOME_4WEEK_LOOKUP_KEY",
  SUBCATEGORY: "STRIPE_PLACEMENT_SUBCATEGORY_4WEEK_LOOKUP_KEY",
  CATEGORY: "STRIPE_PLACEMENT_CATEGORY_4WEEK_LOOKUP_KEY",
};

export const PLACEMENT_LOOKUP_KEYS: Record<PlacementPage, Record<PaidPlacementTerm, string>> = {
  HOME: { WEEK: "upsycle_placement_home_week", CYCLE: "upsycle_placement_home_4week" },
  SUBCATEGORY: { WEEK: "upsycle_placement_subcategory_week", CYCLE: "upsycle_placement_subcategory_4week" },
  CATEGORY: { WEEK: "upsycle_placement_category_week", CYCLE: "upsycle_placement_category_4week" },
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function placementSlotPriceCents(pageType: PlacementPage, term: PaidPlacementTerm = "WEEK"): number {
  return term === "CYCLE" ? PAID_SLOT_CYCLE_PRICE_CENTS[pageType] : PAID_SLOT_PRICE_CENTS[pageType];
}

/** Dollars saved against buying the same spot one week at a time. */
export function placementCycleSavingsCents(pageType: PlacementPage): number {
  return PAID_SLOT_PRICE_CENTS[pageType] * CYCLE_WEEK_COUNT - PAID_SLOT_CYCLE_PRICE_CENTS[pageType];
}

export function placementLookupEnvName(pageType: PlacementPage): string {
  return FOUR_WEEK_LOOKUP_ENV[pageType];
}

export function placementLookupKey(
  pageType: PlacementPage,
  term: PaidPlacementTerm,
  env: Record<string, string | undefined> = process.env,
): string {
  if (term === "CYCLE") {
    const override = env[FOUR_WEEK_LOOKUP_ENV[pageType]]?.trim();
    if (override) return override;
  }
  return PLACEMENT_LOOKUP_KEYS[pageType][term];
}

export function isPaidPlacementTerm(value: unknown): value is PaidPlacementTerm {
  return value === "WEEK" || value === "CYCLE";
}

export function utcDate(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function addUtcDays(date: Date, days: number): Date {
  const copy = utcDate(date);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

export function weekKey(date: Date): string {
  return utcDate(date).toISOString().slice(0, 10);
}

export function coveredWeekKeys(startsAt: Date, weekCount: number): string[] {
  const first = utcDate(startsAt);
  return Array.from({ length: Math.max(0, weekCount) }, (_, index) => weekKey(addUtcDays(first, index * 7)));
}

export function bookingCoversWeek(startsAt: Date, weekCount: number, weekStart: Date): boolean {
  return coveredWeekKeys(startsAt, weekCount).includes(weekKey(weekStart));
}

export interface CycleClock {
  anchor: Date;
  cycleLengthDays: number;
}

export interface FourWeekWindow {
  open: boolean;
  weekStarts: string[];
  reason: string | null;
}

/** A four-week purchase is the whole cycle, and only when this period is its first week. */
export function fourWeekWindow(pendingStartsAt: Date, clock: CycleClock): FourWeekWindow {
  if (clock.cycleLengthDays !== CYCLE_LENGTH_DAYS) {
    return {
      open: false,
      weekStarts: [],
      reason: "Four-week spots follow the 28-day cycle.",
    };
  }
  const lengthMs = clock.cycleLengthDays * DAY_MS;
  let index = Math.floor((utcDate(pendingStartsAt).getTime() - utcDate(clock.anchor).getTime()) / lengthMs);
  if (!Number.isFinite(index)) index = 0;
  const cycleStart = new Date(utcDate(clock.anchor).getTime() + index * lengthMs);
  const weekStarts = coveredWeekKeys(cycleStart, CYCLE_WEEK_COUNT);
  if (weekKey(pendingStartsAt) !== weekKey(cycleStart)) {
    return {
      open: false,
      weekStarts,
      reason: "Four-week spots open on the first week of a cycle.",
    };
  }
  return { open: true, weekStarts, reason: null };
}

export interface CapacityHold {
  sellerId: string;
  weekStarts: string[];
}

export type ReserveDecision = "ok" | "full" | "already";

export function reserveDecision(input: {
  capacity: number;
  holds: CapacityHold[];
  sellerId: string;
  weekStarts: string[];
}): ReserveDecision {
  for (const week of input.weekStarts) {
    const onWeek = input.holds.filter((hold) => hold.weekStarts.includes(week));
    if (onWeek.some((hold) => hold.sellerId === input.sellerId)) return "already";
    if (onWeek.length >= input.capacity) return "full";
  }
  return "ok";
}

export function remainingOnWeeks(capacity: number, holds: CapacityHold[], weekStarts: string[]): number {
  if (weekStarts.length === 0) return 0;
  const counts = weekStarts.map((week) => holds.filter((hold) => hold.weekStarts.includes(week)).length);
  return Math.max(0, capacity - Math.max(...counts));
}

/** Later weeks of a four-week purchase are $0 so the price is not counted four times. */
export function slotPriceCents(term: PaidPlacementTerm | "INCLUDED", isFirstWeek: boolean, priceCents: number): number {
  if (term === "CYCLE" && !isFirstWeek) return 0;
  return priceCents;
}

export function placementTermLabel(term: "WEEK" | "CYCLE" | "INCLUDED"): string {
  if (term === "CYCLE") return "4-week slot";
  if (term === "INCLUDED") return "included week";
  return "one week";
}
