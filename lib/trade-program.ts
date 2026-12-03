export const TRADE_PRO_ANNUAL_CENTS = 79500;
export const TRADE_PRO_SPEND_WAIVER_CENTS = 2_000_000;
export const FOUNDING_TRADE_PRO_MONTHS = 12;
export const TRADE_DISCOUNT_DEFAULT_PERCENT = 15;
export const TRADE_DISCOUNT_MIN_PERCENT = 10;
export const TRADE_DISCOUNT_MAX_PERCENT = 25;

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
