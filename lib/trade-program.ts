export const TRADE_PRO_ANNUAL_CENTS = 79500;

/**
 * Trade Pro payment terms. Copy only: the card hold is not built yet.
 * Payment is in full before shipping. There are no net-30 terms.
 */
export const TRADE_PRO_PAYMENT_TERMS =
  "a 7-day approval period on eligible works, secured by a card hold; payment in full before shipping";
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
