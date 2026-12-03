// When the daily cron should send, and whether it is allowed to send at all.
// Scheduled sends stay off until EMAIL_CAMPAIGNS_ENABLED is exactly "true".

import { timingSafeEqual } from "node:crypto";

const DAY_MS = 24 * 60 * 60 * 1000;
const CATCH_UP_MS = 6 * DAY_MS;

export interface FeaturedDigestConfig {
  /** 0 is Sunday, 1 is Monday, in UTC. */
  weekdayUtc: number;
  hourUtc: number;
}

export function emailCampaignsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.EMAIL_CAMPAIGNS_ENABLED === "true";
}

function boundedInt(value: string | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || value.trim() === "") return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return fallback;
  return parsed;
}

export function featuredDigestConfig(env: Record<string, string | undefined> = process.env): FeaturedDigestConfig {
  return {
    weekdayUtc: boundedInt(env.FEATURED_DIGEST_WEEKDAY_UTC, 1, 0, 6),
    hourUtc: boundedInt(env.FEATURED_DIGEST_HOUR_UTC, 15, 0, 23),
  };
}

/** The latest configured weekday+hour that is not still in the future. */
export function mostRecentFeaturedSlot(now: Date, config: FeaturedDigestConfig): Date {
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const delta = (now.getUTCDay() - config.weekdayUtc + 7) % 7;
  let scheduled = todayUtc - delta * DAY_MS + config.hourUtc * 60 * 60 * 1000;
  if (scheduled > now.getTime()) scheduled -= 7 * DAY_MS;
  return new Date(scheduled);
}

export function featuredWeekKey(now: Date, config: FeaturedDigestConfig): string {
  return mostRecentFeaturedSlot(now, config).toISOString().slice(0, 10);
}

/**
 * Due from the scheduled hour through the following six days, once per week key.
 * A missed Monday is picked up by the next daily run that week.
 */
export function featuredDigestDue(now: Date, config: FeaturedDigestConfig, alreadySent: boolean): boolean {
  if (alreadySent) return false;
  const scheduled = mostRecentFeaturedSlot(now, config);
  const elapsed = now.getTime() - scheduled.getTime();
  return elapsed >= 0 && elapsed < CATCH_UP_MS;
}

export function secretsMatch(provided: string, expected: string): boolean {
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function cronRequestAuthorized(
  headers: { get(name: string): string | null },
  secret: string | undefined = process.env.CRON_SECRET,
): boolean {
  if (!secret) return false;
  const dedicated = headers.get("x-upsycle-cron-secret")?.trim();
  const authorization = headers.get("authorization");
  const bearer =
    authorization && /^Bearer\s+/i.test(authorization) ? authorization.replace(/^Bearer\s+/i, "").trim() : null;
  const provided = dedicated || bearer;
  if (!provided) return false;
  return secretsMatch(provided, secret);
}
