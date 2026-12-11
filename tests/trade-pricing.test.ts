import { describe, expect, it } from "vitest";

import { orderEmailContent } from "@/lib/order-email-content";
import { settleCharge } from "@/lib/platform-settlement";
import { CONCIERGE_FEE_LABEL, TRADE_COMMISSION_PERCENT } from "@/lib/trade-program";
import {
  breakdownFromLines,
  conciergeFeeOnSubtotal,
  priceTradeLine,
  tradeReceiptSentences,
} from "@/lib/trade-pricing";

describe("trade order math", () => {
  it("prices a $2,000 piece at 15% off, with a 10% commission and a $1,530 seller net", () => {
    const line = priceTradeLine({
      listUnitPriceCents: 200_000,
      quantity: 1,
      tradeOrder: true,
      tradeDiscountEnabled: true,
      tradeDiscountPercent: 15,
    });

    expect(line.listTotalCents).toBe(200_000);
    expect(line.tradeDiscountCents).toBe(30_000);
    expect(line.tradeTotalCents).toBe(170_000);
    expect(line.unitPriceCents).toBe(170_000);
    expect(line.commissionCents).toBe(17_000);
    expect(line.sellerNetCents).toBe(153_000);
    expect(TRADE_COMMISSION_PERCENT).toBe(10);
  });

  it("adds the 10% concierge fee for the buyer and keeps it off the seller payout", () => {
    const line = priceTradeLine({
      listUnitPriceCents: 200_000,
      quantity: 1,
      tradeOrder: true,
      tradeDiscountEnabled: true,
      tradeDiscountPercent: 15,
    });
    const concierge = conciergeFeeOnSubtotal(line.tradeTotalCents);

    expect(concierge).toBe(17_000);
    expect(line.tradeTotalCents + concierge).toBe(187_000);

    const settlement = settleCharge({
      lines: [
        {
          unitPriceCents: line.unitPriceCents,
          quantity: 1,
          platformHeldCents: 0,
          commissionCents: line.commissionCents,
        },
      ],
      buyerServiceFeeCents: 0,
      conciergeFeeCents: concierge,
    });
    expect(settlement.sellerPayoutCents).toBe(153_000);
    expect(settlement.connectTransferCents).toBe(153_000);
    expect(settlement.buyerTotalCents).toBe(187_000);
    expect(settlement.connectTransferCents).not.toBe(settlement.buyerTotalCents);
  });

  it("charges the list price and takes no commission when the buyer is not a trade account", () => {
    const line = priceTradeLine({
      listUnitPriceCents: 200_000,
      quantity: 1,
      tradeOrder: false,
      tradeDiscountEnabled: true,
      tradeDiscountPercent: 15,
    });
    expect(line.unitPriceCents).toBe(200_000);
    expect(line.tradeDiscountCents).toBe(0);
    expect(line.commissionCents).toBe(0);
    expect(line.sellerNetCents).toBe(200_000);
  });

  it("writes the trade breakdown into the order confirmation", () => {
    const breakdown = breakdownFromLines({
      tradeOrder: true,
      conciergeFeeCents: 17_000,
      buyerServiceFeeCents: 0,
      lines: [
        {
          listUnitPriceCents: 200_000,
          unitPriceCents: 170_000,
          quantity: 1,
          commissionCents: 17_000,
          shippingCostCents: 2_200,
        },
      ],
    });
    expect(breakdown.sellerNetCents).toBe(153_000);
    const content = orderEmailContent({
      kind: "placed",
      orderId: "order-trade-1",
      totalAmountCents: 189_200,
      tradeBreakdown: breakdown,
    });
    expect(content.text).toContain("List price $2000.00.");
    expect(content.text).toContain("Trade discount $300.00.");
    expect(content.text).toContain("Trade price $1700.00.");
    expect(content.text).toContain(`${CONCIERGE_FEE_LABEL} $170.00.`);
    expect(content.text).toContain("Shipping $22.00.");
    expect(content.text).toContain("Seller net after 10% commission $1530.00.");
    expect(tradeReceiptSentences(breakdown)).toContain("Trade price $1700.00.");
  });
});
