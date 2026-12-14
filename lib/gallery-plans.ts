// Gallery plan prices. Annual billing uses the same interval rule as artist
// plans: annualPriceCents is monthly × ANNUAL_MONTHS_BILLED (10), which
// includes two months. Studio $79, Collective $149, and Showcase $299 become
// $790, $1,490, and $2,990 a year.

import { ANNUAL_MONTHS_BILLED, TRIAL_DAYS, annualPriceCents, type BillingInterval } from "@/lib/tiers";

/** Month, year, or Showcase's three-month cadence. */
export type GalleryBillingInterval = BillingInterval | "quarter";

/**
 * Stripe recurring shape for a quarterly Showcase plan: every 3 months.
 * interval_count is 3. The interval itself stays "month".
 */
export const SHOWCASE_QUARTER_INTERVAL_COUNT = 3;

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
    // TODO(pricing): this monthly amount is still a placeholder. Do not replace
    // it with a guessed figure. Quarterly billing uses this same placeholder
    // times SHOWCASE_QUARTER_INTERVAL_COUNT, charged every 3 months.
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
/** Attached by a subscription schedule after the free months, not during them. */
export const FOUNDING_GALLERY_COUPON_ID = "founding_gallery_25off_9mo";
export const FOUNDING_GALLERY_METADATA_KEY = "founding_gallery";

export const GALLERY_ANNUAL_NOTE = `Annual billing is ${ANNUAL_MONTHS_BILLED} times the monthly price, which includes two months.`;

/** Regular gallery subscriptions. Founding galleries keep FOUNDING_GALLERY_FREE_DAYS. */
export function galleryTrialDays(founding: boolean): number {
  return founding ? FOUNDING_GALLERY_FREE_DAYS : TRIAL_DAYS;
}

export interface GalleryFaqItem {
  question: string;
  answer: string;
}

/** Gallery FAQ copy. The trial length and founding offer come from this file. */
export function galleryFaqItems(): GalleryFaqItem[] {
  return [
    {
      question: "What work can a gallery list?",
      answer:
        "UpSycle Market accepts only original work created by the artist. AI-generated work is not permitted, including work from artists on a gallery roster. A listing found to be AI-generated will be removed and may lead to account removal.",
    },
    {
      question: "When does a gallery plan start billing?",
      answer: `After a ${TRIAL_DAYS}-day free trial, whether you pay monthly or annually. Showcase can also be billed every 3 months. ${GALLERY_ANNUAL_NOTE} The first ${FOUNDING_GALLERY_CAP} galleries receive 3 months free, then ${FOUNDING_GALLERY_DISCOUNT_PERCENT}% off for ${FOUNDING_GALLERY_DISCOUNT_MONTHS} months. That offer applies to the plan, not to add-ons.`,
    },
  ];
}

const BY_ID = new Map(GALLERY_PLANS.map((plan) => [plan.id, plan]));

export function isGalleryPlanId(value: string | null | undefined): value is GalleryPlanId {
  return value === "STUDIO" || value === "COLLECTIVE" || value === "SHOWCASE" || value === "ENTERPRISE";
}

/** Catalog lookup key. The Checkout line uses this Price so the name comes from the product, not the plan code. */
export function galleryPlanLookupKey(planId: GalleryPlanId, interval: BillingInterval): string {
  const cadence = interval === "year" ? "annual" : "monthly";
  return `upsycle_gallery_${planId.toLowerCase()}_${cadence}`;
}

/** Enterprise artists past 30. Quantity is the extra count, so the product name stays in the catalog. */
export function galleryExtraArtistLookupKey(interval: BillingInterval): string {
  return interval === "year" ? "upsycle_gallery_enterprise_extra_annual" : "upsycle_gallery_enterprise_extra_monthly";
}

export function galleryBasePriceCents(planId: GalleryPlanId, interval: BillingInterval): number {
  const plan = galleryPlanById(planId);
  return interval === "year" ? annualPriceCents(plan.monthlyPriceCents) : plan.monthlyPriceCents;
}

export function galleryExtraArtistPriceCents(planId: GalleryPlanId, interval: BillingInterval): number {
  const plan = galleryPlanById(planId);
  if (plan.extraArtistMonthlyCents <= 0) return 0;
  return interval === "year" ? annualPriceCents(plan.extraArtistMonthlyCents) : plan.extraArtistMonthlyCents;
}

export function galleryExtraArtistCount(planId: GalleryPlanId, artistCount: number): number {
  if (galleryPlanById(planId).extraArtistMonthlyCents <= 0) return 0;
  return Math.max(0, artistCount - 30);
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

export const GALLERY_PLAN_BANDS: Record<GalleryPlanId, { min: number; max: number | null }> = {
  STUDIO: { min: 2, max: 5 },
  COLLECTIVE: { min: 6, max: 15 },
  SHOWCASE: { min: 16, max: 30 },
  ENTERPRISE: { min: 31, max: null },
};

export function planFitsArtistCount(planId: GalleryPlanId, artistCount: number): boolean {
  const band = GALLERY_PLAN_BANDS[planId];
  if (!Number.isInteger(artistCount) || artistCount < band.min) return false;
  if (band.max !== null && artistCount > band.max) return false;
  return true;
}

export function galleryPlanBandMessage(planId: GalleryPlanId): string {
  const band = GALLERY_PLAN_BANDS[planId];
  const range = band.max === null ? `${band.min} or more artists` : `${band.min}–${band.max} artists`;
  return `${galleryPlanById(planId).name} is for ${range}.`;
}

/** A roster can list fewer artists than the declared total, but not more than the plan allows. */
export function rosterFitsPlan(planId: GalleryPlanId, rosterCount: number): boolean {
  const band = GALLERY_PLAN_BANDS[planId];
  if (rosterCount < 0) return false;
  if (band.max !== null && rosterCount > band.max) return false;
  return true;
}

export type GalleryCheckoutDecision =
  | { action: "checkout" }
  | { action: "portal" }
  | { action: "reject"; status: 400 | 409; error: string };

const GALLERY_LIVE_STATUSES = new Set(["ACTIVE", "TRIALING", "PAST_DUE"]);

export function galleryCheckoutDecision(input: {
  billingStatus: string;
  stripeSubscriptionId: string | null;
  hasCustomer: boolean;
  plan: GalleryPlanId;
  artistCount: number;
  openCheckoutSession: boolean;
}): GalleryCheckoutDecision {
  const subscribed = Boolean(input.stripeSubscriptionId) && GALLERY_LIVE_STATUSES.has(input.billingStatus);
  if (subscribed) {
    if (!input.hasCustomer) {
      return {
        action: "reject",
        status: 409,
        error: "This gallery already has a plan. Plan changes open in the billing portal.",
      };
    }
    return { action: "portal" };
  }
  if (!planFitsArtistCount(input.plan, input.artistCount)) {
    return { action: "reject", status: 400, error: galleryPlanBandMessage(input.plan) };
  }
  if (input.openCheckoutSession) {
    return {
      action: "reject",
      status: 409,
      error: "A checkout is already open. Finish it or wait for it to expire before starting another.",
    };
  }
  return { action: "checkout" };
}

export function parseGalleryBillingInterval(
  planId: GalleryPlanId,
  value: string | null | undefined,
): GalleryBillingInterval {
  if (value === "year") return "year";
  if (value === "quarter") return planId === "SHOWCASE" ? "quarter" : "month";
  return "month";
}

export function galleryStripeRecurring(interval: GalleryBillingInterval): {
  interval: "month" | "year";
  interval_count: number;
} {
  if (interval === "quarter") return { interval: "month", interval_count: SHOWCASE_QUARTER_INTERVAL_COUNT };
  if (interval === "year") return { interval: "year", interval_count: 1 };
  return { interval: "month", interval_count: 1 };
}

export function showcasePriceLookupKey(interval: "month" | "quarter"): string {
  return interval === "quarter" ? "upsycle_gallery_showcase_quarterly" : "upsycle_gallery_showcase_monthly";
}

/** Quarterly total for Showcase. It is the monthly placeholder times 3, not a new rate. */
export function showcaseQuarterlyPriceCents(): number {
  return galleryPlanById("SHOWCASE").monthlyPriceCents * SHOWCASE_QUARTER_INTERVAL_COUNT;
}

export function galleryPriceCents(
  planId: GalleryPlanId,
  interval: GalleryBillingInterval,
  artistCount: number,
): number {
  if (interval === "quarter") {
    if (planId !== "SHOWCASE") return galleryPriceCents(planId, "month", artistCount);
    return showcaseQuarterlyPriceCents();
  }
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
export function galleryPlanHeadline(planId: GalleryPlanId, interval: GalleryBillingInterval): string {
  if (interval === "quarter" && planId !== "SHOWCASE") {
    return `${galleryPlanHeadline(planId, "month")} · quarterly billing is Showcase only`;
  }
  if (interval === "quarter") {
    return `${wholeDollars(showcaseQuarterlyPriceCents())} every 3 months`;
  }
  const plan = galleryPlanById(planId);
  const base = interval === "year" ? annualPriceCents(plan.monthlyPriceCents) : plan.monthlyPriceCents;
  const period = interval === "year" ? "/yr" : "/mo";
  if (plan.extraArtistMonthlyCents <= 0) return `${wholeDollars(base)}${period}`;
  const extra = interval === "year" ? annualPriceCents(plan.extraArtistMonthlyCents) : plan.extraArtistMonthlyCents;
  return `from ${wholeDollars(base)}${period} + ${wholeDollars(extra)} per artist past 30`;
}
