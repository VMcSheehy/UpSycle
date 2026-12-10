import { describe, expect, it } from "vitest";

import { addonCycleConfig, addonEmailDue, addonOfferings, formatCycleDate, upcomingAddonCycle } from "@/lib/addon-cycle";
import { featuredSellersLetter, sampleCampaignPreviews } from "@/lib/campaign-email";
import {
  cronRequestAuthorized,
  emailCampaignsEnabled,
  featuredDigestConfig,
  featuredDigestDue,
  featuredWeekKey,
} from "@/lib/campaign-schedule";
import { ALLOWED_EMAIL_COLORS, CAMPAIGN_FROM_EMAIL } from "@/lib/email-brand";
import { newsletterOptInRequested } from "@/lib/newsletter";
import { shortenBlurb } from "@/lib/campaign-runner";

const CYCLE = addonCycleConfig({
  ADDON_CYCLE_LENGTH_DAYS: "28",
  ADDON_SELECTION_WINDOW_DAYS: "7",
  ADDON_SELECTION_REMINDER_LEAD_DAYS: "1",
  ADDON_CYCLE_ANCHOR: "2026-01-04",
});

describe("add-on selection window", () => {
  it("uses a four-week cycle and a seven-day window by default", () => {
    const config = addonCycleConfig({});
    expect(config.cycleLengthDays).toBe(28);
    expect(config.selectionWindowDays).toBe(7);
    expect(config.reminderLeadDays).toBe(1);
    expect(config.anchor.toISOString()).toBe("2026-01-04T00:00:00.000Z");
  });

  it("names the upcoming cycle and sends the open letter inside the window", () => {
    const during = new Date("2026-01-26T15:00:00.000Z");
    const cycle = upcomingAddonCycle(during, CYCLE);
    expect(cycle.cycleKey).toBe("2026-02-01");
    expect(cycle.windowOpens.toISOString()).toBe("2026-01-25T00:00:00.000Z");
    expect(cycle.windowCloses.toISOString()).toBe("2026-02-01T00:00:00.000Z");
    expect(cycle.cycleEnd.toISOString()).toBe("2026-03-01T00:00:00.000Z");
    expect(addonEmailDue(during, CYCLE, { open: false, lastChance: false })).toBe("open");
    expect(addonEmailDue(new Date("2026-01-10T15:00:00.000Z"), CYCLE, { open: false, lastChance: false })).toBeNull();
  });

  it("sends the last-chance letter only after the open letter, inside the reminder", () => {
    const late = new Date("2026-01-31T15:00:00.000Z");
    expect(addonEmailDue(late, CYCLE, { open: false, lastChance: false })).toBe("open");
    expect(addonEmailDue(late, CYCLE, { open: true, lastChance: false })).toBe("last_chance");
    expect(addonEmailDue(late, CYCLE, { open: true, lastChance: true })).toBeNull();
  });

  it("lists the live highlight prices", () => {
    const names = addonOfferings().map((offering) => `${offering.name} ${offering.priceLabel}`);
    expect(names).toEqual([
      "Home highlight $9.99 a week, or $34.99 for 4 weeks",
      "Subcategory highlight $7.99 a week, or $27.99 for 4 weeks",
      "Category highlight $5.99 a week, or $20.99 for 4 weeks",
      "Included highlight Included with your plan",
      "Weekly spotlight Included with your plan",
    ]);
    const open = addonOfferings().map((offering) => offering.detail).join(" ");
    expect(open).toContain("does not roll over");
    expect(open).toContain("Save $4.97");
  });
});

describe("campaign letters", () => {
  const sampleNow = new Date("2026-12-04T15:00:00.000Z");
  const previews = sampleCampaignPreviews("lockup.webp", "https://upsyclemarket.com", sampleNow);

  it("uses the brand colors, the postal address, and an unsubscribe link", () => {
    const allowed = new Set(ALLOWED_EMAIL_COLORS.map((color) => color.toLowerCase()));
    const cycle = upcomingAddonCycle(sampleNow, CYCLE);
    const cycleEndLabel = formatCycleDate(new Date(cycle.cycleEnd.getTime() - 24 * 60 * 60 * 1000));
    expect(cycle.cycleStart.getTime()).toBeGreaterThan(sampleNow.getTime());
    expect(previews[0]?.letter.text).toContain(`through ${cycleEndLabel}`);
    expect(previews[2]?.letter.text).toContain("Monday, December 7, 2026");
    expect(previews[0]?.letter.subject).toBe("The selection window is open");
    expect(previews[1]?.letter.subject).toMatch(/^A last invitation: the selection window closes /);
    expect(previews[1]?.letter.text).toContain("Pacific Time");
    expect(previews[2]?.letter.subject).toBe("This week on UpSycle");
    expect(previews[0]?.letter.text).toContain("$34.99");
    expect(previews[0]?.letter.text).toContain("$9.99");
    expect(previews[0]?.letter.text).toContain("does not roll over");
    expect(previews[1]?.letter.text).toContain("$27.99");
    expect(previews[1]?.letter.text).toContain("$20.99");
    expect(previews[1]?.letter.text).toContain("does not roll over");
    for (const preview of previews) {
      const colors = preview.letter.html.match(/#[0-9A-Fa-f]{3,8}/g) ?? [];
      for (const color of colors) {
        expect(allowed.has(color.toLowerCase())).toBe(true);
      }
      expect(preview.letter.html).toContain("lockup.webp");
      expect(CAMPAIGN_FROM_EMAIL).toBe("hello@upsyclemarket.com");
      expect(preview.letter.text).toContain("hello@upsyclemarket.com");
      expect(preview.letter.html).toContain("hello@upsyclemarket.com");
      expect(preview.letter.text).toContain("3020 Alta Vista Dr");
      expect(preview.letter.text).toContain("Fallbrook, CA 92028");
      expect(preview.letter.text).toContain("Unsubscribe:");
      expect(preview.letter.html).not.toContain("List-Unsubscribe");
    }
  });

  it("includes Artist of the Week only when a card is provided", () => {
    const featured = previews.find((preview) => preview.id === "featured-weekly");
    expect(featured?.letter.html).toContain("Artist of the Week");
    expect(featured?.letter.text).toContain("Ada Voss");
    const live = featuredSellersLetter({
      weekLabel: "Monday, June 15, 2026",
      sellers: [
        {
          name: "Lena Ortiz",
          blurb: "Stoneware bowls.",
          href: "https://upsyclemarket.com/sellers/lena-ortiz",
          imageUrl: null,
          place: "Homepage",
        },
      ],
      artistOfTheWeek: null,
      unsubscribeUrl: "https://upsyclemarket.com/api/newsletter/unsubscribe?token=abc",
      preferencesUrl: "https://upsyclemarket.com/newsletter/preferences?token=abc",
      logoUrl: "lockup.webp",
    });
    expect(live.subject).toBe("This week on UpSycle");
    expect(live.html).not.toContain("Artist of the Week");
    expect(live.text).toContain("Lena Ortiz");
  });

  it("escapes seller copy", () => {
    const letter = featuredSellersLetter({
      weekLabel: "Monday",
      sellers: [
        {
          name: "<script>",
          blurb: "A & B",
          href: "https://upsyclemarket.com/sellers/x",
          imageUrl: null,
          place: "Homepage",
        },
      ],
      artistOfTheWeek: null,
      unsubscribeUrl: "https://upsyclemarket.com/u",
      preferencesUrl: "https://upsyclemarket.com/p",
      logoUrl: "lockup.webp",
    });
    expect(letter.html).not.toContain("<script>");
    expect(letter.html).toContain("&lt;script&gt;");
    expect(letter.html).toContain("A &amp; B");
  });
});

describe("campaign schedule", () => {
  const digest = featuredDigestConfig({
    FEATURED_DIGEST_WEEKDAY_UTC: "1",
    FEATURED_DIGEST_HOUR_UTC: "15",
  });

  it("stays off unless the flag is exactly true", () => {
    expect(emailCampaignsEnabled({})).toBe(false);
    expect(emailCampaignsEnabled({ EMAIL_CAMPAIGNS_ENABLED: "false" })).toBe(false);
    expect(emailCampaignsEnabled({ EMAIL_CAMPAIGNS_ENABLED: "TRUE" })).toBe(false);
    expect(emailCampaignsEnabled({ EMAIL_CAMPAIGNS_ENABLED: "true" })).toBe(true);
  });

  it("sends the weekly letter from Monday 15:00 UTC through the following days", () => {
    const monday = new Date("2026-06-15T15:30:00.000Z");
    expect(monday.getUTCDay()).toBe(1);
    expect(featuredDigestDue(monday, digest, false)).toBe(true);
    expect(featuredDigestDue(monday, digest, true)).toBe(false);
    expect(featuredDigestDue(new Date("2026-06-15T14:00:00.000Z"), digest, false)).toBe(false);
    expect(featuredDigestDue(new Date("2026-06-16T16:00:00.000Z"), digest, false)).toBe(true);
    expect(featuredWeekKey(new Date("2026-06-16T16:00:00.000Z"), digest)).toBe("2026-06-15");
    expect(featuredDigestDue(new Date("2026-06-21T15:00:00.000Z"), digest, false)).toBe(false);
  });

  it("accepts the cron secret from the dedicated header or a bearer token", () => {
    const headers = (value: Record<string, string>) => ({
      get(name: string) {
        return value[name.toLowerCase()] ?? null;
      },
    });
    expect(cronRequestAuthorized(headers({}), "secret")).toBe(false);
    expect(cronRequestAuthorized(headers({ "x-upsycle-cron-secret": "secret" }), undefined)).toBe(false);
    expect(cronRequestAuthorized(headers({ "x-upsycle-cron-secret": "nope" }), "secret")).toBe(false);
    expect(cronRequestAuthorized(headers({ "x-upsycle-cron-secret": "secret" }), "secret")).toBe(true);
    expect(cronRequestAuthorized(headers({ authorization: "Bearer secret" }), "secret")).toBe(true);
  });
});

describe("newsletter opt-in", () => {
  it("treats only boolean true as a request to subscribe", () => {
    expect(newsletterOptInRequested(true)).toBe(true);
    expect(newsletterOptInRequested(false)).toBe(false);
    expect(newsletterOptInRequested("true")).toBe(false);
    expect(newsletterOptInRequested(undefined)).toBe(false);
  });

  it("shortens a long shop story on a word", () => {
    const long = `${"Original ".repeat(40)}end`;
    const short = shortenBlurb(long);
    expect(short.endsWith("…")).toBe(true);
    expect(short.length).toBeLessThanOrEqual(181);
  });
});
