import { describe, expect, it } from "vitest";

import { guestCheckoutDecision } from "@/lib/guest-buyer";
import { artistOfTheWeekWorks, composeFeatured } from "@/lib/home-layout";
import { soldListingIsPublic, soldPublicUntil } from "@/lib/sold-listing";
import {
  assignTopArtistWeeks,
  homepagePlacement,
  PAID_HOME_ADDON_SLOTS,
  TOP_ARTIST_HOME_SLOTS,
  weeksInMonth,
} from "@/lib/top-artist-rotation";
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

  it("gives every Top Artist one week and keeps paid add-ons separate", () => {
    const artists = ["c", "a", "b", "d", "e", "f", "g", "h"].map((id) => ({ id }));
    const weeks = assignTopArtistWeeks(artists, 4);
    expect(weeks).toHaveLength(4);
    expect(weeks.map((week) => week.length)).toEqual([2, 2, 2, 2]);
    expect(weeks.flat().map((artist) => artist.id).sort()).toEqual(artists.map((artist) => artist.id).sort());
    const december = new Date(Date.UTC(2026, 11, 1));
    expect(weeksInMonth(december).weekCount).toBe(5);
    expect(weeksInMonth(new Date(Date.UTC(2026, 11, 8))).weekIndex).toBe(1);

    const placed = homepagePlacement({
      scheduled: weeks[0],
      paid: [{ id: "a" }, { id: "paid-1" }, { id: "paid-2" }],
    });
    expect(placed.rotation.map((artist) => artist.id)).toEqual(["a", "e"]);
    expect(placed.paid.map((artist) => artist.id)).toEqual(["paid-1", "paid-2"]);
    expect(TOP_ARTIST_HOME_SLOTS).toBe(4);
    expect(PAID_HOME_ADDON_SLOTS).toBe(4);
  });

  it("keeps a sold piece public for 7 days and then hides it", () => {
    const soldAt = new Date("2026-12-01T00:00:00.000Z");
    expect(soldListingIsPublic(soldAt, new Date("2026-12-07T23:59:00.000Z"))).toBe(true);
    expect(soldListingIsPublic(soldAt, soldPublicUntil(soldAt))).toBe(false);
    expect(soldListingIsPublic(null)).toBe(false);
  });

  it("does not attach a guest checkout to an existing account", () => {
    expect(guestCheckoutDecision(null)).toBe("create");
    expect(guestCheckoutDecision({ cognitoSub: "guest:abc" })).toBe("reuse");
    expect(guestCheckoutDecision({ cognitoSub: "cognito-sub" })).toBe("sign-in");
  });
});
