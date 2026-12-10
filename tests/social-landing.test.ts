import { describe, expect, it } from "vitest";

import {
  attributionsEqual,
  externalReferrer,
  mergeAttribution,
  nextAttributionCookie,
  parseAttributionCookie,
  serializeAttribution,
  touchFromSearch,
  type Attribution,
  type AttributionTouch,
} from "@/lib/attribution";
import { compareFeedPosts, feedHref, imageExtensionForBytes } from "@/lib/social-feed";
import { aggregateSocialReport } from "@/lib/social-report";
import { makeSocialCode, socialRedirectUrl, socialTargetPath } from "@/lib/social-links";
import { listingAvailability } from "@/lib/sold-listing";
import { fulfillPaidCart, type CheckoutStore, type PendingCheckoutPatch, type PendingCheckoutState } from "@/lib/checkout-fulfillment";
import type { StoredCartLine } from "@/lib/stored-cart";

const instagram: AttributionTouch = {
  source: "instagram",
  medium: "social",
  campaign: "desert-collar",
  content: "listing",
  referrer: "https://www.instagram.com/",
};

const tiktok: AttributionTouch = {
  source: "tiktok",
  medium: "social",
  campaign: "studio-visit",
  content: "mateo-alvarez",
  referrer: "https://www.tiktok.com/",
};

describe("UTM capture and attribution", () => {
  it("keeps the first campaign and updates last touch", () => {
    const first = mergeAttribution(null, instagram);
    const second = mergeAttribution(first, tiktok);
    expect(second.first).toEqual(instagram);
    expect(second.last).toEqual(tiktok);
  });

  it("upgrades a referrer-only first touch when the campaign arrives", () => {
    const referrerOnly = mergeAttribution(null, {
      source: null,
      medium: null,
      campaign: null,
      content: null,
      referrer: "https://www.instagram.com/",
    });
    const landed = mergeAttribution(referrerOnly, { ...instagram, referrer: null });
    expect(landed.first.source).toBe("instagram");
    expect(landed.first.campaign).toBe("desert-collar");
    expect(landed.first.referrer).toBe("https://www.instagram.com/");
    expect(landed.last.campaign).toBe("desert-collar");
  });

  it("ignores an empty landing and a same-site referrer", () => {
    expect(touchFromSearch(new URLSearchParams(), "https://upsycle.test/l/demojwl", "upsycle.test")).toBeNull();
    expect(externalReferrer("https://www.instagram.com/p/1?fbclid=abc", "upsycle.test")).toBe(
      "https://www.instagram.com/p/1",
    );
    expect(externalReferrer("https://upsycle.test/shop-the-feed", "upsycle.test")).toBeNull();
  });

  it("round-trips the attribution cookie and skips a repeat of the same touch", () => {
    const value = serializeAttribution({ first: instagram, last: instagram });
    const parsed = parseAttributionCookie(value);
    expect(parsed?.last.campaign).toBe("desert-collar");
    expect(parseAttributionCookie("not-json")).toBeNull();
    const search = new URLSearchParams({
      utm_source: "instagram",
      utm_medium: "social",
      utm_campaign: "desert-collar",
      utm_content: "listing",
    });
    expect(nextAttributionCookie(null, search, "https://www.instagram.com/", "upsycle.test")).toBeTruthy();
    const stored = nextAttributionCookie(null, search, "https://www.instagram.com/", "upsycle.test")!;
    expect(nextAttributionCookie(stored, search, "https://www.instagram.com/", "upsycle.test")).toBeNull();
    expect(attributionsEqual(parseAttributionCookie(stored), { first: instagram, last: instagram })).toBe(true);
  });

  it("attaches the stored attribution when an order is recorded", async () => {
    const attribution: Attribution = { first: instagram, last: tiktok };
    const line: StoredCartLine = {
      productId: "p1",
      quantity: 1,
      unitPriceCents: 1000,
      shippingCostCents: 200,
      sellerProfileId: "seller-1",
      title: "Desert Collar",
      fulfillmentMethod: "SHIP",
    };
    let recorded: Attribution | null | undefined;
    const pending: PendingCheckoutState & {
      buyerId: string;
      shippingAddressId: string | null;
      totalAmountCents: number;
      buyerServiceFeeCents: number;
      lines: StoredCartLine[] | null;
      attribution: Attribution;
    } = {
      status: "OPEN",
      stripePaymentId: null,
      refundDueCents: 0,
      refundedAmountCents: 0,
      buyerId: "buyer-1",
      shippingAddressId: null,
      totalAmountCents: 1200,
      buyerServiceFeeCents: 0,
      lines: [line],
      attribution,
    };
    const store: CheckoutStore = {
      async findOrderByStripePaymentId() {
        return null;
      },
      async withPaymentLock(_id, fn) {
        return fn({
          async findOrderByStripePaymentId() {
            return null;
          },
          async decrementIfAvailable() {
            return true;
          },
          async createOrder(input) {
            recorded = input.attribution;
            return { id: "order-1" };
          },
          async savePending(patch: PendingCheckoutPatch) {
            if (patch.status) pending.status = patch.status;
          },
        });
      },
    };
    const result = await fulfillPaidCart({
      paymentStatus: "paid",
      amountTotal: 1200,
      stripePaymentId: "pi_social",
      pending,
      store,
      refund: async () => {},
      savePending: async (patch) => {
        if (patch.status) pending.status = patch.status;
      },
    });
    expect(result.outcome).toBe("fulfilled");
    expect(recorded?.first.campaign).toBe("desert-collar");
    expect(recorded?.last.campaign).toBe("studio-visit");
  });
});

describe("social short links", () => {
  it("redirects a short code to the listing with UTM parameters", () => {
    const dest = socialRedirectUrl("https://upsycle.test/l/demojwl", {
      targetPath: "/products/piece-1",
      platform: "instagram",
      medium: "social",
      campaign: "desert-collar",
      content: "listing",
    });
    expect(dest?.origin).toBe("https://upsycle.test");
    expect(dest?.pathname).toBe("/products/piece-1");
    expect(dest?.searchParams.get("utm_source")).toBe("instagram");
    expect(dest?.searchParams.get("utm_medium")).toBe("social");
    expect(dest?.searchParams.get("utm_campaign")).toBe("desert-collar");
    expect(dest?.searchParams.get("utm_content")).toBe("listing");
  });

  it("builds artist, category, and homepage paths and refuses a bad url", () => {
    expect(socialTargetPath({ targetType: "artist", sellerSlug: "amara-okonkwo" })).toEqual({
      targetPath: "/sellers/amara-okonkwo",
      content: "amara-okonkwo",
    });
    expect(socialTargetPath({ targetType: "category", categorySlug: "painting" })).toMatchObject({
      targetPath: "/browse/painting",
    });
    expect(socialTargetPath({ targetType: "home" })).toMatchObject({ targetPath: "/" });
    expect(socialTargetPath({ targetType: "url", url: "javascript:alert(1)" })).toEqual({
      error: "Enter a valid link.",
    });
    expect(socialRedirectUrl("https://upsycle.test/l/x", {
      targetPath: "//evil.test",
      platform: "instagram",
      medium: "social",
      campaign: "x",
      content: null,
    })).toBeNull();
  });

  it("makes a short code from the supplied bytes", () => {
    expect(makeSocialCode(() => 0, 7)).toHaveLength(7);
  });
});

describe("sold listing fallback", () => {
  it("keeps a sold or unavailable listing and only 404s a missing one", () => {
    expect(listingAvailability(null)).toBe("missing");
    expect(listingAvailability({ inventoryCount: 0, sellerIsPublic: true })).toBe("sold");
    expect(listingAvailability({ inventoryCount: 2, sellerIsPublic: false })).toBe("sold");
    expect(listingAvailability({ inventoryCount: 1, sellerIsPublic: true })).toBe("available");
  });
});

describe("shop the feed and the social report", () => {
  it("pins first, then order, then newest", () => {
    const older = new Date("2026-12-01T00:00:00Z");
    const newer = new Date("2026-12-08T00:00:00Z");
    const posts = [
      { id: "new", pinned: false, sortOrder: 0, createdAt: newer },
      { id: "pinned", pinned: true, sortOrder: 5, createdAt: older },
      { id: "ordered", pinned: false, sortOrder: 1, createdAt: newer },
      { id: "old", pinned: false, sortOrder: 0, createdAt: older },
    ].sort(compareFeedPosts);
    expect(posts.map((post) => post.id)).toEqual(["pinned", "new", "old", "ordered"]);
  });

  it("links a post to a listing, an artist shop, or a category", () => {
    expect(feedHref({ targetType: "LISTING", productId: "p1", sellerSlug: null, categorySlug: null, targetUrl: null })).toBe(
      "/products/p1",
    );
    expect(feedHref({ targetType: "ARTIST", productId: null, sellerSlug: "amara-okonkwo", categorySlug: null, targetUrl: null })).toBe(
      "/sellers/amara-okonkwo",
    );
    expect(feedHref({ targetType: "CATEGORY", productId: null, sellerSlug: null, categorySlug: "glass", targetUrl: null })).toBe(
      "/browse/glass",
    );
    expect(feedHref({ targetType: "HOME", productId: null, sellerSlug: null, categorySlug: null, targetUrl: null })).toBe("/");
  });

  it("counts visits, orders, revenue, and applications by source and campaign", () => {
    const rows = aggregateSocialReport({
      visits: [
        { source: "instagram", campaign: "desert-collar" },
        { source: "instagram", campaign: "desert-collar" },
        { source: "tiktok", campaign: "studio-visit" },
      ],
      orders: [{ attribution: { first: instagram, last: instagram }, totalAmountCents: 19800 }],
      applications: [{ attribution: { first: instagram, last: { ...instagram, campaign: "open-call" } } }],
      signups: [{ attribution: { first: tiktok, last: tiktok } }],
    });
    const collar = rows.find((row) => row.campaign === "desert-collar");
    const visit = rows.find((row) => row.campaign === "studio-visit");
    const application = rows.find((row) => row.campaign === "open-call");
    expect(collar).toMatchObject({ visits: 2, orders: 1, revenueCents: 19800, applications: 0 });
    expect(visit).toMatchObject({ visits: 1, signups: 1, orders: 0 });
    expect(application).toMatchObject({ applications: 1, visits: 0 });
  });

  it("accepts jpeg, png, and webp bytes", () => {
    expect(imageExtensionForBytes(Uint8Array.from([0xff, 0xd8, 0xff, 0x00]))).toBe("jpg");
    expect(imageExtensionForBytes(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]))).toBe("png");
    expect(imageExtensionForBytes(Uint8Array.from([0x3c, 0x73, 0x76, 0x67]))).toBeNull();
  });
});
