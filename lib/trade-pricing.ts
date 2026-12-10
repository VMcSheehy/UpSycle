import {
  CONCIERGE_FEE_LABEL,
  CONCIERGE_FEE_PERCENT,
  TRADE_COMMISSION_PERCENT,
  TRADE_DISCOUNT_MAX_PERCENT,
  TRADE_DISCOUNT_MIN_PERCENT,
} from "@/lib/trade-program";

export interface PricedTradeLine {
  listUnitPriceCents: number;
  unitPriceCents: number;
  quantity: number;
  listTotalCents: number;
  tradeDiscountCents: number;
  tradeTotalCents: number;
  commissionCents: number;
  sellerNetCents: number;
}

export interface OrderMoneyBreakdown {
  tradeOrder: boolean;
  listPriceCents: number;
  tradeDiscountCents: number;
  tradePriceCents: number;
  conciergeFeeCents: number;
  shippingCents: number;
  sellerNetCents: number;
  buyerServiceFeeCents: number;
}

export function isValidTradeDiscountPercent(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= TRADE_DISCOUNT_MIN_PERCENT &&
    value <= TRADE_DISCOUNT_MAX_PERCENT
  );
}

/** Cents taken off one unit at the given percent. */
export function tradeDiscountCents(listPriceCents: number, percent: number): number {
  return Math.round((listPriceCents * percent) / 100);
}

/** Platform commission on a trade-order goods total. */
export function tradeCommissionCents(discountedCents: number): number {
  return Math.round((discountedCents * TRADE_COMMISSION_PERCENT) / 100);
}

/** Concierge fee on the discounted goods subtotal, before shipping. */
export function conciergeFeeOnSubtotal(discountedSubtotalCents: number): number {
  return Math.round((discountedSubtotalCents * CONCIERGE_FEE_PERCENT) / 100);
}

/**
 * Price one line. A trade order charges the discounted unit price when the
 * listing has trade pricing on, and UpSycle keeps the commission from the
 * seller payout. Everyone else pays the list price and the seller keeps it.
 */
export function priceTradeLine(input: {
  listUnitPriceCents: number;
  quantity: number;
  tradeOrder: boolean;
  tradeDiscountEnabled: boolean;
  tradeDiscountPercent: number;
}): PricedTradeLine {
  const quantity = input.quantity;
  const listUnit = input.listUnitPriceCents;
  const listTotal = listUnit * quantity;
  const applyDiscount = input.tradeOrder && input.tradeDiscountEnabled;
  const unitDiscount = applyDiscount ? tradeDiscountCents(listUnit, input.tradeDiscountPercent) : 0;
  const unitPrice = listUnit - unitDiscount;
  const tradeTotal = unitPrice * quantity;
  const commission = input.tradeOrder ? tradeCommissionCents(tradeTotal) : 0;
  return {
    listUnitPriceCents: listUnit,
    unitPriceCents: unitPrice,
    quantity,
    listTotalCents: listTotal,
    tradeDiscountCents: listTotal - tradeTotal,
    tradeTotalCents: tradeTotal,
    commissionCents: commission,
    sellerNetCents: tradeTotal - commission,
  };
}

export function breakdownFromLines(input: {
  tradeOrder: boolean;
  conciergeFeeCents?: number;
  buyerServiceFeeCents?: number;
  lines: Array<{
    listUnitPriceCents?: number | null;
    unitPriceCents: number;
    quantity: number;
    commissionCents?: number | null;
    shippingCostCents: number;
  }>;
}): OrderMoneyBreakdown {
  let listPriceCents = 0;
  let tradePriceCents = 0;
  let sellerNetCents = 0;
  let shippingCents = 0;
  for (const line of input.lines) {
    const listUnit = line.listUnitPriceCents ?? line.unitPriceCents;
    const goods = line.unitPriceCents * line.quantity;
    const commission = line.commissionCents ?? (input.tradeOrder ? tradeCommissionCents(goods) : 0);
    listPriceCents += listUnit * line.quantity;
    tradePriceCents += goods;
    sellerNetCents += goods - commission;
    shippingCents += line.shippingCostCents;
  }
  return {
    tradeOrder: input.tradeOrder,
    listPriceCents,
    tradeDiscountCents: listPriceCents - tradePriceCents,
    tradePriceCents,
    conciergeFeeCents: input.conciergeFeeCents ?? 0,
    shippingCents,
    sellerNetCents,
    buyerServiceFeeCents: input.buyerServiceFeeCents ?? 0,
  };
}

export function tradeReceiptSentences(breakdown: OrderMoneyBreakdown): string {
  const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  const parts = [
    `List price ${money(breakdown.listPriceCents)}.`,
    `Trade discount ${money(breakdown.tradeDiscountCents)}.`,
    `Trade price ${money(breakdown.tradePriceCents)}.`,
  ];
  if (breakdown.conciergeFeeCents > 0) {
    parts.push(`${CONCIERGE_FEE_LABEL} ${money(breakdown.conciergeFeeCents)}.`);
  }
  parts.push(`Shipping ${money(breakdown.shippingCents)}.`);
  parts.push(
    `Seller net after ${TRADE_COMMISSION_PERCENT}% commission ${money(breakdown.sellerNetCents)}.`,
  );
  return parts.join(" ");
}
