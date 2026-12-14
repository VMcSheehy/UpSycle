import type Stripe from "stripe";

import { TRADE_PRO_LOOKUP_KEY } from "@/lib/trade-program";

export function tradeProCheckoutParams(input: {
  priceId: string;
  tradeProfileId: string;
  customerId: string;
  siteUrl: string;
  integrationSuffix: string;
}): Stripe.Checkout.SessionCreateParams {
  if (!/^[a-z]{8}$/.test(input.integrationSuffix)) {
    throw new Error("Checkout integration suffix must be 8 letters.");
  }
  const metadata = { kind: "trade_pro", tradeProfileId: input.tradeProfileId };
  return {
    mode: "subscription",
    customer: input.customerId,
    line_items: [{ price: input.priceId, quantity: 1 }],
    metadata,
    integration_identifier: `upsycle_trade_pro_${input.integrationSuffix}`,
    subscription_data: { metadata },
    success_url: `${input.siteUrl}/trade?billing=success`,
    cancel_url: `${input.siteUrl}/trade?billing=cancel`,
  };
}

export function cartPaymentIntentData(input: {
  metadata: Record<string, string>;
  hold: boolean;
}): Stripe.Checkout.SessionCreateParams.PaymentIntentData {
  return {
    metadata: input.metadata,
    ...(input.hold ? { capture_method: "manual" } : {}),
  };
}

export { TRADE_PRO_LOOKUP_KEY };
