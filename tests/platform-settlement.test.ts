import { describe, expect, it } from "vitest";

import {
  PLAN_SALE_DEDUCTION_CENTS,
  buyerRefundForLine,
  checkoutChargeLines,
  checkoutItemLineCents,
  platformCheckoutTransfer,
  settleCharge,
  settleFreightCharge,
} from "@/lib/platform-settlement";
import { buyerServiceFeeCents } from "@/lib/buyer-fee";
import { parseShippingMarkup, stripeShippingLines } from "@/lib/shipping";

const painting = {
  unitPriceCents: 240_000,
  quantity: 1,
  platformHeldCents: 4_500 + 1_200,
};

describe("platform shipping settlement", () => {
  it("pays the seller the item price and keeps shipping, insurance, and the fee", () => {
    expect(PLAN_SALE_DEDUCTION_CENTS).toBe(0);
    expect(parseShippingMarkup(undefined)).toEqual({ kind: "flat", cents: 0 });

    const feeCents = buyerServiceFeeCents(240_000);
    expect(feeCents).toBe(15_400);
    expect(240_000 + 4_500 + 1_200 + feeCents).toBe(261_100);
    const settlement = settleCharge({
      lines: [painting],
      buyerServiceFeeCents: feeCents,
    });

    expect(settlement.sellerPayoutCents).toBe(240_000);
    expect(settlement.connectTransferCents).toBe(240_000);
    expect(settlement.platformShippingAndInsuranceCents).toBe(5_700);
    expect(settlement.platformFeeCents).toBe(feeCents);
    expect(settlement.platformTotalCents).toBe(5_700 + feeCents);
    expect(settlement.buyerTotalCents).toBe(240_000 + 4_500 + 1_200 + feeCents);
    expect(settlement.connectTransferCents).not.toBe(settlement.buyerTotalCents);
  });

  it("does not move shipping onto a Connect transfer, and Checkout sets none", () => {
    const settlement = settleCharge({
      lines: [painting],
      buyerServiceFeeCents: 0,
    });
    expect(settlement.connectTransferCents).toBe(painting.unitPriceCents);
    const transfer = platformCheckoutTransfer();
    expect(transfer.transfer_data).toBeUndefined();
    expect(transfer.application_fee_amount).toBeUndefined();
  });

  it("keeps freight with the platform", () => {
    const settlement = settleFreightCharge({ itemCents: 240_000, freightCents: 18_000, buyerServiceFeeCents: 500 });
    expect(settlement.sellerPayoutCents).toBe(240_000);
    expect(settlement.connectTransferCents).toBe(240_000);
    expect(settlement.platformShippingAndInsuranceCents).toBe(18_000);
    expect(settlement.platformFeeCents).toBe(500);
  });

  it("shows the item price alone and separate shipping and insurance lines", () => {
    expect(checkoutItemLineCents(240_000, 1)).toBe(240_000);
    expect(checkoutItemLineCents(240_000, 1)).not.toBe(248_500);

    const lines = checkoutChargeLines({ itemCents: 240_000, shippingCents: 4_500, insuranceCents: 1_200 });
    expect(lines).toEqual({
      itemCents: 240_000,
      shippingCents: 4_500,
      insuranceCents: 1_200,
      totalCents: 245_700,
    });
    expect(lines.itemCents + lines.shippingCents + lines.insuranceCents).toBe(lines.totalCents);

    const stripe = stripeShippingLines([
      {
        productId: "p1",
        sellerProfileId: "seller-1",
        sellerName: "Ada",
        mode: "calculated",
        carrier: "USPS",
        service: "GroundAdvantage",
        speed: "ground",
        easypostShipmentId: "shp_1",
        easypostRateId: "rate_1",
        labelCostCents: 4_000,
        buyerShippingCents: 4_500,
        insuranceCents: 1_200,
        buyerChargeCents: 5_700,
        marginCents: 500,
        insured: true,
        handlingDays: 3,
        signatureRequired: false,
      },
    ]);
    expect(stripe).toEqual([
      { name: "Shipping — Ada (USPS GroundAdvantage)", amountCents: 4_500 },
      { name: "Shipping insurance — Ada", amountCents: 1_200 },
    ]);
    expect(240_000 + stripe.reduce((sum, line) => sum + line.amountCents, 0)).toBe(245_700);
  });

  it("refunds shipping only when the label was not bought", () => {
    expect(
      buyerRefundForLine({ itemCents: 240_000, platformHeldCents: 5_700, labelPurchased: false }),
    ).toEqual({ itemCents: 240_000, platformHeldCents: 5_700, totalCents: 245_700 });
    expect(
      buyerRefundForLine({ itemCents: 240_000, platformHeldCents: 5_700, labelPurchased: true }),
    ).toEqual({ itemCents: 240_000, platformHeldCents: 0, totalCents: 240_000 });
  });
});
