import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { cartPaymentIntentData, tradeProCheckoutParams } from "@/lib/trade-checkout";
import {
  TRADE_HOLD_DAYS,
  TRADE_PRO_LOOKUP_KEY,
  tradeChargeTerms,
  tradeHoldEligible,
  tradeHoldExpiresAt,
  tradeProIsActive,
} from "@/lib/trade-program";

describe("Trade Pro checkout", () => {
  it("uses the catalog annual price and does not offer net terms", () => {
    const params = tradeProCheckoutParams({
      priceId: "price_trade",
      tradeProfileId: "trade_1",
      customerId: "cus_1",
      siteUrl: "https://upsycle.example",
      integrationSuffix: "abcdefgh",
    });
    expect(params.mode).toBe("subscription");
    expect(params.line_items).toEqual([{ price: "price_trade", quantity: 1 }]);
    expect(params.metadata?.kind).toBe("trade_pro");
    expect(params.subscription_data?.metadata?.tradeProfileId).toBe("trade_1");
    expect(params).not.toHaveProperty("payment_method_types");
    expect(params).not.toHaveProperty("automatic_tax");
    expect(params.integration_identifier).toBe("upsycle_trade_pro_abcdefgh");
    expect(TRADE_PRO_LOOKUP_KEY).toBe("upsycle_trade_pro_annual");
    expect(readFileSync("scripts/stripe-setup.ts", "utf8")).toContain("TRADE_PRO_LOOKUP_KEY");
    expect(readFileSync("app/trade/page.tsx", "utf8")).not.toMatch(/net-?30/i);
  });
});

describe("trade approval hold", () => {
  it("authorizes the full amount, including carrier shipping, for seven days", () => {
    expect(tradeHoldEligible({ tradeOrder: true, tradeProActive: true })).toBe(true);
    expect(tradeHoldEligible({ tradeOrder: true, tradeProActive: false })).toBe(false);
    expect(tradeHoldEligible({ tradeOrder: false, tradeProActive: true })).toBe(false);
    expect(
      tradeProIsActive({
        foundingDesigner: false,
        tradeProFreeUntil: null,
        tradeProPaidUntil: new Date("2027-01-01T00:00:00.000Z"),
      }, new Date("2026-06-01T00:00:00.000Z")),
    ).toBe(true);

    const terms = tradeChargeTerms({ goodsCents: 10000, shippingCents: 1800, conciergeFeeCents: 1000, netDays: null });
    expect(terms).toEqual({ ok: true, amountCents: 12800 });
    expect(tradeChargeTerms({ goodsCents: 10000, shippingCents: 1800, conciergeFeeCents: 0, netDays: 30 })).toEqual({
      ok: false,
      error: "Trade orders are paid in full before shipping. Net terms are not offered.",
    });

    const start = new Date("2026-06-01T00:00:00.000Z");
    expect(tradeHoldExpiresAt(start).toISOString()).toBe("2026-06-08T00:00:00.000Z");
    expect(TRADE_HOLD_DAYS).toBe(7);

    const held = cartPaymentIntentData({ metadata: { kind: "cart", tradeHold: "true" }, hold: true });
    expect(held.capture_method).toBe("manual");
    expect(held).not.toHaveProperty("payment_method_types");
    const immediate = cartPaymentIntentData({ metadata: { kind: "cart" }, hold: false });
    expect(immediate.capture_method).toBeUndefined();
    expect(readFileSync("app/api/checkout/route.ts", "utf8")).toContain("cartPaymentIntentData");
    expect(readFileSync("lib/trade-checkout.ts", "utf8")).toContain('capture_method: "manual"');
    expect(readFileSync("app/api/cron/trade-holds/route.ts", "utf8")).toContain("releaseExpiredTradeHolds");
    expect(readFileSync("app/api/admin/trade/holds/[id]/route.ts", "utf8")).toContain("capture");
    expect(readFileSync("app/api/admin/trade/holds/[id]/route.ts", "utf8")).toContain("release");
  });
});
