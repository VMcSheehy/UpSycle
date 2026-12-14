import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  galleryPlanById,
  galleryPlanHeadline,
  galleryPriceCents,
  galleryStripeRecurring,
  parseGalleryBillingInterval,
  showcasePriceLookupKey,
  showcaseQuarterlyPriceCents,
} from "@/lib/gallery-plans";

describe("Showcase quarterly billing", () => {
  it("bills every three months and keeps the monthly placeholder", () => {
    const monthly = galleryPlanById("SHOWCASE").monthlyPriceCents;
    expect(monthly).toBe(29900);
    expect(showcaseQuarterlyPriceCents()).toBe(monthly * 3);
    expect(galleryStripeRecurring("quarter")).toEqual({ interval: "month", interval_count: 3 });
    expect(galleryStripeRecurring("month")).toEqual({ interval: "month", interval_count: 1 });
    expect(galleryPriceCents("SHOWCASE", "month", 20)).toBe(monthly);
    expect(galleryPriceCents("SHOWCASE", "quarter", 20)).toBe(monthly * 3);
    expect(galleryPriceCents("SHOWCASE", "year", 20)).toBe(299000);
    expect(parseGalleryBillingInterval("SHOWCASE", "quarter")).toBe("quarter");
    expect(parseGalleryBillingInterval("STUDIO", "quarter")).toBe("month");
    expect(galleryPlanHeadline("SHOWCASE", "quarter")).toBe("$897 every 3 months");
    expect(galleryPlanHeadline("STUDIO", "month")).toBe("$79/mo");
    expect(showcasePriceLookupKey("month")).toBe("upsycle_gallery_showcase_monthly");
    expect(showcasePriceLookupKey("quarter")).toBe("upsycle_gallery_showcase_quarterly");

    const setup = readFileSync("scripts/stripe-setup.ts", "utf8");
    const plans = readFileSync("lib/gallery-plans.ts", "utf8");
    expect(setup).toContain("interval_count");
    expect(setup).toContain("showcasePriceLookupKey");
    expect(setup).toContain("TODO(pricing)");
    expect(plans).toContain("TODO(pricing)");
    expect(plans).toContain("monthlyPriceCents: 29900");
    expect(setup).toContain("galleryStripeRecurring");
    expect(readFileSync("app/api/galleries/billing/checkout/route.ts", "utf8")).toContain("showcasePriceLookupKey");
  });
});
