// Card copy for the artist and gallery plans. Numbers and caps come from the
// plan catalog. The free highlight week and the social lines are the approved
// placement and marketing benefits.

import { TOP_ARTIST_UPGRADE_MONTHLY_CENTS, galleryPlanById, type GalleryPlanId } from "@/lib/gallery-plans";
import { formatTierPrice, planById, type SellerPlan, type SellerTierId } from "@/lib/tiers";

export const SOCIAL_FEATURES_NOTE = "Social features are curated and scheduled by UpSycle.";

export const FREE_HIGHLIGHT_WEEK: Record<SellerTierId, string> = {
  TIER_1: "One free highlight week a month on the home page",
  TIER_2: "One free highlight week a month on a subcategory page",
  TIER_3: "One free highlight week a month on a category page",
};

/** One social line per artist plan. Capacity is stated as "up to" or "eligible". */
export const ARTIST_SOCIAL_LINE: Record<SellerTierId, string> = {
  TIER_1:
    "Up to one dedicated feed spotlight (post or reel) a quarter on Instagram, TikTok, Facebook, and Pinterest, a monthly Instagram Story, and first priority on paid social spotlights",
  TIER_2: "A monthly Instagram Story, and eligible for quarterly themed collector roundups",
  TIER_3: "Eligible for themed collector roundups, and for Story reshares when you tag @upsyclemarket",
};

export const GALLERY_ROUNDUP_LINE = "Roster artists are eligible for themed collector roundups.";

export const GALLERY_FEATURE_LINE = "Up to one gallery feature a quarter.";

/**
 * Monthly homepage gallery feature for Showcase and Enterprise, beside the
 * included quarterly feature.
 *
 * TODO(pricing): no price for the monthly cadence is defined in this repo.
 * Leave GALLERY_FEATURE_MONTHLY_CENTS unset until Victoria approves one.
 * Do not invent a dollar amount. A number in that env var is cents.
 */
export function galleryFeatureMonthlyCents(
  env: string | undefined = process.env.GALLERY_FEATURE_MONTHLY_CENTS,
): number | null {
  const raw = env?.trim();
  if (!raw) return null;
  const cents = Number(raw);
  if (!Number.isInteger(cents) || cents < 0) return null;
  return cents;
}

export function galleryFeatureMonthlyLine(cents: number | null = galleryFeatureMonthlyCents()): string {
  if (cents == null) return "A monthly gallery feature is also available. Its price is not set yet.";
  return `A monthly gallery feature is ${wholeDollars(cents)} a month.`;
}

const GALLERY_FEATURE_PLANS = new Set<GalleryPlanId>(["SHOWCASE", "ENTERPRISE"]);

export interface PlanCardCopy {
  intro: string;
  bullets: string[];
}

function listingsLine(plan: SellerPlan): string {
  const works = plan.comparison.shopProducts.toLowerCase();
  if (plan.comparison.listings === "Unlimited") {
    return `Unlimited listings, and ${works} works on your artist page`;
  }
  return `${plan.comparison.listings} listings, and ${works} works on your artist page`;
}

function spotlightLine(plan: SellerPlan): string {
  if (plan.id === "TIER_1") return `${plan.comparison.lottery} in the weekly spotlight`;
  if (plan.id === "TIER_2") {
    return `Featured on category pages, with ${plan.comparison.lottery.toLowerCase()} in the weekly spotlight`;
  }
  return `${plan.comparison.lottery} in the weekly spotlight lottery`;
}

function recognitionLine(plan: SellerPlan): string {
  if (plan.id === "TIER_1") {
    return `${plan.comparison.search} search ranking, the ${plan.comparison.badge} badge, a monthly newsletter feature, and full sales and traffic`;
  }
  if (plan.id === "TIER_2") {
    return `The ${plan.comparison.badge} badge and ${plan.comparison.analytics.toLowerCase()}`;
  }
  return `A standard shop page, with ${plan.comparison.photos.toLowerCase()} photos per listing, and paid highlight spots when you want them`;
}

function wholeDollars(cents: number): string {
  const amount = cents / 100;
  if (Number.isInteger(amount)) return `$${new Intl.NumberFormat("en-US").format(amount)}`;
  return formatTierPrice(cents);
}

export function artistPlanCard(id: SellerTierId): PlanCardCopy {
  const plan = planById(id);
  const bullets = [
    FREE_HIGHLIGHT_WEEK[id],
    ARTIST_SOCIAL_LINE[id],
    spotlightLine(plan),
    listingsLine(plan),
    recognitionLine(plan),
  ];
  return { intro: plan.audience, bullets };
}

export function galleryPlanCard(id: GalleryPlanId): PlanCardCopy {
  const plan = galleryPlanById(id);
  const bullets = [
    "One plan for the roster. Each artist is reviewed individually.",
    "Exhibition visibility for every artist, and no commission on sales.",
    `Move any artist to Masterwork visibility for ${wholeDollars(TOP_ARTIST_UPGRADE_MONTHLY_CENTS)} a month.`,
    GALLERY_ROUNDUP_LINE,
  ];
  if (GALLERY_FEATURE_PLANS.has(id)) {
    bullets.push(`${GALLERY_FEATURE_LINE} ${galleryFeatureMonthlyLine()}`);
  }
  return { intro: `For a gallery of ${plan.summary}.`, bullets };
}
