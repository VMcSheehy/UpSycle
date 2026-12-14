import { describe, expect, it } from "vitest";

import {
  GALLERY_ARTIST_NOT_APPROVED,
  GALLERY_ARTIST_REQUIRED,
  artistNameMatches,
  assignRosterSlugs,
  creditFromListing,
  listingSearchText,
  orderLineCredit,
  rosterArtistSelectionError,
  rosterProfileErrors,
  workCredit,
} from "@/lib/gallery-roster";
import { connectTransfersBySeller } from "@/lib/platform-settlement";
import { sellerListingsArePublic } from "@/lib/seller-billing";

const GALLERY_SHOP = "gallery-shop";
const ACCOUNT_HOLDER = "Mateo Alvarez";

describe("gallery roster picker", () => {
  it("requires an approved artist who belongs to that gallery", () => {
    expect(
      rosterArtistSelectionError({
        isGalleryShop: true,
        galleryArtistId: "",
        artist: null,
        galleryProfileId: "gallery-1",
      }),
    ).toBe(GALLERY_ARTIST_REQUIRED);

    expect(
      rosterArtistSelectionError({
        isGalleryShop: true,
        galleryArtistId: "artist-1",
        artist: null,
        galleryProfileId: "gallery-1",
      }),
    ).toBe(GALLERY_ARTIST_NOT_APPROVED);

    expect(
      rosterArtistSelectionError({
        isGalleryShop: true,
        galleryArtistId: "artist-1",
        artist: { galleryProfileId: "gallery-1", approvalStatus: "PENDING" },
        galleryProfileId: "gallery-1",
      }),
    ).toBe(GALLERY_ARTIST_NOT_APPROVED);

    expect(
      rosterArtistSelectionError({
        isGalleryShop: true,
        galleryArtistId: "artist-1",
        artist: { galleryProfileId: "other-gallery", approvalStatus: "APPROVED" },
        galleryProfileId: "gallery-1",
      }),
    ).toBe(GALLERY_ARTIST_NOT_APPROVED);

    expect(
      rosterArtistSelectionError({
        isGalleryShop: true,
        galleryArtistId: "artist-1",
        artist: { galleryProfileId: "gallery-1", approvalStatus: "APPROVED" },
        galleryProfileId: "gallery-1",
      }),
    ).toBeNull();

    expect(
      rosterArtistSelectionError({
        isGalleryShop: false,
        galleryArtistId: "artist-1",
        artist: null,
        galleryProfileId: null,
      }),
    ).toBeNull();
  });

  it("keeps roster bios short and slugs unique inside a gallery", () => {
    expect(rosterProfileErrors({ bio: "A short note." })).toEqual([]);
    expect(rosterProfileErrors({ bio: "x".repeat(401) }).length).toBe(1);
    expect(assignRosterSlugs(["Ines Moreau", "Ines Moreau", "Samir El-Sayed"])).toEqual([
      "ines-moreau",
      "ines-moreau-2",
      "samir-el-sayed",
    ]);
  });
});

describe("gallery work credit", () => {
  const ines = {
    name: "Ines Moreau",
    slug: "ines-moreau",
    approvalStatus: "APPROVED",
    galleryProfile: { galleryName: "Northlight Gallery", slug: "northlight" },
  };

  it("credits the roster artist and names the gallery, never the account holder", () => {
    const credit = creditFromListing({
      sellerProfileId: GALLERY_SHOP,
      sellerProfile: {
        slug: "northlight",
        user: { firstName: "Mateo", lastName: "Alvarez", email: "mateo@example.com" },
        galleryShop: { galleryName: "Northlight Gallery", slug: "northlight" },
      },
      galleryArtist: ines,
    });

    expect(credit.creatorName).toBe("Ines Moreau");
    expect(credit.creatorHref).toBe("/galleries/northlight/artists/ines-moreau");
    expect(credit.representedByName).toBe("Northlight Gallery");
    expect(credit.representedByHref).toBe("/galleries/northlight");
    expect(credit.line).toBe("Ines Moreau, represented by Northlight Gallery");
    expect(credit.line).not.toContain(ACCOUNT_HOLDER);
    expect(credit.creatorName).not.toBe(ACCOUNT_HOLDER);
    expect(credit.askGoesToGallery).toBe(true);
    expect(credit.payoutSellerProfileId).toBe(GALLERY_SHOP);
  });

  it("does not use the account holder's name when a gallery work has no artist yet", () => {
    const credit = workCredit({
      sellerProfileId: GALLERY_SHOP,
      sellerPersonalName: ACCOUNT_HOLDER,
      galleryName: "Northlight Gallery",
      gallerySlug: "northlight",
      galleryArtist: null,
    });
    expect(credit.creatorName).toBe("Northlight Gallery");
    expect(credit.line).not.toContain(ACCOUNT_HOLDER);
  });

  it("keeps an independent artist's own name", () => {
    const credit = workCredit({
      sellerProfileId: "ada",
      sellerSlug: "ada-lorde",
      sellerPersonalName: "Ada Lorde",
    });
    expect(credit.creatorName).toBe("Ada Lorde");
    expect(credit.creatorHref).toBe("/sellers/ada-lorde");
    expect(credit.representedByName).toBeNull();
    expect(credit.askGoesToGallery).toBe(false);
    expect(credit.payoutSellerProfileId).toBe("ada");
  });

  it("prints artist and gallery on a receipt line", () => {
    const line = orderLineCredit({
      artistCreditName: "Ines Moreau",
      galleryCreditName: "Northlight Gallery",
      sellerPersonalName: ACCOUNT_HOLDER,
      sellerIsGallery: true,
      galleryShopName: "Northlight Gallery",
    });
    expect(line).toBe("Ines Moreau, represented by Northlight Gallery");
    expect(line).not.toContain(ACCOUNT_HOLDER);
  });

  it("finds a work when the search text includes the artist", () => {
    const hay = listingSearchText({
      title: "Ochre Field",
      description: "A painting.",
      artistName: "Ines Moreau",
    }).toLowerCase();
    expect(hay.includes("ines moreau")).toBe(true);
    expect(artistNameMatches("Ines Moreau", "ines")).toBe(true);
    expect(artistNameMatches("Ines Moreau", "Mateo")).toBe(false);
    expect(artistNameMatches(null, "Ines")).toBe(false);
  });
});

describe("gallery payout destination", () => {
  it("sends the item price to the gallery shop, not a roster artist", () => {
    const credit = workCredit({
      sellerProfileId: GALLERY_SHOP,
      sellerPersonalName: ACCOUNT_HOLDER,
      galleryName: "Northlight Gallery",
      gallerySlug: "northlight",
      galleryArtist: {
        name: "Ines Moreau",
        slug: "ines-moreau",
        approvalStatus: "APPROVED",
        galleryProfile: { galleryName: "Northlight Gallery", slug: "northlight" },
      },
    });
    expect(credit.payoutSellerProfileId).toBe(GALLERY_SHOP);
    expect(
      connectTransfersBySeller([
        { sellerProfileId: credit.payoutSellerProfileId, unitPriceCents: 292_500, quantity: 1 },
      ]),
    ).toEqual([{ sellerProfileId: GALLERY_SHOP, amountCents: 292_500 }]);
  });

  it("lists a gallery shop from its gallery plan, without an artist subscription", () => {
    const now = new Date("2026-06-01T00:00:00.000Z");
    expect(
      sellerListingsArePublic(
        {
          approvalStatus: "APPROVED",
          payoutsEnabled: true,
          subscription: null,
          galleryShop: { applicationStatus: "APPROVED", billingStatus: "ACTIVE" },
        },
        now,
      ),
    ).toBe(true);
    expect(
      sellerListingsArePublic(
        {
          approvalStatus: "APPROVED",
          payoutsEnabled: true,
          subscription: null,
          galleryShop: { applicationStatus: "APPROVED", billingStatus: "NONE" },
        },
        now,
      ),
    ).toBe(false);
  });
});
