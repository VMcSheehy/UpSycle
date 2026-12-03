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
  "Higher tiers get more visibility in search and featured placements.";
