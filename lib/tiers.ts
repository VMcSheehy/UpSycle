// Single source of truth for seller plan prices. Signup, the seller
// dashboard, Stripe lookup keys, and the seed all read this file.
//
// Launch prices: Tier 1 $39.99/mo, Tier 2 $24.99/mo, Tier 3 $14.99/mo.
// Annual prices are 10x the monthly price (two months included).
// Gallery plans and Trade Pro are not in this catalog.
//
// Highlight prices are in lib/placement-terms.ts. A later tier-priced add-on
// can still use upsycle_addon_<name>_t1, _t2, and _t3.

import { placementSlotPriceCents } from "@/lib/placement-terms";

/** Regular seller trial. Founding Artist keeps FOUNDING_OFFER.trialDays. */
export const TRIAL_DAYS = 14;

export const ANNUAL_MONTHS_BILLED = 10;

/**
 * Approved annual billing. Annual price = monthly price × monthsBilled.
 * That is 10 months billed and 2 months included. Change
 * ANNUAL_MONTHS_BILLED in this file, then run `npm run stripe:setup` with a
 * test key. Do not point that script at a live key.
 */
export const ANNUAL_PRICING = {
  monthsFree: 12 - ANNUAL_MONTHS_BILLED,
  monthsBilled: ANNUAL_MONTHS_BILLED,
  summary: "Annual billing is 10 times the monthly price, which includes two months.",
} as const;

export type SellerTierId = "TIER_1" | "TIER_2" | "TIER_3";

export type BillingInterval = "month" | "year";

export interface PlanComparison {
  listings: string;
  shopProducts: string;
  photos: string;
  lottery: string;
  placement: string;
  search: string;
  badge: string;
  newsletter: string;
  analytics: string;
  paidHighlights: string;
}

export interface SellerPlan {
  id: SellerTierId;
  tierLabel: string;
  name: string;
  /** Monthly price in cents. */
  monthlyPriceCents: number;
  audience: string;
  popular: boolean;
  pickerSummary: string;
  highlights: string[];
  comparison: PlanComparison;
}

export const SELLER_PLANS: SellerPlan[] = [
  {
    id: "TIER_1",
    tierLabel: "Tier 1",
    name: "Masterwork",
    monthlyPriceCents: 3999,
    audience: "For established artists with about $2,000 or more a month in sales.",
    popular: false,
    pickerSummary: "One free homepage week every month, best lottery odds, unlimited listings.",
    highlights: [
      "1 homepage week every month, included",
      "Paid weekly and 4-week spots are extra",
      "Best weekly spotlight lottery odds",
      "Sold pieces stay visible for 7 days",
      "Unlimited listings",
      "Up to 30 works on the artist page",
      "Top search ranking",
      "Masterwork badge",
    ],
    comparison: {
      listings: "Unlimited",
      shopProducts: "Up to 30",
      photos: "Up to 15",
      lottery: "Best odds",
      placement: "1 homepage week every month",
      search: "Highest",
      badge: "Masterwork",
      newsletter: "Monthly feature",
      analytics: "Full sales & traffic",
      paidHighlights: "Extra",
    },
  },
  {
    id: "TIER_2",
    tierLabel: "Tier 2",
    name: "Exhibition",
    monthlyPriceCents: 2499,
    audience: "For artists ready to be discovered on category pages.",
    popular: true,
    pickerSummary: "Most popular. One free subcategory week every month and up to 50 listings.",
    highlights: [
      "1 subcategory week every month, included",
      "Paid weekly and 4-week spots are extra",
      "Featured on category pages",
      "Medium weekly spotlight lottery odds",
      "Sold pieces stay visible for 7 days",
      "Up to 50 listings",
      "Up to 20 works on the artist page",
      "Exhibition badge",
      "Basic sales stats",
    ],
    comparison: {
      listings: "Up to 50",
      shopProducts: "Up to 20",
      photos: "Up to 10",
      lottery: "Medium odds",
      placement: "1 subcategory week every month",
      search: "Above Tier 3",
      badge: "Exhibition",
      newsletter: "Rotation",
      analytics: "Basic stats",
      paidHighlights: "Extra",
    },
  },
  {
    id: "TIER_3",
    tierLabel: "Tier 3",
    name: "Atelier",
    monthlyPriceCents: 1499,
    audience: "For artists beginning on UpSycle, with sales up to about $500 a month.",
    popular: false,
    pickerSummary: "A standard shop, one free category week every month, and a lottery entry.",
    highlights: [
      "1 category week every month, included",
      "Paid weekly and 4-week spots are extra",
      "A standard shop page",
      "An entry in the weekly spotlight lottery",
      "Sold pieces stay visible for 7 days",
      "Up to 15 listings",
      "Up to 12 works on the artist page",
    ],
    comparison: {
      listings: "Up to 15",
      shopProducts: "Up to 12",
      photos: "Up to 5",
      lottery: "Standard entry",
      placement: "1 category week every month",
      search: "Standard",
      badge: "—",
      newsletter: "—",
      analytics: "—",
      paidHighlights: "Extra",
    },
  },
];

export const COMPARISON_ROWS: { key: keyof PlanComparison; label: string }[] = [
  { key: "listings", label: "Listings" },
  { key: "shopProducts", label: "Works on artist page" },
  { key: "photos", label: "Photos per listing" },
  { key: "lottery", label: "Weekly spotlight lottery" },
  { key: "placement", label: "Featured placement" },
  { key: "search", label: "Search ranking" },
  { key: "badge", label: "Badge on shop & products" },
  { key: "newsletter", label: "Newsletter & social" },
  { key: "analytics", label: "Analytics" },
  { key: "paidHighlights", label: "Paid highlight spots" },
];

/** Stripe product tax code: General - Services. Not tangible goods (txcd_99999999). */
export const SELLER_PLAN_TAX_CODE = "txcd_20030000";

export const SELLER_PLAN_TAX_CODE_NAME = "General - Services";

/**
 * Founding Artist: 90 days free, then 50% off for 9 months, then full price.
 * The coupon is attached after the free period, not during it. There is no
 * lifetime price lock. The cap is 50 sellers.
 */
export const FOUNDING_OFFER = {
  promoCode: "FOUNDING50",
  couponId: "founding_artist_50off_9mo",
  percentOff: 50,
  duration: "repeating" as const,
  durationInMonths: 9,
  maxRedemptions: 50,
  trialDays: 90,
  metadataKey: "founding_artist",
  metadataValue: "true",
};

export const FOUNDING_CLAIM_HOLD_MS = 24 * 60 * 60 * 1000;

export const ADDON_LOOKUP_PREFIX = "upsycle_addon";

const PLAN_BY_ID = new Map(SELLER_PLANS.map((plan) => [plan.id, plan]));

const TIER_NUMBER: Record<SellerTierId, 1 | 2 | 3> = {
  TIER_1: 1,
  TIER_2: 2,
  TIER_3: 3,
};

const TIER_SUFFIX: Record<SellerTierId, "t1" | "t2" | "t3"> = {
  TIER_1: "t1",
  TIER_2: "t2",
  TIER_3: "t3",
};

export function isSellerTierId(value: string | undefined | null): value is SellerTierId {
  return value === "TIER_1" || value === "TIER_2" || value === "TIER_3";
}

/** Public plan name. Stripe lookup keys and the SellerTier enum stay TIER_1, TIER_2, and TIER_3. */
export function planDisplayName(id: SellerTierId): string {
  return planById(id).name;
}

export function parseBillingInterval(value: unknown): BillingInterval | null {
  return value === "month" || value === "year" ? value : null;
}

export function planById(id: SellerTierId): SellerPlan {
  const plan = PLAN_BY_ID.get(id);
  if (!plan) {
    throw new Error(`Unknown seller plan ${id}`);
  }
  return plan;
}

export function annualPriceCents(monthlyPriceCents: number): number {
  return monthlyPriceCents * ANNUAL_MONTHS_BILLED;
}

export function planAnnualPriceCents(id: SellerTierId): number {
  return annualPriceCents(planById(id).monthlyPriceCents);
}

export function priceCentsForInterval(id: SellerTierId, interval: BillingInterval): number {
  return interval === "year" ? planAnnualPriceCents(id) : planById(id).monthlyPriceCents;
}

/** Lowest monthly plan. The "plans from" price. */
export function startingPlan(): SellerPlan {
  return SELLER_PLANS.reduce((lowest, plan) =>
    plan.monthlyPriceCents < lowest.monthlyPriceCents ? plan : lowest,
  );
}

export function formatTierPrice(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

export function sellerPlanLookupKey(id: SellerTierId, interval: BillingInterval): string {
  const n = TIER_NUMBER[id];
  return interval === "year" ? `upsycle_tier${n}_annual` : `upsycle_tier${n}_monthly`;
}

export function tierFromLookupKey(lookupKey: string | null | undefined): SellerTierId | null {
  if (!lookupKey) return null;
  if (lookupKey === "upsycle_tier1_monthly" || lookupKey === "upsycle_tier1_annual") return "TIER_1";
  if (lookupKey === "upsycle_tier2_monthly" || lookupKey === "upsycle_tier2_annual") return "TIER_2";
  if (lookupKey === "upsycle_tier3_monthly" || lookupKey === "upsycle_tier3_annual") return "TIER_3";
  return null;
}

export function intervalFromLookupKey(lookupKey: string | null | undefined): BillingInterval | null {
  if (!lookupKey) return null;
  if (lookupKey.endsWith("_annual")) return "year";
  if (lookupKey.endsWith("_monthly")) return "month";
  return null;
}

/**
 * Future add-on prices, one Stripe Price per seller tier. Not created or
 * charged in this release. Example: upsycle_addon_highlight_home_t1.
 */
export function addonLookupKey(addonName: string, tier: SellerTierId): string {
  const slug = addonName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  if (!slug) {
    throw new Error("Add-on name is required.");
  }
  return `${ADDON_LOOKUP_PREFIX}_${slug}_${TIER_SUFFIX[tier]}`;
}

export function addonLookupKeys(addonName: string): Record<SellerTierId, string> {
  return {
    TIER_1: addonLookupKey(addonName, "TIER_1"),
    TIER_2: addonLookupKey(addonName, "TIER_2"),
    TIER_3: addonLookupKey(addonName, "TIER_3"),
  };
}

export function isFoundingPromoCode(code: string | null | undefined): boolean {
  if (!code) return false;
  return code.trim().toUpperCase() === FOUNDING_OFFER.promoCode;
}

export const SELLER_APPLY_PATH = "/sell/signup";

export function worksOnArtistPage(tier: SellerTierId): number {
  if (tier === "TIER_1") return 30;
  if (tier === "TIER_2") return 20;
  return 12;
}

export function sellerApplyHref(planId?: SellerTierId, interval?: BillingInterval): string {
  const params = new URLSearchParams();
  if (planId) params.set("plan", planId);
  if (interval) params.set("interval", interval);
  const query = params.toString();
  return query ? `${SELLER_APPLY_PATH}?${query}` : SELLER_APPLY_PATH;
}

export interface SellerFaqItem {
  question: string;
  answer: string;
}

/** Seller FAQ copy. Prices and the trial length are filled from this file. */
export function sellerFaqItems(): SellerFaqItem[] {
  return [
    {
      question: "What work can I list?",
      answer:
        "UpSycle Market accepts only original work created by the artist. AI-generated work is not permitted. A listing found to be AI-generated will be removed and may lead to account removal.",
    },
    {
      question: "What highlight week is included?",
      answer: `Every plan includes one highlight week each month, and it does not roll over. Masterwork includes a homepage week. Exhibition includes a subcategory week. Atelier includes a category week. Reserve it from your marketing page. Paid spots are extra: one week is ${formatTierPrice(placementSlotPriceCents("HOME"))} on the homepage, ${formatTierPrice(placementSlotPriceCents("SUBCATEGORY"))} on a subcategory, and ${formatTierPrice(placementSlotPriceCents("CATEGORY"))} on a category. All 4 weeks of a cycle are ${formatTierPrice(placementSlotPriceCents("HOME", "CYCLE"))}, ${formatTierPrice(placementSlotPriceCents("SUBCATEGORY", "CYCLE"))}, and ${formatTierPrice(placementSlotPriceCents("CATEGORY", "CYCLE"))}.`,
    },
    {
      question: "Can I change plans later?",
      answer:
        "Yes. Upgrade any time from your dashboard. A downgrade takes effect on your next billing date.",
    },
    {
      question: "Do buyers see what I pay?",
      answer: `No. Buyers only see your badge and where your work is featured — never your monthly plan price. Plan prices are on the Sell page for artists, not on the homepage.`,
    },
    {
      question: "Selling to the trade",
      answer:
        "Approved interior designers and trade members buy at your trade price: the list price minus the discount you set on each piece, from 10% to 25%, default 15%. On trade orders only, UpSycle keeps 10% of the trade price, taken from your payout. Regular sales have 0% commission. You can turn trade pricing off for a piece. The buyer pays shipping. A $2,000 piece at 15% off has a trade price of $1,700. UpSycle keeps $170. You receive $1,530. You acknowledge this before your first listing goes live.",
    },
    {
      question: "When am I charged?",
      answer: `After the ${TRIAL_DAYS}-day trial, then monthly or annually, whichever you chose. ${ANNUAL_PRICING.summary} You can switch later, and the change is prorated.`,
    },
    {
      question: "Who pays for shipping?",
      answer:
        "The buyer always pays shipping. Checkout shows a real carrier rate for the package on the listing. There is no seller-paid or free-shipping option. If you want shipping to feel included, raise the price of the work.",
    },
    {
      question: "What do I set on each listing?",
      answer:
        "Package size and weight, or a saved package preset, the carriers you allow (USPS, UPS, or FedEx), ground or expedited service, whether insurance is required, whether a signature is required, and handling time in business days. Insurance, when required, uses the price of the work as the declared value. Shop settings can store a default profile that pre-fills a new listing.",
    },
    {
      question: "How do labels and white-glove delivery work?",
      answer:
        "UpSycle buys the label through EasyPost so the order has tracking. You cannot ship a parcel on your own. For a large or fragile work, mark white-glove delivery. That listing skips live rates. The buyer requests a quote, you or an admin enter the amount, and the buyer pays it before the work ships. An outside shipper still needs a carrier and tracking number before the order can be marked shipped. Your payout is released only after the carrier confirms delivery.",
    },
  ];
}
