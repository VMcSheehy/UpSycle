import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { UNSENT_EMAIL_PACKET } from "@/lib/email-packet";
import {
  GALLERY_FEATURE_MONTHLY_CENTS,
  GALLERY_FEATURE_MONTHLY_LOOKUP_KEY,
  GALLERY_FEATURE_PER_GALLERY_PER_MONTH,
  HOMEPAGE_GALLERY_FEATURE_CAP,
  foundingGalleryCouponExcluded,
  galleryFeatureMonthlyCents,
  galleryFeatureMonthlyLine,
} from "@/lib/plan-benefits";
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
  it("prices the monthly feature at $199 and keeps founding gallery coupons off it", () => {
    expect(GALLERY_FEATURE_MONTHLY_CENTS).toBe(19900);
    expect(galleryFeatureMonthlyCents()).toBe(19900);
    expect(galleryFeatureMonthlyLine()).toBe("A monthly gallery feature is $199/month.");
    expect(GALLERY_FEATURE_MONTHLY_LOOKUP_KEY).toBe("upsycle_gallery_feature_monthly");
    expect(foundingGalleryCouponExcluded(GALLERY_FEATURE_MONTHLY_LOOKUP_KEY)).toBe(true);
    expect(foundingGalleryCouponExcluded("upsycle_gallery_showcase_monthly")).toBe(false);
    expect(HOMEPAGE_GALLERY_FEATURE_CAP).toBe(2);
    expect(GALLERY_FEATURE_PER_GALLERY_PER_MONTH).toBe(1);

    const benefits = readFileSync("lib/plan-benefits.ts", "utf8");
    expect(benefits).toContain("TODO:");
    expect(benefits).toContain("no scheduler exists yet");

    const setup = readFileSync("scripts/stripe-setup.ts", "utf8");
    expect(setup).toContain("GALLERY_FEATURE_MONTHLY_LOOKUP_KEY");
    expect(setup).toContain("GALLERY_FEATURE_MONTHLY_CENTS");
    expect(setup).toContain('recurring: { interval: "month" }');
    expect(setup).toContain('currency: "usd"');
    expect(setup).toContain('founding_gallery_coupon: "excluded"');
    expect(setup).toContain("foundingGalleryCouponExcluded");
    expect(setup).not.toMatch(/applies_to:[\s\S]{0,240}gallery_feature_monthly/);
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
    expect(env).toContain('GALLERY_FEATURE_MONTHLY_CENTS="19900"');
  });
});
