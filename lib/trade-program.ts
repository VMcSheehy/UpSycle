export const TRADE_PRO_ANNUAL_CENTS = 79500;

/**
 * Trade Pro payment terms. Payment is in full before shipping.
 * Buyers pay the carrier rate. There are no net-30 terms.
 */
export const TRADE_PRO_PAYMENT_TERMS =
  "a 7-day approval period on eligible works, secured by a card hold; payment in full before shipping";
export const TRADE_PRO_LOOKUP_KEY = "upsycle_trade_pro_annual";
export const TRADE_HOLD_DAYS = 7;
export const TRADE_PRO_SPEND_WAIVER_CENTS = 2_000_000;
export const FOUNDING_TRADE_PRO_MONTHS = 12;
export const TRADE_DISCOUNT_DEFAULT_PERCENT = 15;
export const TRADE_DISCOUNT_MIN_PERCENT = 10;
export const TRADE_DISCOUNT_MAX_PERCENT = 25;

/** Kept from the seller payout on trade orders only. Regular sales stay at 0%. */
export const TRADE_COMMISSION_PERCENT = 10;

/** Buyer-paid fee on a hospitality or commercial concierge project. UpSycle keeps all of it. */
export const CONCIERGE_FEE_PERCENT = 10;

export const CONCIERGE_FEE_LABEL = `Concierge project services (${CONCIERGE_FEE_PERCENT}%)`;

export const DEFAULT_CONCIERGE_NAME = "your UpSycle art concierge";
export const DEFAULT_CONCIERGE_EMAIL = "concierge@upsyclemarket.com";

export function conciergeName(env = process.env.CONCIERGE_NAME): string {
  const value = env?.trim();
  return value ? value : DEFAULT_CONCIERGE_NAME;
}

export function conciergeEmail(env = process.env.CONCIERGE_EMAIL): string {
  const value = env?.trim();
  return value ? value : DEFAULT_CONCIERGE_EMAIL;
}

export function foundingTradeProUntil(grantedAt: Date): Date {
  const until = new Date(grantedAt.getTime());
  until.setUTCMonth(until.getUTCMonth() + FOUNDING_TRADE_PRO_MONTHS);
  return until;
}

export function tradeProIsComped(
  profile: { foundingDesigner: boolean; tradeProFreeUntil: Date | null },
  now = new Date(),
): boolean {
  return Boolean(
    profile.foundingDesigner && profile.tradeProFreeUntil && profile.tradeProFreeUntil.getTime() > now.getTime(),
  );
}

export function tradeCheckoutExempt(profile: { approvalStatus: string } | null | undefined): boolean {
  return profile?.approvalStatus === "APPROVED";
}

export function tradeProIsActive(
  profile: { foundingDesigner: boolean; tradeProFreeUntil: Date | null; tradeProPaidUntil: Date | null },
  now = new Date(),
): boolean {
  if (tradeProIsComped(profile, now)) return true;
  return Boolean(profile.tradeProPaidUntil && profile.tradeProPaidUntil.getTime() > now.getTime());
}

/** The 7-day card hold is for Trade Pro orders only. */
export function tradeHoldEligible(input: { tradeOrder: boolean; tradeProActive: boolean }): boolean {
  return input.tradeOrder && input.tradeProActive;
}

export function tradeHoldExpiresAt(from: Date, days = TRADE_HOLD_DAYS): Date {
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
}

export type TradeChargeTerms = { ok: true; amountCents: number } | { ok: false; error: string };

/**
 * The buyer pays the work and the real carrier shipping in one charge.
 * Net terms are refused. Shipping may be zero when the buyer picks up.
 */
export function tradeChargeTerms(input: {
  goodsCents: number;
  shippingCents: number;
  conciergeFeeCents: number;
  netDays?: number | null;
}): TradeChargeTerms {
  if ((input.netDays ?? 0) > 0) {
    return { ok: false, error: "Trade orders are paid in full before shipping. Net terms are not offered." };
  }
  if (input.goodsCents < 0 || input.shippingCents < 0 || input.conciergeFeeCents < 0) {
    return { ok: false, error: "The charge could not be priced." };
  }
  return {
    ok: true,
    amountCents: input.goodsCents + input.shippingCents + input.conciergeFeeCents,
  };
}
