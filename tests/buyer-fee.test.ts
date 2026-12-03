import { describe, expect, it } from "vitest";

import {
  BUYER_FEE_LABEL,
  BUYER_FEE_MINIMUM_CENTS,
  buyerFeeIncludedInRefund,
  buyerServiceFeeCents,
  isTradeOrder,
} from "@/lib/buyer-fee";
import { orderEmailContent } from "@/lib/order-email-content";
import { orderFullyRefundedAfterCancel, planOrderItemChange } from "@/lib/order-status";

describe("buyer service fee bands", () => {
  it("charges 8% on the first $500", () => {
    expect(buyerServiceFeeCents(50_000)).toBe(4_000);
    expect(buyerServiceFeeCents(25_000)).toBe(2_000);
  });

  it("charges 6% only on the slice from $500 to $2,500", () => {
    expect(buyerServiceFeeCents(50_001)).toBe(4_000);
    expect(buyerServiceFeeCents(250_000)).toBe(16_000);
  });

  it("charges 4% only on the slice from $2,500 to $10,000", () => {
    expect(buyerServiceFeeCents(250_001)).toBe(16_000);
    expect(buyerServiceFeeCents(1_000_000)).toBe(46_000);
  });

  it("charges 2% above $10,000 and matches the $15,000 example", () => {
    expect(buyerServiceFeeCents(1_000_001)).toBe(46_000);
    expect(buyerServiceFeeCents(1_500_000)).toBe(56_000);
  });

  it("applies the $4 minimum and charges nothing on an empty subtotal", () => {
    expect(BUYER_FEE_MINIMUM_CENTS).toBe(400);
    expect(buyerServiceFeeCents(1)).toBe(400);
    expect(buyerServiceFeeCents(4_993)).toBe(400);
    expect(buyerServiceFeeCents(5_000)).toBe(400);
    expect(buyerServiceFeeCents(5_001)).toBe(400);
    expect(buyerServiceFeeCents(0)).toBe(0);
    expect(buyerServiceFeeCents(-100)).toBe(0);
  });

  it("leaves a hook that exempts trade orders", () => {
    expect(isTradeOrder({ tradeOrder: true })).toBe(true);
    expect(isTradeOrder({ tradeOrder: false })).toBe(false);
    expect(isTradeOrder(null)).toBe(false);
    expect(buyerServiceFeeCents(1_500_000, { tradeOrder: true })).toBe(0);
    expect(buyerServiceFeeCents(1_000, { tradeOrder: isTradeOrder(undefined) })).toBe(400);
  });

  it("includes the fee only when the refund covers the whole order", () => {
    expect(
      buyerFeeIncludedInRefund({
        orderFullyRefunded: false,
        buyerServiceFeeCents: 56000,
        buyerFeeRefundedCents: 0,
      }),
    ).toBe(0);
    expect(
      buyerFeeIncludedInRefund({
        orderFullyRefunded: true,
        buyerServiceFeeCents: 56000,
        buyerFeeRefundedCents: 0,
      }),
    ).toBe(56000);
    expect(
      buyerFeeIncludedInRefund({
        orderFullyRefunded: true,
        buyerServiceFeeCents: 56000,
        buyerFeeRefundedCents: 56000,
      }),
    ).toBe(0);

    const lines = [
      { id: "a", shippingStatus: "PENDING_SHIPMENT" as const },
      { id: "b", shippingStatus: "CANCELLED" as const },
    ];
    expect(orderFullyRefundedAfterCancel(lines, "a")).toBe(true);
    expect(orderFullyRefundedAfterCancel(lines, "b")).toBe(false);

    expect(
      planOrderItemChange({
        current: "PENDING_SHIPMENT",
        requested: "CANCELLED",
        refundedAmountCents: 0,
        chargeCents: 2500,
        hasPayment: true,
        orderFullyRefunded: true,
        buyerServiceFeeCents: 400,
        buyerFeeRefundedCents: 0,
      }),
    ).toMatchObject({ refundCents: 2500, buyerFeeRefundCents: 400 });
  });

  it("names the fee on the order confirmation email", () => {
    const content = orderEmailContent({
      kind: "placed",
      orderId: "order-12345678",
      itemSubtotalCents: 1_500_000,
      buyerServiceFeeCents: 56_000,
      shippingCents: 1_200,
      totalAmountCents: 1_557_200,
    });
    expect(content.text).toContain(BUYER_FEE_LABEL);
    expect(content.text).toContain("$560.00");
    expect(content.text).toContain("$15000.00");
    expect(content.text).toContain("$15572.00");
  });
});
