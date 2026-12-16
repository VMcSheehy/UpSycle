import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import GalleryPlanPicker from "@/components/galleries/GalleryPlanPicker";
import PlanBenefitList, { SocialFeaturesNote } from "@/components/plans/PlanBenefitList";
import { GALLERY_PLANS } from "@/lib/gallery-plans";
import {
  ARTIST_SOCIAL_LINE,
  FREE_HIGHLIGHT_WEEK,
  GALLERY_FEATURE_LINE,
  GALLERY_ROUNDUP_LINE,
  SOCIAL_FEATURES_NOTE,
  artistPlanCard,
  galleryPlanCard,
} from "@/lib/plan-benefits";
import { SELLER_PLANS, planById } from "@/lib/tiers";

const BANNED = /\b(crafts?|handmade|upcycled)\b/i;

describe("artist plan cards", () => {
  it("gives each plan an intro and three to five bullets from the catalog", () => {
    for (const plan of SELLER_PLANS) {
      const card = artistPlanCard(plan.id);
      expect(card.intro).toBe(plan.audience);
      expect(card.bullets.length).toBeGreaterThanOrEqual(3);
      expect(card.bullets.length).toBeLessThanOrEqual(5);
      expect(card.bullets[0]).toBe(FREE_HIGHLIGHT_WEEK[plan.id]);
      expect(card.bullets[1]).toBe(ARTIST_SOCIAL_LINE[plan.id]);
      const joined = card.bullets.join(" ");
      expect(joined).toContain(plan.comparison.listings === "Unlimited" ? "Unlimited" : plan.comparison.listings);
      expect(joined.toLowerCase()).toContain(plan.comparison.shopProducts.toLowerCase());
      expect(joined).not.toMatch(BANNED);
      expect(card.intro).not.toMatch(BANNED);
    }
  });

  it("places the free highlight week on the home page, a subcategory, or a category", () => {
    expect(artistPlanCard("TIER_1").bullets[0]).toBe("One free highlight week a month on the home page");
    expect(artistPlanCard("TIER_2").bullets[0]).toBe("One free highlight week a month on a subcategory page");
    expect(artistPlanCard("TIER_3").bullets[0]).toBe("One free highlight week a month on a category page");
  });

  it("states social capacity with up to or eligible, and names the paid spotlight priority", () => {
    expect(ARTIST_SOCIAL_LINE.TIER_1).toMatch(/Up to one dedicated feed spotlight/);
    expect(ARTIST_SOCIAL_LINE.TIER_1).toMatch(/Instagram, TikTok, Facebook, and Pinterest/);
    expect(ARTIST_SOCIAL_LINE.TIER_1).toMatch(/monthly Instagram Story/);
    expect(ARTIST_SOCIAL_LINE.TIER_1).toMatch(/first priority on paid social spotlights/);
    expect(ARTIST_SOCIAL_LINE.TIER_2).toMatch(/monthly Instagram Story/);
    expect(ARTIST_SOCIAL_LINE.TIER_2).toMatch(/eligible for quarterly themed collector roundups/);
    expect(ARTIST_SOCIAL_LINE.TIER_3).toMatch(/Eligible for themed collector roundups/);
    expect(ARTIST_SOCIAL_LINE.TIER_3).toMatch(/@upsyclemarket/);
    for (const line of Object.values(ARTIST_SOCIAL_LINE)) expect(line).not.toMatch(BANNED);
  });
});

describe("gallery plan cards", () => {
  it("keeps roster artists eligible for roundups, and features Showcase once a quarter", () => {
    for (const plan of GALLERY_PLANS) {
      const card = galleryPlanCard(plan.id);
      expect(card.intro).toBe(`For a gallery of ${plan.summary}.`);
      expect(card.bullets.length).toBeGreaterThanOrEqual(3);
      expect(card.bullets.length).toBeLessThanOrEqual(5);
      expect(card.bullets).toContain(GALLERY_ROUNDUP_LINE);
      expect(card.bullets.join(" ")).toContain("$12");
      expect(card.intro + card.bullets.join(" ")).not.toMatch(BANNED);
      if (plan.id === "SHOWCASE") {
        expect(card.bullets.some((line) => line.startsWith(GALLERY_FEATURE_LINE))).toBe(true);
        expect(card.bullets.join(" ")).toContain("A monthly gallery feature is $199/month.");
      } else {
        expect(card.bullets).not.toContain(GALLERY_FEATURE_LINE);
        expect(card.bullets.join(" ")).not.toContain("$199/month");
      }
    }
  });
});

describe("plan card markup", () => {
  it("renders the bullets and the social footnote", () => {
    const html = renderToStaticMarkup(
      createElement(
        "div",
        null,
        createElement(PlanBenefitList, { card: artistPlanCard("TIER_1") }),
        createElement(SocialFeaturesNote),
      ),
    );
    expect(html).toContain(FREE_HIGHLIGHT_WEEK.TIER_1);
    expect(html).toContain("feed spotlight");
    expect(html).toContain(SOCIAL_FEATURES_NOTE);
    expect(html.replace(/href="[^"]*"/g, "")).not.toMatch(BANNED);
    // Plan cards keep the approved "free highlight week" sentence. The
    // comparison table uses the shorter included-week line from the
    // four-week highlight work. Both name the homepage.
    expect(planById("TIER_1").comparison.placement).toMatch(/homepage/i);
    expect(FREE_HIGHLIGHT_WEEK.TIER_1).toMatch(/home page/i);

    const galleryHtml = renderToStaticMarkup(createElement(PlanBenefitList, { card: galleryPlanCard("SHOWCASE") }));
    expect(galleryHtml).toContain("A monthly gallery feature is $199/month.");
    expect(galleryHtml).not.toMatch(BANNED);
    const studioHtml = renderToStaticMarkup(createElement(PlanBenefitList, { card: galleryPlanCard("STUDIO") }));
    expect(studioHtml).not.toContain("$199/month");

    const picker = renderToStaticMarkup(
      createElement(GalleryPlanPicker, { interval: "month", onChange: () => {} }),
    );
    expect(picker).toContain("Studio");
    expect(picker).toContain("Collective");
    expect(picker).toContain("Showcase");
    expect(picker).toContain("$79/mo");
    expect(picker).toContain("$149/mo");
    expect(picker).toContain("$299/mo");
    expect(picker).toContain("16 to 30 artists");
    expect(picker).not.toMatch(/Enterprise/i);
    expect(picker).not.toMatch(/per artist/i);
    expect(picker).not.toMatch(BANNED);
  });
});
