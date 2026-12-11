import { describe, expect, it } from "vitest";

import { sellerTradeOrderEmail } from "@/lib/order-email-content";
import {
  TRADE_DISCLOSURE_ACK,
  TRADE_LISTING_BLOCKED,
  sellingToTheTradeParagraphs,
  tradeListingBlocked,
  tradeListingExample,
} from "@/lib/trade-disclosure";
import { validateSellerSignup } from "@/lib/validation/sellerSignup";
import { validateGalleryApplication } from "@/lib/validation/pathApplications";

const address = {
  line1: "1 Studio Lane",
  city: "Santa Fe",
  state: "NM",
  postalCode: "87501",
  country: "US",
};

describe("trade disclosure acknowledgment", () => {
  it("blocks a listing until the seller has acknowledged, and stores that as a timestamp", () => {
    expect(tradeListingBlocked(null)).toBe(true);
    expect(tradeListingBlocked(undefined)).toBe(true);
    expect(tradeListingBlocked("not-a-date")).toBe(true);
    const acknowledgedAt = new Date("2026-12-10T18:00:00.000Z");
    expect(tradeListingBlocked(acknowledgedAt)).toBe(false);
    expect(tradeListingBlocked(acknowledgedAt.toISOString())).toBe(false);
    expect(TRADE_LISTING_BLOCKED).toContain("before this listing can go live");
  });

  it("requires the acknowledgment sentence on artist and gallery applications", () => {
    expect(TRADE_DISCLOSURE_ACK).toBe(
      "I understand that trade members buy at my trade discount and UpSycle keeps 10% of the trade price on trade orders",
    );
    const sellerErrors = validateSellerSignup(
      {
        email: "ada@example.com",
        password: "a-long-password",
        address,
        websiteUrl: "https://ada.example",
        socialMediaUrls: [],
        expectedMonthlySales: 4,
        samplePhotoUrls: Array.from({ length: 5 }, () => "https://cdn.example/product-photos/user/photo.jpg"),
        primaryArtForm: "painting",
        acceptedTerms: true,
        tier: "TIER_3",
      },
      { requireCredentials: false },
    );
    expect(sellerErrors).toContain("Please acknowledge selling to the trade before you apply.");

    const galleryErrors = validateGalleryApplication({ tradeDisclosureAcknowledged: false });
    expect(galleryErrors).toContain("Please acknowledge selling to the trade before you apply.");
  });

  it("shows the $2,000 worked example and the same facts in the seller explanation", () => {
    const example = tradeListingExample({ listPriceCents: 200_000, discountPercent: 15, enabled: true });
    expect(example.tradePriceCents).toBe(170_000);
    expect(example.commissionCents).toBe(17_000);
    expect(example.sellerNetCents).toBe(153_000);
    expect(example.summary).toContain("trade price $1,700.00");
    expect(example.summary).toContain("UpSycle $170.00");
    expect(example.summary).toContain("you receive $1,530.00");
    expect(example.summary).toContain("The buyer pays shipping.");

    const copy = sellingToTheTradeParagraphs().join(" ");
    expect(copy).toContain("10%");
    expect(copy).toContain("0% commission");
    expect(copy).toContain("$1,530");
    expect(copy).not.toMatch(/\b(crafts|handmade|upcycled)\b/i);
  });

  it("labels the seller trade-order email with the discount percent and the 10% commission", () => {
    const email = sellerTradeOrderEmail({
      orderId: "order-trade-1",
      lines: [
        {
          title: "Low Tide, Carmine",
          listPriceCents: 200_000,
          tradeDiscountPercent: 15,
          tradeDiscountCents: 30_000,
          tradePriceCents: 170_000,
          commissionCents: 17_000,
          sellerNetCents: 153_000,
          shippingCents: 2_200,
        },
      ],
    });
    expect(email.text).toContain("Trade discount (15%) $300.00.");
    expect(email.text).toContain("UpSycle trade commission (10%) $170.00.");
    expect(email.text).toContain("You receive $1530.00.");
  });
});
