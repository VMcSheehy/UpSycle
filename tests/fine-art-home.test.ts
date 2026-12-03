import { describe, expect, it } from "vitest";

import { guestCheckoutDecision } from "@/lib/guest-buyer";
import { artistOfTheWeekWorks, composeFeatured } from "@/lib/home-layout";
import { maxListingPhotos, MIN_PRODUCT_PHOTOS } from "@/lib/validation/product";
import { worksOnArtistPage } from "@/lib/tiers";

describe("fine-art homepage and listing limits", () => {
  it("caps paid highlights at four and fills ten featured works", () => {
    const featured = composeFeatured({
      paid: [1, 2, 3, 4, 5].map((id) => ({ id: String(id) })),
      curated: [{ id: "c1" }, { id: "1" }],
      fill: [6, 7, 8, 9, 10, 11].map((id) => ({ id: String(id) })),
    });
    expect(featured).toHaveLength(10);
    expect(featured.filter((work) => work.highlighted)).toHaveLength(4);
    expect(featured.filter((work) => work.highlighted).map((work) => work.id)).toEqual(["1", "2", "3", "4"]);
    expect(featured.some((work) => work.id === "5")).toBe(false);
  });

  it("shows three to six Artist of the Week works", () => {
    expect(artistOfTheWeekWorks([1, 2, 3, 4, 5, 6, 7])).toEqual([1, 2, 3, 4, 5, 6]);
    expect(artistOfTheWeekWorks([1, 2])).toEqual([1, 2]);
  });

  it("sets listing photos to 15/10/5 with a required set of 5, and artist pages to 30/20/12", () => {
    expect(MIN_PRODUCT_PHOTOS).toBe(5);
    expect(maxListingPhotos("TIER_1")).toBe(15);
    expect(maxListingPhotos("TIER_2")).toBe(10);
    expect(maxListingPhotos("TIER_3")).toBe(5);
    expect(worksOnArtistPage("TIER_1")).toBe(30);
    expect(worksOnArtistPage("TIER_2")).toBe(20);
    expect(worksOnArtistPage("TIER_3")).toBe(12);
  });

  it("does not attach a guest checkout to an existing account", () => {
    expect(guestCheckoutDecision(null)).toBe("create");
    expect(guestCheckoutDecision({ cognitoSub: "guest:abc" })).toBe("reuse");
    expect(guestCheckoutDecision({ cognitoSub: "cognito-sub" })).toBe("sign-in");
  });
});
