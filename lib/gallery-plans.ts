// Gallery plan prices. Annual billing uses the same interval rule as artist
// plans: annualPriceCents is monthly × ANNUAL_MONTHS_BILLED (10), which
// includes two months. Studio $79, Collective $149, and Showcase $299 become
// $790, $1,490, and $2,990 a year.

import { ANNUAL_MONTHS_BILLED, annualPriceCents, type BillingInterval } from "@/lib/tiers";

export type GalleryPlanId = "STUDIO" | "COLLECTIVE" | "SHOWCASE" | "ENTERPRISE";

export interface GalleryPlan {
  id: GalleryPlanId;
  name: string;
  summary: string;
  monthlyPriceCents: number;
  /** Extra monthly cents for each artist above 30. Enterprise only. */
  extraArtistMonthlyCents: number;
}

export const GALLERY_PLANS: GalleryPlan[] = [
  {
    id: "STUDIO",
    name: "Studio",
    summary: "2 to 5 artists",
    monthlyPriceCents: 7900,
    extraArtistMonthlyCents: 0,
  },
  {
    id: "COLLECTIVE",
    name: "Collective",
    summary: "6 to 15 artists",
    monthlyPriceCents: 14900,
    extraArtistMonthlyCents: 0,
  },
  {
    id: "SHOWCASE",
    name: "Showcase",
    summary: "16 to 30 artists",
    monthlyPriceCents: 29900,
    extraArtistMonthlyCents: 0,
  },
  {
    id: "ENTERPRISE",
    name: "Enterprise",
    summary: "31 or more artists",
    monthlyPriceCents: 29900,
    extraArtistMonthlyCents: 800,
  },
];

export const TOP_ARTIST_UPGRADE_MONTHLY_CENTS = 1200;

export const FOUNDING_GALLERY_CAP = 20;
export const FOUNDING_GALLERY_FREE_DAYS = 90;
export const FOUNDING_GALLERY_DISCOUNT_PERCENT = 25;
export const FOUNDING_GALLERY_DISCOUNT_MONTHS = 9;

export const GALLERY_ANNUAL_NOTE = `Annual billing is ${ANNUAL_MONTHS_BILLED} times the monthly price, which includes two months.`;

const BY_ID = new Map(GALLERY_PLANS.map((plan) => [plan.id, plan]));

export function isGalleryPlanId(value: string | null | undefined): value is GalleryPlanId {
  return value === "STUDIO" || value === "COLLECTIVE" || value === "SHOWCASE" || value === "ENTERPRISE";
}

export function galleryPlanById(id: GalleryPlanId): GalleryPlan {
  const plan = BY_ID.get(id);
  if (!plan) throw new Error(`Unknown gallery plan ${id}`);
  return plan;
}

export function suggestedGalleryPlan(artistCount: number): GalleryPlanId {
  if (artistCount <= 5) return "STUDIO";
  if (artistCount <= 15) return "COLLECTIVE";
  if (artistCount <= 30) return "SHOWCASE";
  return "ENTERPRISE";
}

export function galleryPriceCents(
  planId: GalleryPlanId,
  interval: BillingInterval,
  artistCount: number,
): number {
  const plan = galleryPlanById(planId);
  const base = interval === "year" ? annualPriceCents(plan.monthlyPriceCents) : plan.monthlyPriceCents;
  if (plan.extraArtistMonthlyCents <= 0) return base;
  const extraArtists = Math.max(0, artistCount - 30);
  const extraUnit =
    interval === "year" ? annualPriceCents(plan.extraArtistMonthlyCents) : plan.extraArtistMonthlyCents;
  return base + extraArtists * extraUnit;
}

export function topArtistUpgradeCents(interval: BillingInterval): number {
  return interval === "year" ? annualPriceCents(TOP_ARTIST_UPGRADE_MONTHLY_CENTS) : TOP_ARTIST_UPGRADE_MONTHLY_CENTS;
}

function wholeDollars(cents: number): string {
  const amount = cents / 100;
  const body = Number.isInteger(amount)
    ? new Intl.NumberFormat("en-US").format(amount)
    : new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);
  return `$${body}`;
}

/** Primary price line. Enterprise is a starting price plus a per-artist charge, not the Showcase price. */
export function galleryPlanHeadline(planId: GalleryPlanId, interval: BillingInterval): string {
  const plan = galleryPlanById(planId);
  const base = interval === "year" ? annualPriceCents(plan.monthlyPriceCents) : plan.monthlyPriceCents;
  const period = interval === "year" ? "/yr" : "/mo";
  if (plan.extraArtistMonthlyCents <= 0) return `${wholeDollars(base)}${period}`;
  const extra = interval === "year" ? annualPriceCents(plan.extraArtistMonthlyCents) : plan.extraArtistMonthlyCents;
  return `from ${wholeDollars(base)}${period} + ${wholeDollars(extra)} per artist past 30`;
}
