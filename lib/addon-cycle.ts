// Add-on selection cycles for the artist letter.
//
// The weekly placement lottery (Saturday draw, Sunday finalize) still decides
// which highlight can be purchased in a given week. This module only decides
// the dates named in the selection-window letter. Cycle length and window
// length are config, with a four-week cycle and a seven-day window as the
// defaults. Highlight prices come from lib/placement.ts.

import { PAID_SLOT_CYCLE_PRICE_CENTS, PAID_SLOT_PRICE_CENTS, placementCycleSavingsCents } from "@/lib/placement-terms";
import { formatTierPrice } from "@/lib/tiers";

export interface AddonCycleConfig {
  cycleLengthDays: number;
  selectionWindowDays: number;
  reminderLeadDays: number;
  /** UTC midnight when cycle 0 starts. */
  anchor: Date;
}

export interface AddonCycleWindow {
  cycleStart: Date;
  cycleEnd: Date;
  windowOpens: Date;
  windowCloses: Date;
  /** UTC date of the cycle start, used as the idempotency key. */
  cycleKey: string;
}

export interface AddonOffering {
  name: string;
  priceLabel: string;
  detail: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_ANCHOR = "2026-01-04";

function positiveInt(value: string | undefined, fallback: number, max: number): number {
  if (value === undefined || value.trim() === "") return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > max) return fallback;
  return parsed;
}

function utcMidnightFromParts(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month, day));
}

export function parseCycleAnchor(value: string | undefined, fallback = DEFAULT_ANCHOR): Date {
  const raw = (value && value.trim()) || fallback;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!match) return parseCycleAnchor(undefined, DEFAULT_ANCHOR);
  const date = utcMidnightFromParts(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime())) return parseCycleAnchor(undefined, DEFAULT_ANCHOR);
  return date;
}

export function addonCycleConfig(env: Record<string, string | undefined> = process.env): AddonCycleConfig {
  const cycleLengthDays = positiveInt(env.ADDON_CYCLE_LENGTH_DAYS, 28, 366);
  let selectionWindowDays = positiveInt(env.ADDON_SELECTION_WINDOW_DAYS, 7, 366);
  if (selectionWindowDays >= cycleLengthDays) selectionWindowDays = Math.max(1, cycleLengthDays - 1);
  let reminderLeadDays = positiveInt(env.ADDON_SELECTION_REMINDER_LEAD_DAYS, 1, 366);
  if (reminderLeadDays > selectionWindowDays) reminderLeadDays = selectionWindowDays;
  return {
    cycleLengthDays,
    selectionWindowDays,
    reminderLeadDays,
    anchor: parseCycleAnchor(env.ADDON_CYCLE_ANCHOR),
  };
}

/** The next cycle whose selection window closes after `now`. */
export function upcomingAddonCycle(now: Date, config: AddonCycleConfig): AddonCycleWindow {
  const lengthMs = config.cycleLengthDays * DAY_MS;
  const windowMs = config.selectionWindowDays * DAY_MS;
  const anchor = config.anchor.getTime();
  let index = Math.ceil((now.getTime() - anchor) / lengthMs);
  if (!Number.isFinite(index) || index < 0) index = 0;
  if (anchor + index * lengthMs <= now.getTime()) index += 1;
  const cycleStartMs = anchor + index * lengthMs;
  const cycleStart = new Date(cycleStartMs);
  return {
    cycleStart,
    cycleEnd: new Date(cycleStartMs + lengthMs),
    windowOpens: new Date(cycleStartMs - windowMs),
    windowCloses: cycleStart,
    cycleKey: cycleStart.toISOString().slice(0, 10),
  };
}

export type AddonEmailKind = "open" | "last_chance";

/**
 * At most one artist letter per run. The open letter wins until it has been
 * sent. The last-chance letter is sent only after that, inside the reminder lead.
 */
export function addonEmailDue(
  now: Date,
  config: AddonCycleConfig,
  sent: { open: boolean; lastChance: boolean },
): AddonEmailKind | null {
  const cycle = upcomingAddonCycle(now, config);
  if (!sent.open && now.getTime() >= cycle.windowOpens.getTime() && now.getTime() < cycle.windowCloses.getTime()) {
    return "open";
  }
  const reminderStart = cycle.windowCloses.getTime() - config.reminderLeadDays * DAY_MS;
  if (!sent.lastChance && now.getTime() >= reminderStart && now.getTime() < cycle.windowCloses.getTime()) {
    return "last_chance";
  }
  return null;
}

/** Window open and close, shown in Pacific Time. */
export function formatPacificDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}

export function formatCycleDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

/** What an artist can choose. Weekly prices, the four-week cycle price, and the included week. */
export function addonOfferings(): AddonOffering[] {
  const homeSave = formatTierPrice(placementCycleSavingsCents("HOME"));
  const subSave = formatTierPrice(placementCycleSavingsCents("SUBCATEGORY"));
  const categorySave = formatTierPrice(placementCycleSavingsCents("CATEGORY"));
  return [
    {
      name: "Home highlight",
      priceLabel: `${formatTierPrice(PAID_SLOT_PRICE_CENTS.HOME)} a week, or ${formatTierPrice(PAID_SLOT_CYCLE_PRICE_CENTS.HOME)} for 4 weeks`,
      detail: `One week, or every week of the cycle. Save ${homeSave} against four separate weeks. Masterwork already includes one homepage week each month. Paid spots are extra.`,
    },
    {
      name: "Subcategory highlight",
      priceLabel: `${formatTierPrice(PAID_SLOT_PRICE_CENTS.SUBCATEGORY)} a week, or ${formatTierPrice(PAID_SLOT_CYCLE_PRICE_CENTS.SUBCATEGORY)} for 4 weeks`,
      detail: `One week, or every week of the cycle. Save ${subSave}. Exhibition already includes one subcategory week each month.`,
    },
    {
      name: "Category highlight",
      priceLabel: `${formatTierPrice(PAID_SLOT_PRICE_CENTS.CATEGORY)} a week, or ${formatTierPrice(PAID_SLOT_CYCLE_PRICE_CENTS.CATEGORY)} for 4 weeks`,
      detail: `One week, or every week of the cycle. Save ${categorySave}. Atelier already includes one category week each month.`,
    },
    {
      name: "Included highlight",
      priceLabel: "Included with your plan",
      detail: "One highlight week each month. Masterwork: homepage. Exhibition: a subcategory. Atelier: a category. Claim it from your dashboard. It does not roll over.",
    },
    {
      name: "Weekly spotlight",
      priceLabel: "Included with your plan",
      detail: "Our curators' weekly spotlight selection continues, guided by your plan.",
    },
  ];
}
