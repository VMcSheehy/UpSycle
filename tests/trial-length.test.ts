import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { buildAudienceEmail } from "@/lib/audience-email";
import { FOUNDING_GALLERY_FREE_DAYS } from "@/lib/gallery-plans";
import { billingBanner, sellerSubscriptionCheckoutParams, trialDaysForCheckout } from "@/lib/seller-billing";
import { FOUNDING_OFFER, TRIAL_DAYS, sellerFaqItems } from "@/lib/tiers";

const logo = "https://upsyclemarket.com/brand/wordmark.webp";

describe("regular seller trial", () => {
  it("is 14 days in checkout, copy, and email, and leaves founding and galleries at 90", () => {
    expect(TRIAL_DAYS).toBe(14);
    expect(trialDaysForCheckout(false)).toBe(14);
    expect(trialDaysForCheckout(true)).toBe(90);
    expect(FOUNDING_OFFER.trialDays).toBe(90);
    expect(FOUNDING_OFFER.percentOff).toBe(50);
    expect(FOUNDING_OFFER.durationInMonths).toBe(9);
    expect(FOUNDING_OFFER.promoCode).toBe("FOUNDING50");
    expect(FOUNDING_GALLERY_FREE_DAYS).toBe(90);

    const regular = sellerSubscriptionCheckoutParams({
      priceId: "price_1",
      sellerProfileId: "seller-1",
      customerId: null,
      customerEmail: "artist@example.com",
      founder: false,
      siteUrl: "https://upsycle.example",
      integrationSuffix: "abcdefgh",
    });
    const founder = sellerSubscriptionCheckoutParams({
      priceId: "price_1",
      sellerProfileId: "seller-1",
      customerId: null,
      customerEmail: "artist@example.com",
      founder: true,
      siteUrl: "https://upsycle.example",
      integrationSuffix: "abcdefgh",
    });
    expect(regular.subscription_data?.trial_period_days).toBe(14);
    expect(founder.subscription_data?.trial_period_days).toBe(90);

    expect(billingBanner(null, new Date("2026-06-15T00:00:00.000Z"))?.message).toContain("14-day free trial");
    expect(billingBanner(null, new Date("2026-06-15T00:00:00.000Z"))?.message).toContain("90 days free");
    expect(sellerFaqItems().map((item) => item.answer).join(" ")).toContain("14-day trial");

    const welcome = buildAudienceEmail({
      id: "artist-welcome",
      firstName: "Elena",
      logoUrl: logo,
      prelaunch: null,
    });
    const approved = buildAudienceEmail({
      id: "seller-approved",
      firstName: "Elena",
      audience: "artist",
      shopName: "Studio Elena",
      logoUrl: logo,
      prelaunch: null,
    });
    const galleryApproved = buildAudienceEmail({
      id: "seller-approved",
      firstName: "James",
      audience: "gallery",
      galleryName: "North Room",
      logoUrl: logo,
      prelaunch: null,
    });
    expect(welcome.text).toContain("14-day free trial");
    expect(welcome.text).not.toContain("7-day free trial");
    expect(approved.text).toContain("14-day free trial");
    expect(galleryApproved.text).not.toContain("14-day free trial");
    expect(galleryApproved.text).toContain("3 months free");

    const galleryCheckout = readFileSync("app/api/galleries/billing/checkout/route.ts", "utf8");
    expect(galleryCheckout).toContain("FOUNDING_GALLERY_FREE_DAYS");
    expect(galleryCheckout).not.toContain("TRIAL_DAYS");
  });
});
