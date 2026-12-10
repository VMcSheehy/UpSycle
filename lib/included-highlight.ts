// One highlight week a month, included with the plan. It does not roll over.
// Top Artist: a homepage week. That is the existing guaranteed homepage week,
// so a claim replaces the automatic week instead of adding a second one.
// Featured Artist: a subcategory week. Artist: a category week.
// Paid weekly and four-week spots are extra and use the paid slot capacity.

import type { SellerTierId } from "@/lib/tiers";
import { TOP_ARTIST_HOME_SLOTS, weeksInMonth } from "@/lib/top-artist-rotation";
import { addUtcDays, utcDate, type PlacementPage } from "@/lib/placement-terms";

export const INCLUDED_WEEK_STATUSES = ["ACTIVE", "TRIALING", "COMPED"] as const;

export interface IncludedHighlight {
  pageType: PlacementPage;
  /** Seller must pick a category. Homepage claims do not. */
  needsCategory: boolean;
  place: string;
}

export function includedHighlightForTier(tier: SellerTierId): IncludedHighlight {
  if (tier === "TIER_1") {
    return { pageType: "HOME", needsCategory: false, place: "homepage" };
  }
  if (tier === "TIER_2") {
    return { pageType: "SUBCATEGORY", needsCategory: true, place: "subcategory page" };
  }
  return { pageType: "CATEGORY", needsCategory: true, place: "category page" };
}

export function includedWeekCopy(tier: SellerTierId): string {
  const highlight = includedHighlightForTier(tier);
  return `Your plan includes one ${highlight.place} week each month. It does not roll over. Paid weekly and four-week spots are extra.`;
}

export interface HomeWeekPlan<T extends { id: string }> {
  weeks: T[][];
  unscheduled: T[];
}

/**
 * Claims are seated first, up to the homepage capacity. Everyone else is
 * spread across the weeks that still have room. A claimed artist is not also
 * given an automatic week.
 */
export function planIncludedHomeWeeks<T extends { id: string }>(
  artists: T[],
  weekCount: number,
  claims: { sellerId: string; weekIndex: number }[],
  capacity = TOP_ARTIST_HOME_SLOTS,
): HomeWeekPlan<T> {
  const count = Math.max(1, weekCount);
  const byId = new Map(artists.map((artist) => [artist.id, artist]));
  const weeks: T[][] = Array.from({ length: count }, () => []);
  const placed = new Set<string>();

  for (const claim of claims) {
    const artist = byId.get(claim.sellerId);
    if (!artist || placed.has(artist.id)) continue;
    if (claim.weekIndex < 0 || claim.weekIndex >= count) continue;
    if (weeks[claim.weekIndex].length >= capacity) continue;
    weeks[claim.weekIndex].push(artist);
    placed.add(artist.id);
  }

  const remaining = artists
    .filter((artist) => !placed.has(artist.id))
    .sort((a, b) => a.id.localeCompare(b.id));
  for (const artist of remaining) {
    let target = -1;
    let smallest = Infinity;
    for (let index = 0; index < weeks.length; index += 1) {
      if (weeks[index].length >= capacity) continue;
      if (weeks[index].length < smallest) {
        smallest = weeks[index].length;
        target = index;
      }
    }
    if (target === -1) break;
    weeks[target].push(artist);
    placed.add(artist.id);
  }

  return {
    weeks,
    unscheduled: artists.filter((artist) => !placed.has(artist.id)),
  };
}

export function homeClaimFits<T extends { id: string }>(
  artists: T[],
  weekCount: number,
  claims: { sellerId: string; weekIndex: number }[],
  sellerId: string,
  weekIndex: number,
  capacity = TOP_ARTIST_HOME_SLOTS,
): boolean {
  const plan = planIncludedHomeWeeks(
    artists,
    weekCount,
    [...claims.filter((claim) => claim.sellerId !== sellerId), { sellerId, weekIndex }],
    capacity,
  );
  return plan.weeks[weekIndex]?.some((artist) => artist.id === sellerId) ?? false;
}

export interface MonthWeek {
  weekIndex: number;
  start: Date;
  endExclusive: Date;
  /** The Sunday placement week inside this block, when the block contains one. */
  sunday: Date | null;
}

export function monthWeeks(monthKey: string): MonthWeek[] {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return [];
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return [];
  const probe = new Date(Date.UTC(year, month - 1, 1));
  const { weekCount } = weeksInMonth(probe);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const weeks: MonthWeek[] = [];
  for (let weekIndex = 0; weekIndex < weekCount; weekIndex += 1) {
    const startDay = weekIndex * 7 + 1;
    if (startDay > lastDay) break;
    const start = new Date(Date.UTC(year, month - 1, startDay));
    const endDay = Math.min(lastDay, startDay + 6);
    const endExclusive = new Date(Date.UTC(year, month - 1, endDay + 1));
    let sunday: Date | null = null;
    for (let cursor = utcDate(start); cursor < endExclusive; cursor = addUtcDays(cursor, 1)) {
      if (cursor.getUTCDay() === 0) {
        sunday = cursor;
        break;
      }
    }
    weeks.push({ weekIndex, start, endExclusive, sunday });
  }
  return weeks;
}

export function placementWeekHasEnded(sunday: Date, now: Date): boolean {
  return addUtcDays(sunday, 7).getTime() <= now.getTime();
}

export type IncludedClaimBlock =
  | "ok"
  | "inactive"
  | "wrong_month"
  | "past"
  | "no_sunday"
  | "already"
  | "full"
  | "category";

export function includedClaimDecision(input: {
  status: string;
  monthKey: string;
  currentMonthKey: string;
  week: MonthWeek | undefined;
  now: Date;
  alreadyClaimed: boolean;
  existingWeekHasStarted: boolean;
  needsCategory: boolean;
  hasCategory: boolean;
  fitsCapacity: boolean;
}): IncludedClaimBlock {
  if (!INCLUDED_WEEK_STATUSES.includes(input.status as (typeof INCLUDED_WEEK_STATUSES)[number])) return "inactive";
  if (input.monthKey !== input.currentMonthKey) return "wrong_month";
  if (!input.week) return "past";
  if (!input.week.sunday) return "no_sunday";
  if (placementWeekHasEnded(input.week.sunday, input.now)) return "past";
  if (input.alreadyClaimed && input.existingWeekHasStarted) return "already";
  if (input.needsCategory && !input.hasCategory) return "category";
  if (!input.fitsCapacity) return "full";
  return "ok";
}

export function includedClaimError(block: IncludedClaimBlock): string | null {
  switch (block) {
    case "ok":
      return null;
    case "inactive":
      return "The included week is part of an active plan.";
    case "wrong_month":
      return "The included week is only for this month. It does not roll over.";
    case "past":
      return "That week has already passed.";
    case "no_sunday":
      return "That week does not include a placement week.";
    case "already":
      return "You already reserved your included week this month.";
    case "full":
      return "That week is full. Choose another week.";
    case "category":
      return "Choose a page you have work on.";
  }
}
