// Buyer service fee. Marginal, like tax brackets, on the item subtotal only.
// Shipping, insurance, and tax are not part of the base. Change the bands
// here and every surface that charges or describes the fee follows.
//
// Trade orders are exempt. The Trade program is not built yet; pass
// `tradeOrder: true` once an order is marked as trade.

import { formatPriceCents } from "@/lib/format";

export const BUYER_FEE_LABEL = "Buyer service fee";

/** $4. A positive item subtotal never pays less than this. */
export const BUYER_FEE_MINIMUM_CENTS = 400;

/**
 * Each band applies only to the slice of the subtotal inside it.
 * `upToCents` is the top of the band. `null` means the remainder.
 * Rates are basis points (800 = 8%).
 */
export const BUYER_FEE_BANDS: ReadonlyArray<{
  upToCents: number | null;
  rateBps: number;
}> = [
  { upToCents: 50_000, rateBps: 800 },
  { upToCents: 250_000, rateBps: 600 },
  { upToCents: 1_000_000, rateBps: 400 },
  { upToCents: null, rateBps: 200 },
];

export function itemSubtotalCents(
  lines: Array<{ unitPriceCents: number; quantity: number }>,
): number {
  return lines.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0);
}

/** True only for a trade order. Ordinary checkout is never exempt. */
export function isTradeOrder(order: { tradeOrder?: boolean } | null | undefined): boolean {
  return order?.tradeOrder === true;
}

/**
 * Fee in cents for an item subtotal. Computed on the server. A client-sent
 * fee is ignored. A zero or negative subtotal pays nothing. A trade order
 * pays nothing. Otherwise the result is at least BUYER_FEE_MINIMUM_CENTS.
 */
export function buyerServiceFeeCents(
  subtotalCents: number,
  options?: { tradeOrder?: boolean },
): number {
  if (options?.tradeOrder || isTradeOrder(options)) return 0;
  if (!Number.isInteger(subtotalCents) || subtotalCents <= 0) return 0;

  let remaining = subtotalCents;
  let cursor = 0;
  let weighted = 0;
  for (const band of BUYER_FEE_BANDS) {
    if (remaining <= 0) break;
    const top = band.upToCents ?? cursor + remaining;
    const width = Math.min(remaining, top - cursor);
    if (width > 0) {
      weighted += width * band.rateBps;
      remaining -= width;
    }
    cursor = top;
  }

  const fee = Math.round(weighted / 10_000);
  return Math.max(fee, BUYER_FEE_MINIMUM_CENTS);
}

/** Include the unrefunded fee only when the refund covers the whole order. */
export function buyerFeeIncludedInRefund(input: {
  orderFullyRefunded: boolean;
  buyerServiceFeeCents: number;
  buyerFeeRefundedCents: number;
}): number {
  if (!input.orderFullyRefunded) return 0;
  return Math.max(0, input.buyerServiceFeeCents - input.buyerFeeRefundedCents);
}

function dollars(cents: number): string {
  const formatted = formatPriceCents(cents);
  return formatted.endsWith(".00") ? formatted.slice(0, -3) : formatted;
}

function percent(rateBps: number): string {
  const value = rateBps / 100;
  return Number.isInteger(value) ? `${value}%` : `${value}%`;
}

/** One sentence for the homepage, FAQ, and terms. Rates come from the bands. */
export function buyerFeeScheduleSentence(): string {
  const [first, second, third, top] = BUYER_FEE_BANDS;
  if (!first || !second || !third || !top || top.upToCents !== null) {
    return `Buyers pay a ${BUYER_FEE_LABEL.toLowerCase()} on the item subtotal.`;
  }
  return `Buyers pay a service fee on the item subtotal: ${percent(first.rateBps)} of the first ${dollars(first.upToCents ?? 0)}, ${percent(second.rateBps)} from there to ${dollars(second.upToCents ?? 0)}, ${percent(third.rateBps)} up to ${dollars(third.upToCents ?? 0)}, and ${percent(top.rateBps)} above that. The minimum is ${dollars(BUYER_FEE_MINIMUM_CENTS)} per order. Shipping, insurance, and tax are not included.`;
}

export function buyerFeeRangeLabel(): string {
  const first = BUYER_FEE_BANDS[0];
  const last = BUYER_FEE_BANDS[BUYER_FEE_BANDS.length - 1];
  if (!first || !last) return BUYER_FEE_LABEL;
  return `${percent(first.rateBps)}–${percent(last.rateBps)}`;
}
