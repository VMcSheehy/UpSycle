import { describe, expect, it } from "vitest";

import { orderChargeNotice } from "@/lib/order-charge";
import { stripeWebhookSecrets } from "@/lib/stripe";
import {
  pathBillingStatusFromStripe,
  subscriptionAudience,
  tradeBillingStatusFromStripe,
} from "@/lib/stripe-subscription-sync";

describe("subscription audience", () => {
  it("routes gallery, add-on, and Trade Pro by metadata.kind and does not treat them as sellers", () => {
    expect(subscriptionAudience({ kind: "gallery_plan", galleryProfileId: "g1" })).toBe("gallery_plan");
    expect(subscriptionAudience({ kind: "gallery_addon", purchaseId: "p1" })).toBe("gallery_addon");
    expect(subscriptionAudience({ kind: "trade_pro", tradeProfileId: "t1" })).toBe("trade_pro");
    expect(subscriptionAudience({ kind: "seller_subscription", sellerProfileId: "s1" })).toBe("seller");
    expect(subscriptionAudience({ sellerProfileId: "s1" })).toBe("seller");
    expect(subscriptionAudience({ kind: "something_else" })).toBe("unknown");
    expect(subscriptionAudience({})).toBe("unknown");
    expect(subscriptionAudience(undefined)).toBe("unknown");
  });

  it("maps Stripe subscription status onto gallery and trade billing", () => {
    expect(pathBillingStatusFromStripe("trialing", false)).toBe("TRIALING");
    expect(pathBillingStatusFromStripe("active", false)).toBe("ACTIVE");
    expect(pathBillingStatusFromStripe("past_due", false)).toBe("PAST_DUE");
    expect(pathBillingStatusFromStripe("unpaid", false)).toBe("PAST_DUE");
    expect(pathBillingStatusFromStripe("active", true)).toBe("CANCELED");
    expect(tradeBillingStatusFromStripe("active", false)).toBe("ACTIVE");
    expect(tradeBillingStatusFromStripe("canceled", false)).toBe("CANCELED");
  });
});

describe("webhook signing secrets", () => {
  it("tries the platform secret and the Connect secret", () => {
    expect(
      stripeWebhookSecrets({
        STRIPE_WEBHOOK_SECRET: " whsec_platform ",
        STRIPE_CONNECT_WEBHOOK_SECRET: "whsec_connect",
      }),
    ).toEqual(["whsec_platform", "whsec_connect"]);
    expect(stripeWebhookSecrets({ STRIPE_WEBHOOK_SECRET: "whsec_platform" })).toEqual(["whsec_platform"]);
    expect(stripeWebhookSecrets({})).toEqual([]);
    expect(
      stripeWebhookSecrets({
        STRIPE_WEBHOOK_SECRET: "whsec_same",
        STRIPE_CONNECT_WEBHOOK_SECRET: "whsec_same",
      }),
    ).toEqual(["whsec_same"]);
  });
});

describe("order charge notices", () => {
  it("describes a refund and a dispute for the admin", () => {
    const refund = orderChargeNotice({ kind: "refund", orderId: "ord_1", amountCents: 4500 });
    expect(refund.subject).toContain("ord_1");
    expect(refund.text).toContain("$45.00");
    const dispute = orderChargeNotice({
      kind: "dispute",
      orderId: "ord_2",
      amountCents: 12000,
      detail: "product_unacceptable",
    });
    expect(dispute.subject).toContain("dispute");
    expect(dispute.text).toContain("ord_2");
    expect(dispute.text).toContain("product_unacceptable");
    expect(`${refund.text} ${dispute.text}`).not.toMatch(/\b(crafts?|handmade|upcycled)\b/i);
  });
});
