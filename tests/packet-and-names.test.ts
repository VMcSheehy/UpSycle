import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { UNSENT_EMAIL_PACKET } from "@/lib/email-packet";
import { galleryFeatureMonthlyCents, galleryFeatureMonthlyLine } from "@/lib/plan-benefits";
import { planDisplayName } from "@/lib/tiers";
import { TRADE_PRO_PAYMENT_TERMS } from "@/lib/trade-program";

const BANNED = /\b(crafts?|handmade|upcycled)\b/i;

describe("plan display names", () => {
  it("maps the existing tier ids to Masterwork, Exhibition, and Atelier", () => {
    expect(planDisplayName("TIER_1")).toBe("Masterwork");
    expect(planDisplayName("TIER_2")).toBe("Exhibition");
    expect(planDisplayName("TIER_3")).toBe("Atelier");
  });
});

describe("gallery homepage feature", () => {
  it("offers a monthly cadence beside the quarterly feature without inventing a price", () => {
    expect(galleryFeatureMonthlyCents("")).toBeNull();
    expect(galleryFeatureMonthlyCents(undefined)).toBeNull();
    expect(galleryFeatureMonthlyLine(null)).toContain("not set yet");
    expect(galleryFeatureMonthlyLine(null)).not.toMatch(/\$\d/);
    expect(galleryFeatureMonthlyCents("4900")).toBe(4900);
    expect(galleryFeatureMonthlyLine(4900)).toBe("A monthly gallery feature is $49 a month.");
  });
});

describe("trade payment terms", () => {
  it("requires payment in full before shipping and does not offer net-30", () => {
    expect(TRADE_PRO_PAYMENT_TERMS).toBe(
      "a 7-day approval period on eligible works, secured by a card hold; payment in full before shipping",
    );
    expect(TRADE_PRO_PAYMENT_TERMS).not.toMatch(/net-?30/i);
  });
});

describe("approved email packet v3", () => {
  it("keeps the unsent letters, a 14-day trial, and the new plan names", () => {
    expect(UNSENT_EMAIL_PACKET).toHaveLength(22);
    const blob = UNSENT_EMAIL_PACKET.map((letter) => `${letter.subject}\n${letter.body}`).join("\n");
    expect(blob).not.toMatch(BANNED);
    expect(blob).not.toMatch(/Top Artist|Featured Artist/);
    expect(blob).not.toMatch(/7-day|net-30|net 30/i);
    expect(blob).toContain("14 days");
    expect(blob).toContain("Exhibition visibility");
    const env = readFileSync(".env.example", "utf8");
    expect(env).toContain('EMAIL_CAMPAIGNS_ENABLED="false"');
    expect(env).toContain('SES_PRODUCTION_ACCESS="false"');
    expect(env).toContain("GALLERY_FEATURE_MONTHLY_CENTS");
  });
});
