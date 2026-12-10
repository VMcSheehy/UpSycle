// Who keeps each part of a checkout charge.
//
// The buyer pays UpSycle. UpSycle buys the EasyPost label (and any shipping
// insurance) and the seller prints that prepaid label. Seller plans are a
// flat monthly subscription. Regular artist and gallery sales deduct nothing,
// so the seller's payout is the full item price. A trade order is different:
// UpSycle keeps TRADE_COMMISSION_PERCENT of the trade price by transferring
// that much less. The commission is not an application_fee_amount. Checkout
// is one platform charge, then a separate Connect transfer per seller, and
// application_fee_amount does not apply to that pattern.
//
// Shipping, insurance, freight, the shipping markup, the buyer service fee,
// and any concierge fee stay with the platform. They are never transferred
// to a seller's Stripe Connect account.
//
// Checkout still charges the platform account. After the charge succeeds, a
// Connect transfer in Stripe test mode sends connectTransferCents — the
// seller's net — to each seller. Card processing fees are not deducted from
// that transfer.

/** Current seller plans deduct nothing from a sale. */
export const PLAN_SALE_DEDUCTION_CENTS = 0;

export interface SettlementLine {
  unitPriceCents: number;
  quantity: number;
  /** Shipping plus insurance allocated to this line. Stays with UpSycle. */
  platformHeldCents: number;
  /** Trade commission already computed for this line. Stays with UpSycle. */
  commissionCents?: number;
}

export interface ChargeSettlement {
  sellerPayoutCents: number;
  /** Amount a Stripe Connect transfer to the seller may send. Item price only. */
  connectTransferCents: number;
  platformShippingAndInsuranceCents: number;
  platformFeeCents: number;
  platformTotalCents: number;
  buyerTotalCents: number;
}

export function connectTransfersBySeller(
  lines: Array<{ sellerProfileId: string; unitPriceCents: number; quantity: number; commissionCents?: number }>,
): Array<{ sellerProfileId: string; amountCents: number }> {
  const grouped = new Map<string, Array<{ unitPriceCents: number; quantity: number }>>();
  for (const line of lines) {
    const current = grouped.get(line.sellerProfileId) ?? [];
    current.push(line);
    grouped.set(line.sellerProfileId, current);
  }
  return [...grouped.entries()].map(([sellerProfileId, sellerLines]) => ({
    sellerProfileId,
    amountCents: sellerPayoutCents(sellerLines),
  }));
}

export type ConnectTransferDecision = "send" | "skip";

/**
 * A transfer is created only in Stripe test mode, only when payouts are
 * verified, and only for a positive item-price amount. Live keys are refused.
 * The amount is not reduced by Stripe processing fees.
 */
export function connectTransferDecision(input: {
  mode: "test" | "live" | "missing";
  connectAccountId: string | null;
  payoutsEnabled: boolean;
  amountCents: number;
}): ConnectTransferDecision {
  if (input.mode !== "test") return "skip";
  if (!input.connectAccountId || !input.payoutsEnabled) return "skip";
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) return "skip";
  return "send";
}

export function sellerPayoutCents(
  lines: Array<{ unitPriceCents: number; quantity: number; commissionCents?: number }>,
  planDeductionCents = PLAN_SALE_DEDUCTION_CENTS,
): number {
  const items = lines.reduce(
    (sum, line) => sum + line.unitPriceCents * line.quantity - Math.max(0, line.commissionCents ?? 0),
    0,
  );
  return Math.max(0, items - Math.max(0, planDeductionCents));
}

export function settleCharge(input: {
  lines: SettlementLine[];
  /** Buyer service fee. Stays with UpSycle. Zero on a trade order. */
  buyerServiceFeeCents?: number;
  /** Concierge project fee. Paid by the buyer and kept by UpSycle. */
  conciergeFeeCents?: number;
  planDeductionCents?: number;
}): ChargeSettlement {
  const itemCents = input.lines.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0);
  const commissionCents = input.lines.reduce((sum, line) => sum + Math.max(0, line.commissionCents ?? 0), 0);
  const sellerPayout = sellerPayoutCents(input.lines, input.planDeductionCents);
  const platformShippingAndInsuranceCents = input.lines.reduce(
    (sum, line) => sum + Math.max(0, line.platformHeldCents),
    0,
  );
  const buyerFeeCents = Math.max(0, input.buyerServiceFeeCents ?? 0);
  const conciergeFeeCents = Math.max(0, input.conciergeFeeCents ?? 0);
  const platformFeeCents = buyerFeeCents + conciergeFeeCents + commissionCents;
  const platformTotalCents = platformShippingAndInsuranceCents + platformFeeCents;
  return {
    sellerPayoutCents: sellerPayout,
    connectTransferCents: sellerPayout,
    platformShippingAndInsuranceCents,
    platformFeeCents,
    platformTotalCents,
    buyerTotalCents: itemCents + platformShippingAndInsuranceCents + buyerFeeCents + conciergeFeeCents,
  };
}

/**
 * Freight is collected by UpSycle and paid to the carrier. The seller still
 * receives only the item price.
 */
export function settleFreightCharge(input: {
  itemCents: number;
  freightCents: number;
  buyerServiceFeeCents?: number;
}): ChargeSettlement {
  return settleCharge({
    lines: [{ unitPriceCents: input.itemCents, quantity: 1, platformHeldCents: input.freightCents }],
    buyerServiceFeeCents: input.buyerServiceFeeCents,
  });
}

/**
 * Checkout Sessions stay on the platform account. Do not set transfer_data
 * or application_fee_amount. Shipping must not ride along on a destination
 * charge.
 */
export function platformCheckoutTransfer(): {
  transfer_data?: undefined;
  application_fee_amount?: undefined;
} {
  return {};
}

/** Item column on checkout. Never includes a flat or calculated shipping amount. */
export function checkoutItemLineCents(unitPriceCents: number, quantity: number): number {
  return unitPriceCents * quantity;
}

export function checkoutChargeLines(input: {
  itemCents: number;
  shippingCents: number;
  insuranceCents: number;
}): { itemCents: number; shippingCents: number; insuranceCents: number; totalCents: number } {
  const itemCents = Math.max(0, input.itemCents);
  const shippingCents = Math.max(0, input.shippingCents);
  const insuranceCents = Math.max(0, input.insuranceCents);
  return {
    itemCents,
    shippingCents,
    insuranceCents,
    totalCents: itemCents + shippingCents + insuranceCents,
  };
}

/**
 * Refund shipping and insurance to the buyer only when UpSycle has not bought
 * the label. Once the label is purchased, that money stays with the platform
 * because it paid the carrier. The item price is still refunded.
 */
export function buyerRefundForLine(input: {
  itemCents: number;
  platformHeldCents: number;
  labelPurchased: boolean;
}): { itemCents: number; platformHeldCents: number; totalCents: number } {
  const itemCents = Math.max(0, input.itemCents);
  const platformHeldCents = input.labelPurchased ? 0 : Math.max(0, input.platformHeldCents);
  return { itemCents, platformHeldCents, totalCents: itemCents + platformHeldCents };
}
