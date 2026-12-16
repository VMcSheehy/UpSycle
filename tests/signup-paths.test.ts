import { describe, expect, it } from "vitest";

import { buildAudienceEmail, prelaunchLine, ALLOWED_EMAIL_HEX } from "@/lib/audience-email";
import { audienceEmailMaySend } from "@/lib/audience-mail";
import {
  galleryCheckoutDecision,
  galleryPlanHeadline,
  galleryPlanLabel,
  galleryPriceCents,
  isGalleryPlanId,
  planFitsArtistCount,
  rosterFitsPlan,
  suggestedGalleryPlan,
} from "@/lib/gallery-plans";
import { validateGalleryApplication } from "@/lib/validation/pathApplications";
import { GALLERY_ADDONS } from "@/lib/gallery-addons";
import { connectTransferDecision, connectTransfersBySeller, settleCharge } from "@/lib/platform-settlement";
import { missingTerms, requiredTerms } from "@/lib/terms";
import { foundingTradeProUntil, tradeCheckoutExempt, tradeProIsComped } from "@/lib/trade-program";
import { reviewTransition } from "@/lib/application-review";
import { sellerListingsArePublic } from "@/lib/seller-billing";

const logo = "https://upsyclemarket.com/brand/wordmark.webp";

function hexes(html: string): string[] {
  return html.match(/#[0-9a-fA-F]{6}/g)?.map((color) => color.toLowerCase()) ?? [];
}

describe("gallery annual billing", () => {
  it("uses ten times the monthly price, including two months", () => {
    expect(galleryPriceCents("STUDIO", "year", 4)).toBe(79000);
    expect(galleryPriceCents("COLLECTIVE", "year", 10)).toBe(149000);
    expect(galleryPriceCents("SHOWCASE", "year", 20)).toBe(299000);
    expect(galleryPriceCents("SHOWCASE", "month", 32)).toBe(29900);
    expect(galleryPriceCents("SHOWCASE", "year", 32)).toBe(299000);
    expect(galleryPriceCents("SHOWCASE", "quarter", 40)).toBe(89700);
    expect(suggestedGalleryPlan(12)).toBe("COLLECTIVE");
    expect(suggestedGalleryPlan(32)).toBe("SHOWCASE");
    expect(galleryPlanHeadline("SHOWCASE", "month")).toBe("$299/mo");
    expect(galleryPlanHeadline("SHOWCASE", "year")).toBe("$2,990/yr");
    expect(isGalleryPlanId("ENTERPRISE")).toBe(false);
    expect(galleryPlanLabel("ENTERPRISE")).toBe("Showcase");
    expect(galleryPlanLabel("SHOWCASE")).toBe("Showcase");
    expect(planFitsArtistCount("STUDIO", 5)).toBe(true);
    expect(planFitsArtistCount("STUDIO", 6)).toBe(false);
    expect(planFitsArtistCount("COLLECTIVE", 6)).toBe(true);
    expect(planFitsArtistCount("SHOWCASE", 16)).toBe(true);
    expect(planFitsArtistCount("SHOWCASE", 15)).toBe(false);
    expect(planFitsArtistCount("SHOWCASE", 31)).toBe(true);
    expect(rosterFitsPlan("SHOWCASE", 40)).toBe(true);
    expect(rosterFitsPlan("STUDIO", 6)).toBe(false);
    expect(
      galleryCheckoutDecision({
        billingStatus: "ACTIVE",
        stripeSubscriptionId: "sub_gallery",
        hasCustomer: true,
        plan: "SHOWCASE",
        artistCount: 18,
        openCheckoutSession: false,
      }).action,
    ).toBe("portal");
    expect(
      galleryCheckoutDecision({
        billingStatus: "NONE",
        stripeSubscriptionId: null,
        hasCustomer: false,
        plan: "SHOWCASE",
        artistCount: 40,
        openCheckoutSession: false,
      }).action,
    ).toBe("checkout");
    expect(
      galleryCheckoutDecision({
        billingStatus: "NONE",
        stripeSubscriptionId: null,
        hasCustomer: false,
        plan: "STUDIO",
        artistCount: 18,
        openCheckoutSession: false,
      }),
    ).toMatchObject({ action: "reject", status: 400 });
    expect(
      galleryCheckoutDecision({
        billingStatus: "NONE",
        stripeSubscriptionId: null,
        hasCustomer: true,
        plan: "SHOWCASE",
        artistCount: 18,
        openCheckoutSession: true,
      }),
    ).toMatchObject({ action: "reject", status: 409 });
    const tooMany = validateGalleryApplication({
      plan: "STUDIO",
      artistCount: 4,
      roster: ["Ada", "Bea", "Cam", "Dee", "Eve", "Fay"].map((name) => ({ name })),
    });
    expect(tooMany.some((error) => error.includes("roster has 6 artists"))).toBe(true);
  });
});

describe("audience letters", () => {
  it("shows only that audience's prices and the allowed colors", () => {
    const artist = buildAudienceEmail({ id: "artist-welcome", firstName: "Elena", logoUrl: logo, prelaunch: "Launch date coming soon." });
    const gallery = buildAudienceEmail({ id: "gallery-welcome", firstName: "James", galleryName: "North Room", logoUrl: logo, prelaunch: null });
    const designer = buildAudienceEmail({ id: "designer-welcome", firstName: "Amelia", logoUrl: logo, prelaunch: "Launch date coming soon." });
    const collector = buildAudienceEmail({ id: "collector-welcome", firstName: "Claire", logoUrl: logo, prelaunch: "Launch date coming soon." });

    expect(artist.subject).toContain("Elena");
    expect(artist.text).toContain("$39.99");
    expect(artist.text).toContain("$24.99");
    expect(artist.text).toContain("$14.99");
    expect(artist.text).not.toContain("Collective");
    expect(artist.text).not.toContain("Trade Pro");
    expect(artist.text).toContain("Launch date coming soon.");
    expect(artist.text).toContain("Victoria McSheehy");
    expect(artist.text).toContain("full price of the work");

    expect(gallery.text).toContain("$79");
    expect(gallery.text).toContain("$790");
    expect(gallery.text).toContain("$1,490");
    expect(gallery.text).toContain("$2,990");
    expect(gallery.text).toContain("Showcase, 16 to 30 artists");
    expect(gallery.text).not.toMatch(/Enterprise/i);
    expect(gallery.text).not.toMatch(/per artist/i);
    expect(gallery.text).not.toContain("$39.99");
    expect(gallery.text).not.toContain("$24.99");
    expect(gallery.text).not.toContain("Trade Pro");
    expect(gallery.text).not.toContain("Launch date coming soon.");

    expect(designer.text).toContain("$795");
    expect(designer.text).toContain("12 months");
    expect(designer.text).not.toContain("$39.99");
    expect(designer.text).not.toContain("$79 a month");

    expect(collector.text).toContain("8%");
    expect(collector.text).not.toContain("$39.99");
    expect(collector.text).not.toContain("$795");
    expect(collector.text).not.toContain("Studio");

    for (const letter of [artist, gallery, designer, collector]) {
      for (const color of hexes(letter.html)) {
        expect(ALLOWED_EMAIL_HEX).toContain(color);
      }
      expect(letter.text).toContain("Victoria McSheehy");
    }
  });

  it("reads the pre-launch line from config", () => {
    expect(prelaunchLine(undefined)).toBe("Launch date coming soon.");
    expect(prelaunchLine("off")).toBeNull();
    expect(prelaunchLine("Opening in spring.")).toBe("Opening in spring.");
  });

  it("does not send during tests", () => {
    expect(audienceEmailMaySend()).toBe(false);
  });
});

describe("terms and review", () => {
  it("requires a role agreement for sellers, galleries, and trade", () => {
    expect(requiredTerms("COLLECTOR").map((doc) => doc.document)).toEqual(["TERMS", "PRIVACY"]);
    expect(missingTerms([{ document: "TERMS", version: "2026-08-25" }], "ARTIST")).toContain("SELLER_AGREEMENT");
    expect(missingTerms(requiredTerms("DESIGNER").map((doc) => ({ document: doc.document, version: doc.version })), "DESIGNER")).toEqual([]);
  });

  it("moves an application through approve, reject, and needs-info", () => {
    expect(reviewTransition("PENDING", "approve")).toBe("APPROVED");
    expect(reviewTransition("PENDING", "reject")).toBe("REJECTED");
    expect(reviewTransition("PENDING", "needs-info")).toBe("NEEDS_INFO");
    expect(reviewTransition("NEEDS_INFO", "approve")).toBe("APPROVED");
    expect(reviewTransition("REJECTED", "approve")).toBeNull();
  });
});

describe("connect payout and publish rule", () => {
  it("transfers the full item price and keeps shipping, insurance, and the fee", () => {
    const settlement = settleCharge({
      lines: [{ unitPriceCents: 240000, quantity: 1, platformHeldCents: 4500 + 1200 }],
      buyerServiceFeeCents: 15400,
    });
    expect(settlement.connectTransferCents).toBe(240000);
    expect(settlement.platformTotalCents).toBe(4500 + 1200 + 15400);
    expect(connectTransfersBySeller([
      { sellerProfileId: "a", unitPriceCents: 240000, quantity: 1 },
      { sellerProfileId: "b", unitPriceCents: 10000, quantity: 2 },
    ])).toEqual([
      { sellerProfileId: "a", amountCents: 240000 },
      { sellerProfileId: "b", amountCents: 20000 },
    ]);
    expect(connectTransferDecision({ mode: "live", connectAccountId: "acct", payoutsEnabled: true, amountCents: 100 })).toBe("skip");
    expect(connectTransferDecision({ mode: "test", connectAccountId: "acct", payoutsEnabled: true, amountCents: 100 })).toBe("send");
    expect(connectTransferDecision({ mode: "test", connectAccountId: null, payoutsEnabled: true, amountCents: 100 })).toBe("skip");
  });

  it("hides a shop until payouts are verified", () => {
    const now = new Date("2026-06-01T00:00:00.000Z");
    expect(sellerListingsArePublic({
      approvalStatus: "APPROVED",
      payoutsEnabled: false,
      subscription: { status: "ACTIVE", delinquentSince: null },
    }, now)).toBe(false);
    expect(sellerListingsArePublic({
      approvalStatus: "APPROVED",
      payoutsEnabled: true,
      subscription: { status: "ACTIVE", delinquentSince: null },
    }, now)).toBe(true);
  });
});

describe("trade founding", () => {
  it("comps Trade Pro for 12 months and exempts verified designers from the buyer fee", () => {
    const granted = new Date("2026-01-15T00:00:00.000Z");
    const until = foundingTradeProUntil(granted);
    expect(until.toISOString().slice(0, 10)).toBe("2027-01-15");
    expect(tradeProIsComped({ foundingDesigner: true, tradeProFreeUntil: until }, new Date("2026-12-01T00:00:00.000Z"))).toBe(true);
    expect(tradeProIsComped({ foundingDesigner: true, tradeProFreeUntil: until }, new Date("2027-02-01T00:00:00.000Z"))).toBe(false);
    expect(tradeCheckoutExempt({ approvalStatus: "APPROVED" })).toBe(true);
    expect(tradeCheckoutExempt({ approvalStatus: "PENDING" })).toBe(false);
    expect(GALLERY_ADDONS.map((addon) => addon.priceCents)).toEqual([14900, 2900, 8900, 12900, 4900, 34900, 4900, 9900]);
  });
});
