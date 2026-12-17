import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { galleryAddonCheckoutParams, gallerySubscriptionCheckoutParams } from "@/lib/gallery-checkout";
import { galleryAddonLookupKey } from "@/lib/gallery-addons";
import {
  FOUNDING_GALLERY_COUPON_ID,
  galleryBasePriceCents,
  galleryPlanLookupKey,
  galleryPriceCents,
} from "@/lib/gallery-plans";
import { placementLookupKey } from "@/lib/placement-terms";
import { foundingCouponSchedule } from "@/lib/seller-billing";

describe("gallery catalog checkout", () => {
  it("uses catalog prices and a 90-day trial for founding galleries, then schedules 25% off", () => {
    expect(galleryPlanLookupKey("STUDIO", "month")).toBe("upsycle_gallery_studio_monthly");
    expect(galleryPlanLookupKey("SHOWCASE", "year")).toBe("upsycle_gallery_showcase_annual");
    expect(galleryAddonLookupKey("viewing_room")).toBe("upsycle_gallery_addon_viewing_room");
    expect(galleryBasePriceCents("STUDIO", "month")).toBe(7900);
    expect(galleryPriceCents("SHOWCASE", "month", 33)).toBe(29900);
    expect(galleryPriceCents("SHOWCASE", "year", 40)).toBe(299000);

    const founder = gallerySubscriptionCheckoutParams({
      priceId: "price_studio",
      galleryProfileId: "gal_1",
      plan: "SHOWCASE",
      interval: "month",
      customerId: "cus_1",
      founding: true,
      trialDays: 90,
      siteUrl: "https://upsycle.example",
      integrationSuffix: "abcdefgh",
    });
    expect(founder.line_items).toEqual([{ price: "price_studio", quantity: 1 }]);
    expect(founder.subscription_data?.trial_period_days).toBe(90);
    expect(founder.subscription_data?.metadata?.founding_gallery).toBe("true");
    expect(founder.discounts).toBeUndefined();
    expect(founder).not.toHaveProperty("payment_method_types");
    expect(founder).not.toHaveProperty("automatic_tax");
    expect(founder.integration_identifier).toBe("upsycle_gallery_plan_abcdefgh");
    expect(JSON.stringify(founder)).not.toContain("UpSycle Gallery");
    expect(JSON.stringify(founder)).not.toContain("price_data");

    const regular = gallerySubscriptionCheckoutParams({
      priceId: "price_studio",
      galleryProfileId: "gal_1",
      plan: "STUDIO",
      interval: "year",
      customerId: "cus_1",
      founding: false,
      trialDays: 14,
      siteUrl: "https://upsycle.example",
      integrationSuffix: "abcdefgh",
    });
    expect(regular.subscription_data?.trial_period_days).toBe(14);
    expect(regular.subscription_data?.metadata?.founding_gallery).toBeUndefined();

    const phases = foundingCouponSchedule({
      priceId: "price_studio",
      phaseStart: 1_000,
      trialEnd: 2_000,
      couponId: FOUNDING_GALLERY_COUPON_ID,
    });
    expect(phases?.[0]?.couponId).toBeUndefined();
    expect(phases?.[1]).toMatchObject({ durationMonths: 9, couponId: "founding_gallery_25off_9mo" });
    expect(phases?.[2]?.clearDiscounts).toBe(true);
  });

  it("checks out add-ons, placement, and marketing from catalog lookup keys", () => {
    const addon = galleryAddonCheckoutParams({
      priceId: "price_room",
      quantity: 1,
      purchaseId: "pur_1",
      addonKey: "viewing_room",
      recurring: true,
      customerId: "cus_1",
      customerEmail: "gallery@example.com",
      siteUrl: "https://upsycle.example",
      integrationSuffix: "abcdefgh",
    });
    expect(addon.mode).toBe("subscription");
    expect(addon.line_items).toEqual([{ price: "price_room", quantity: 1 }]);
    expect(addon.metadata?.kind).toBe("gallery_addon");
    expect(addon).not.toHaveProperty("payment_method_types");
    expect(JSON.stringify(addon)).not.toContain("price_data");

    expect(placementLookupKey("HOME", "WEEK")).toBe("upsycle_placement_home_week");
    expect(placementLookupKey("SUBCATEGORY", "WEEK")).toBe("upsycle_placement_subcategory_week");
    expect(placementLookupKey("CATEGORY", "WEEK")).toBe("upsycle_placement_category_week");
    expect(placementLookupKey("HOME", "CYCLE")).toBe("upsycle_placement_home_4week");
    expect(placementLookupKey("SUBCATEGORY", "CYCLE")).toBe("upsycle_placement_subcategory_4week");
    expect(placementLookupKey("CATEGORY", "CYCLE")).toBe("upsycle_placement_category_4week");

    const marketing = readFileSync("app/api/sellers/marketing/purchase/route.ts", "utf8");
    const galleryCheckout = readFileSync("app/api/galleries/billing/checkout/route.ts", "utf8");
    const addonCheckout = readFileSync("app/api/galleries/addons/checkout/route.ts", "utf8");
    const setup = readFileSync("scripts/stripe-setup.ts", "utf8");
    expect(marketing).toContain("lookup_keys");
    expect(galleryCheckout).not.toContain("UpSycle Gallery");
    expect(galleryCheckout).not.toContain("price_data");
    expect(galleryCheckout).toContain("galleryPlanLookupKey");
    expect(addonCheckout).not.toContain("price_data");
    expect(setup).toContain("FOUNDING_GALLERY_COUPON_ID");
    expect(setup).toContain("plan.name");
    expect(FOUNDING_GALLERY_COUPON_ID).toBe("founding_gallery_25off_9mo");
    expect(setup).not.toContain("UpSycle Gallery");
    expect(setup).not.toContain("enterprise_extra");
    expect(setup).not.toMatch(/ENTERPRISE/);
    expect(galleryCheckout).not.toMatch(/ENTERPRISE|galleryExtraArtist/);
  });
});
