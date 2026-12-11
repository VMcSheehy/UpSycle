import type Stripe from "stripe";

import { FOUNDING_GALLERY_METADATA_KEY, type GalleryPlanId } from "@/lib/gallery-plans";
import type { BillingInterval } from "@/lib/tiers";

export function gallerySubscriptionCheckoutParams(input: {
  priceId: string;
  extra?: { priceId: string; quantity: number } | null;
  galleryProfileId: string;
  plan: GalleryPlanId;
  interval: BillingInterval;
  customerId: string;
  founding: boolean;
  trialDays: number;
  siteUrl: string;
  integrationSuffix: string;
}): Stripe.Checkout.SessionCreateParams {
  if (!/^[a-z]{8}$/.test(input.integrationSuffix)) {
    throw new Error("Checkout integration suffix must be 8 letters.");
  }
  const metadata: Record<string, string> = {
    kind: "gallery_plan",
    galleryProfileId: input.galleryProfileId,
    plan: input.plan,
    billingInterval: input.interval,
  };
  if (input.founding) metadata[FOUNDING_GALLERY_METADATA_KEY] = "true";

  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [{ price: input.priceId, quantity: 1 }];
  if (input.extra && input.extra.quantity > 0) {
    lineItems.push({ price: input.extra.priceId, quantity: input.extra.quantity });
  }

  return {
    mode: "subscription",
    customer: input.customerId,
    line_items: lineItems,
    metadata,
    integration_identifier: `upsycle_gallery_plan_${input.integrationSuffix}`,
    subscription_data: {
      trial_period_days: input.trialDays,
      metadata,
    },
    success_url: `${input.siteUrl}/galleries/onboarding?billing=success`,
    cancel_url: `${input.siteUrl}/galleries/onboarding?billing=cancel`,
  };
}

export function galleryAddonCheckoutParams(input: {
  priceId: string;
  quantity: number;
  purchaseId: string;
  addonKey: string;
  recurring: boolean;
  customerId: string | null;
  customerEmail: string;
  siteUrl: string;
  integrationSuffix: string;
}): Stripe.Checkout.SessionCreateParams {
  if (!/^[a-z]{8}$/.test(input.integrationSuffix)) {
    throw new Error("Checkout integration suffix must be 8 letters.");
  }
  const metadata = { kind: "gallery_addon", purchaseId: input.purchaseId, addonKey: input.addonKey };
  const params: Stripe.Checkout.SessionCreateParams = {
    mode: input.recurring ? "subscription" : "payment",
    line_items: [{ price: input.priceId, quantity: input.quantity }],
    metadata,
    integration_identifier: `upsycle_gallery_addon_${input.integrationSuffix}`,
    success_url: `${input.siteUrl}/galleries/addons?purchased=1`,
    cancel_url: `${input.siteUrl}/galleries/addons?purchased=0`,
  };
  if (input.recurring) {
    params.subscription_data = { metadata };
  }
  if (input.customerId) params.customer = input.customerId;
  else params.customer_email = input.customerEmail;
  return params;
}
