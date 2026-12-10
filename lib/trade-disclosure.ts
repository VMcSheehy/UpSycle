import { formatPriceCents } from "@/lib/format";
import {
  TRADE_COMMISSION_PERCENT,
  TRADE_DISCOUNT_DEFAULT_PERCENT,
  TRADE_DISCOUNT_MAX_PERCENT,
  TRADE_DISCOUNT_MIN_PERCENT,
} from "@/lib/trade-program";
import { priceTradeLine } from "@/lib/trade-pricing";

export const TRADE_DISCLOSURE_PATH = "/sell#selling-to-the-trade";

/** Exact acknowledgment stored before a seller's first listing can go live. */
export const TRADE_DISCLOSURE_ACK =
  "I understand that trade members buy at my trade discount and UpSycle keeps 10% of the trade price on trade orders";

export const TRADE_LISTING_BLOCKED =
  "Acknowledge selling to the trade before this listing can go live.";

export function tradeListingBlocked(acknowledgedAt: Date | string | null | undefined): boolean {
  if (acknowledgedAt == null) return true;
  const time = acknowledgedAt instanceof Date ? acknowledgedAt.getTime() : Date.parse(acknowledgedAt);
  return !Number.isFinite(time);
}

export interface TradeListingExample {
  listPriceCents: number;
  discountPercent: number;
  enabled: boolean;
  tradePriceCents: number;
  discountCents: number;
  commissionCents: number;
  sellerNetCents: number;
  summary: string;
}

/** Worked example for the price and discount currently on the listing form. */
export function tradeListingExample(input: {
  listPriceCents: number;
  discountPercent: number;
  enabled: boolean;
}): TradeListingExample {
  const listPriceCents = Number.isInteger(input.listPriceCents) && input.listPriceCents > 0 ? input.listPriceCents : 200_000;
  const discountPercent =
    Number.isInteger(input.discountPercent) &&
    input.discountPercent >= TRADE_DISCOUNT_MIN_PERCENT &&
    input.discountPercent <= TRADE_DISCOUNT_MAX_PERCENT
      ? input.discountPercent
      : TRADE_DISCOUNT_DEFAULT_PERCENT;
  const priced = priceTradeLine({
    listUnitPriceCents: listPriceCents,
    quantity: 1,
    tradeOrder: true,
    tradeDiscountEnabled: input.enabled,
    tradeDiscountPercent: discountPercent,
  });
  const summary = input.enabled
    ? `List ${formatPriceCents(listPriceCents)}, ${discountPercent}% off: trade price ${formatPriceCents(priced.tradeTotalCents)}, UpSycle ${formatPriceCents(priced.commissionCents)}, you receive ${formatPriceCents(priced.sellerNetCents)}. The buyer pays shipping.`
    : `Trade pricing is off. Trade members pay the list price ${formatPriceCents(listPriceCents)}. UpSycle still keeps ${formatPriceCents(priced.commissionCents)} on that trade order, and you receive ${formatPriceCents(priced.sellerNetCents)}. Regular sales have 0% commission. The buyer pays shipping.`;
  return {
    listPriceCents,
    discountPercent,
    enabled: input.enabled,
    tradePriceCents: priced.tradeTotalCents,
    discountCents: priced.tradeDiscountCents,
    commissionCents: priced.commissionCents,
    sellerNetCents: priced.sellerNetCents,
    summary,
  };
}

export function sellingToTheTradeParagraphs(): string[] {
  return [
    `Approved interior designers and trade members, the Trade program, buy at the trade price. That price is your list price minus the trade discount you choose on each piece, from ${TRADE_DISCOUNT_MIN_PERCENT}% to ${TRADE_DISCOUNT_MAX_PERCENT}%. The default is ${TRADE_DISCOUNT_DEFAULT_PERCENT}%.`,
    `On trade orders only, UpSycle keeps ${TRADE_COMMISSION_PERCENT}% of the trade price as a commission, taken from your payout. Regular sales have 0% commission. You can turn trade pricing off for a piece. The buyer pays shipping.`,
    `A $2,000 piece at ${TRADE_DISCOUNT_DEFAULT_PERCENT}% off has a trade price of $1,700. UpSycle keeps $170. You receive $1,530.`,
  ];
}
