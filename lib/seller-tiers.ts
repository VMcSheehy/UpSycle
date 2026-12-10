// Public seller-tier prices. Derived from lib/tiers.ts so the FAQ and any
// remaining copy cannot drift from the prices Stripe actually bills.

import { formatTierPrice, SELLER_PLANS, type SellerTierId } from "@/lib/tiers";

export type PublicSellerTier = SellerTierId;

export const SELLER_TIER_OPTIONS: {
  value: PublicSellerTier;
  label: string;
  monthlyPrice: string;
}[] = SELLER_PLANS.map((plan) => ({
  value: plan.id,
  label: plan.tierLabel,
  monthlyPrice: formatTierPrice(plan.monthlyPriceCents),
}));

export const SELLER_TIER_VISIBILITY_COPY =
  "Every plan includes one highlight week a month. Top Artist is on the homepage, Featured Artist on a subcategory, and Artist on a category. Paid weekly and four-week spots are extra. Higher tiers also rank higher in search.";
