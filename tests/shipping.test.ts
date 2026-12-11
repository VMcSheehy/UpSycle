import { describe, expect, it } from "vitest";

import { orderTotalCents, type StoredCartLine } from "@/lib/stored-cart";
import {
  allocateCents,
  applyCheckoutShipping,
  canBuyLabel,
  filterRates,
  insuranceDefaultOn,
  insuranceFeeCents,
  manualShipBlock,
  manualTrackingBlock,
  markupCents,
  parseShippingMarkup,
  priceRate,
  sellerDeliveryConfirmed,
  stripeShippingLines,
} from "@/lib/shipping";
import { createEasyPostProvider } from "@/lib/tracking-provider";

function line(overrides: Partial<Parameters<typeof applyCheckoutShipping>[0]["lines"][number]> = {}) {
  return {
    productId: "p1",
    sellerProfileId: "seller-1",
    sellerName: "Ada",
    quantity: 1,
    unitPriceCents: 8000,
    fulfillment: "SHIP" as const,
    whiteGlove: false,
    quotedShippingCents: null,
    insuranceRequired: false,
    signatureRequired: false,
    handlingDays: 3,
    allowedCarriers: ["USPS", "UPS", "FEDEX"],
    serviceLevel: "ground" as const,
    ...overrides,
  };
}

describe("shipping markup and insurance", () => {
  it("parses a percent, a flat cent amount, and zero", () => {
    expect(parseShippingMarkup("10%")).toEqual({ kind: "percent", percent: 10 });
    expect(parseShippingMarkup("150")).toEqual({ kind: "flat", cents: 150 });
    expect(parseShippingMarkup("")).toEqual({ kind: "flat", cents: 0 });
    expect(markupCents(2000, { kind: "percent", percent: 10 })).toBe(200);
    expect(markupCents(2000, { kind: "flat", cents: 150 })).toBe(150);
  });

  it("turns insurance on at the threshold and prices it at cost", () => {
    expect(insuranceDefaultOn(49999, 50000)).toBe(false);
    expect(insuranceDefaultOn(50000, 50000)).toBe(true);
    expect(insuranceFeeCents(50000)).toBe(250);
    expect(insuranceFeeCents(1000)).toBe(50);
  });

  it("keeps the margin separate from the insurance the buyer pays", () => {
    const priced = priceRate({
      labelCostCents: 1200,
      merchandiseCents: 80000,
      insured: true,
      markup: { kind: "percent", percent: 10 },
    });
    expect(priced.marginCents).toBe(120);
    expect(priced.buyerShippingCents).toBe(1320);
    expect(priced.insuranceCents).toBe(400);
    expect(priced.buyerChargeCents).toBe(1720);
  });
});

describe("checkout shipping lines", () => {
  const quote = {
    productId: "p1",
    sellerProfileId: "seller-1",
    easypostShipmentId: "shp_1",
    rates: [
      { id: "rate_ground", carrier: "USPS", service: "GroundAdvantage", labelCostCents: 800, deliveryDays: 5 },
      { id: "rate_express", carrier: "USPS", service: "Priority", labelCostCents: 1500, deliveryDays: 2 },
      { id: "rate_ups", carrier: "UPS", service: "Ground", labelCostCents: 900, deliveryDays: 4 },
    ],
  };

  it("charges the exact carrier rate for that piece", () => {
    const result = applyCheckoutShipping({
      liveRatesEnabled: true,
      markup: { kind: "flat", cents: 100 },
      lines: [line()],
      quotes: [quote],
      selections: [{ productId: "p1", rateId: "rate_ground", insured: true }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.shipments[0]?.mode).toBe("calculated");
    expect(result.shipments[0]?.labelCostCents).toBe(800);
    expect(result.shipments[0]?.marginCents).toBe(100);
    expect(result.shipments[0]?.buyerShippingCents).toBe(900);
    expect(result.shipments[0]?.insuranceCents).toBe(50);
    expect(result.shippingByProduct.p1).toBe(950);
    const stored: StoredCartLine[] = [
      {
        productId: "p1",
        quantity: 1,
        unitPriceCents: 8000,
        shippingCostCents: result.shippingByProduct.p1 ?? 0,
        sellerProfileId: "seller-1",
        title: "Bowl",
        fulfillmentMethod: "SHIP",
      },
    ];
    const stripe = stripeShippingLines(result.shipments);
    const stripeTotal =
      stored.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0) +
      stripe.reduce((sum, item) => sum + item.amountCents, 0);
    expect(stripe.map((item) => item.name)).toEqual([
      "Shipping — Ada (USPS GroundAdvantage)",
      "Shipping insurance — Ada",
    ]);
    expect(stripeTotal).toBe(orderTotalCents(stored));
  });

  it("keeps only the carriers and service level on the listing", () => {
    expect(filterRates(quote.rates, { carriers: ["UPS"], serviceLevel: "ground" }).map((rate) => rate.id)).toEqual([
      "rate_ups",
    ]);
    const expedited = applyCheckoutShipping({
      liveRatesEnabled: true,
      lines: [line({ serviceLevel: "ground", allowedCarriers: ["USPS"] })],
      quotes: [quote],
      selections: [{ productId: "p1", rateId: "rate_express" }],
    });
    expect(expedited.ok).toBe(false);
  });

  it("requires insurance at the price of the work when the seller says so", () => {
    const result = applyCheckoutShipping({
      liveRatesEnabled: true,
      lines: [line({ insuranceRequired: true, unitPriceCents: 25000 })],
      quotes: [quote],
      selections: [{ productId: "p1", rateId: "rate_ground", insured: false }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.shipments[0]?.insured).toBe(true);
    expect(result.shipments[0]?.insuranceCents).toBe(insuranceFeeCents(25000));
  });

  it("refuses checkout when there is no live carrier rate", () => {
    const result = applyCheckoutShipping({
      liveRatesEnabled: false,
      lines: [line()],
      quotes: [],
      selections: [],
    });
    expect(result.ok).toBe(false);
  });

  it("uses a white-glove quote and refuses the piece until one exists", () => {
    const missing = applyCheckoutShipping({
      liveRatesEnabled: true,
      lines: [line({ whiteGlove: true })],
      quotes: [],
      selections: [],
    });
    expect(missing.ok).toBe(false);
    const quoted = applyCheckoutShipping({
      liveRatesEnabled: false,
      lines: [line({ whiteGlove: true, quotedShippingCents: 18000 })],
      quotes: [],
      selections: [],
    });
    expect(quoted.ok).toBe(true);
    if (!quoted.ok) return;
    expect(quoted.shipments[0]?.mode).toBe("white_glove");
    expect(quoted.shippingByProduct.p1).toBe(18000);
    expect(stripeShippingLines(quoted.shipments)[0]?.name).toBe("Shipping — Ada (white-glove delivery)");
  });
});

describe("label purchase", () => {
  it("buys the saved rate and blocks shipping on your own", async () => {
    expect(canBuyLabel({ mode: "flat", easypostShipmentId: null, easypostRateId: null, labelUrl: null }).ok).toBe(false);
    expect(canBuyLabel({ mode: "white_glove", easypostShipmentId: null, easypostRateId: null, labelUrl: null }).ok).toBe(
      false,
    );
    expect(manualTrackingBlock(false)).toMatch(/not available/);
    expect(manualTrackingBlock(true)).toBeNull();
    expect(
      manualShipBlock({
        fulfillment: "SHIP",
        whiteGlove: true,
        requested: "SHIPPED",
        carrier: null,
        trackingNumber: null,
      }),
    ).toMatch(/tracking number/);
    expect(
      manualShipBlock({
        fulfillment: "SHIP",
        whiteGlove: true,
        requested: "SHIPPED",
        carrier: "UPS",
        trackingNumber: "1Z999AA10123456784",
      }),
    ).toBeNull();
    expect(
      manualShipBlock({
        fulfillment: "SHIP",
        whiteGlove: false,
        requested: "DELIVERED",
        carrier: "USPS",
        trackingNumber: "9400111899223344556677",
      }),
    ).toMatch(/carrier/);
    expect(
      sellerDeliveryConfirmed(
        [
          { sellerProfileId: "seller-1", shippingStatus: "DELIVERED" },
          { sellerProfileId: "seller-1", shippingStatus: "CANCELLED" },
        ],
        "seller-1",
      ),
    ).toBe(true);
    expect(sellerDeliveryConfirmed([{ sellerProfileId: "seller-1", shippingStatus: "SHIPPED" }], "seller-1")).toBe(
      false,
    );
    expect(
      canBuyLabel({ mode: "calculated", easypostShipmentId: "shp_1", easypostRateId: "rate_1", labelUrl: null }),
    ).toEqual({ ok: true, alreadyPurchased: false });

    const calls: Array<{ url: string; body: string }> = [];
    const provider = createEasyPostProvider("test_key", (async (url: string, init?: RequestInit) => {
      calls.push({ url, body: String(init?.body ?? "") });
      return new Response(
        JSON.stringify({
          tracking_code: "9400111899223344556677",
          postage_label: { label_pdf_url: "https://example.com/label.pdf" },
          selected_rate: { rate: "8.00" },
          tracker: { public_url: "https://track.easypost.com/example" },
        }),
        { status: 200 },
      );
    }) as typeof fetch);
    const bought = await provider.buyLabel({ shipmentId: "shp_1", rateId: "rate_ground", insuranceDollars: "80.00" });
    expect(bought?.trackingNumber).toBe("9400111899223344556677");
    expect(bought?.labelUrl).toBe("https://example.com/label.pdf");
    expect(bought?.labelCostCents).toBe(800);
    expect(calls[0]?.url).toContain("/shipments/shp_1/buy");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toMatchObject({ rate: { id: "rate_ground" }, insurance: "80.00" });
  });

  it("splits a shipping charge across lines without losing a cent", () => {
    expect(allocateCents(100, [1, 1, 1])).toEqual([33, 33, 34]);
  });
});
