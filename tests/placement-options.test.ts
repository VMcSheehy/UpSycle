import { describe, expect, it } from "vitest";

import { addonCycleConfig, upcomingAddonCycle } from "@/lib/addon-cycle";
import {
  homeClaimFits,
  includedClaimDecision,
  includedHighlightForTier,
  monthWeeks,
  planIncludedHomeWeeks,
} from "@/lib/included-highlight";
import {
  addUtcDays,
  fourWeekWindow,
  placementCycleSavingsCents,
  placementLookupKey,
  placementSlotPriceCents,
  remainingOnWeeks,
  reserveDecision,
  slotPriceCents,
} from "@/lib/placement-terms";
import { SELLER_PLANS, sellerFaqItems } from "@/lib/tiers";

const CLOCK = addonCycleConfig({
  ADDON_CYCLE_LENGTH_DAYS: "28",
  ADDON_SELECTION_WINDOW_DAYS: "7",
  ADDON_SELECTION_REMINDER_LEAD_DAYS: "1",
  ADDON_CYCLE_ANCHOR: "2026-01-04",
});

describe("paid placement prices", () => {
  it("keeps the weekly prices and adds the four-week cycle prices", () => {
    expect(placementSlotPriceCents("HOME")).toBe(999);
    expect(placementSlotPriceCents("SUBCATEGORY")).toBe(799);
    expect(placementSlotPriceCents("CATEGORY")).toBe(599);
    expect(placementSlotPriceCents("HOME", "CYCLE")).toBe(3499);
    expect(placementSlotPriceCents("SUBCATEGORY", "CYCLE")).toBe(2799);
    expect(placementSlotPriceCents("CATEGORY", "CYCLE")).toBe(2099);
    expect(placementCycleSavingsCents("HOME")).toBe(497);
    expect(placementCycleSavingsCents("SUBCATEGORY")).toBe(397);
    expect(placementCycleSavingsCents("CATEGORY")).toBe(297);
  });

  it("uses env lookup keys for the three four-week prices and code keys for weekly", () => {
    expect(placementLookupKey("HOME", "WEEK", {})).toBe("upsycle_placement_home_week");
    expect(placementLookupKey("SUBCATEGORY", "WEEK", {})).toBe("upsycle_placement_subcategory_week");
    expect(placementLookupKey("CATEGORY", "WEEK", {})).toBe("upsycle_placement_category_week");
    expect(placementLookupKey("HOME", "CYCLE", {})).toBe("upsycle_placement_home_4week");
    expect(placementLookupKey("SUBCATEGORY", "CYCLE", {})).toBe("upsycle_placement_subcategory_4week");
    expect(placementLookupKey("CATEGORY", "CYCLE", {})).toBe("upsycle_placement_category_4week");
    const overridden = {
      STRIPE_PLACEMENT_HOME_4WEEK_LOOKUP_KEY: "custom_home_4week",
      STRIPE_PLACEMENT_SUBCATEGORY_4WEEK_LOOKUP_KEY: "custom_sub_4week",
      STRIPE_PLACEMENT_CATEGORY_4WEEK_LOOKUP_KEY: "custom_category_4week",
    };
    expect(placementLookupKey("HOME", "CYCLE", overridden)).toBe("custom_home_4week");
    expect(placementLookupKey("SUBCATEGORY", "CYCLE", overridden)).toBe("custom_sub_4week");
    expect(placementLookupKey("CATEGORY", "CYCLE", overridden)).toBe("custom_category_4week");
    expect(placementLookupKey("HOME", "WEEK", overridden)).toBe("upsycle_placement_home_week");
  });

  it("opens a four-week spot only on the first week of the cycle", () => {
    const now = new Date("2026-12-10T15:00:00.000Z");
    const cycle = upcomingAddonCycle(now, CLOCK);
    const open = fourWeekWindow(cycle.cycleStart, CLOCK);
    expect(open.open).toBe(true);
    expect(open.weekStarts).toHaveLength(4);
    expect(open.weekStarts[0]).toBe(cycle.cycleStart.toISOString().slice(0, 10));
    const mid = fourWeekWindow(addUtcDays(cycle.cycleStart, 7), CLOCK);
    expect(mid.open).toBe(false);
    expect(mid.reason).toContain("first week");
  });

  it("blocks a four-week spot when any week is full or the seller already holds one", () => {
    const holds = [
      { sellerId: "a", weekStarts: ["2027-01-03", "2027-01-10", "2027-01-17", "2027-01-24"] },
      { sellerId: "b", weekStarts: ["2027-01-10"] },
    ];
    expect(
      reserveDecision({ capacity: 2, holds, sellerId: "c", weekStarts: ["2027-01-03", "2027-01-10", "2027-01-17", "2027-01-24"] }),
    ).toBe("full");
    expect(reserveDecision({ capacity: 20, holds, sellerId: "a", weekStarts: ["2027-01-17"] })).toBe("already");
    expect(reserveDecision({ capacity: 20, holds, sellerId: "c", weekStarts: ["2027-01-03"] })).toBe("ok");
    expect(remainingOnWeeks(20, holds, ["2027-01-03", "2027-01-10"])).toBe(18);
    expect(slotPriceCents("CYCLE", true, 3499)).toBe(3499);
    expect(slotPriceCents("CYCLE", false, 3499)).toBe(0);
    expect(slotPriceCents("WEEK", true, 999)).toBe(999);
  });
});

describe("included highlight week", () => {
  it("matches the plan and does not add a second homepage week for Top Artist", () => {
    expect(includedHighlightForTier("TIER_1")).toMatchObject({ pageType: "HOME", needsCategory: false });
    expect(includedHighlightForTier("TIER_2")).toMatchObject({ pageType: "SUBCATEGORY", needsCategory: true });
    expect(includedHighlightForTier("TIER_3")).toMatchObject({ pageType: "CATEGORY", needsCategory: true });

    const artists = ["c", "a", "b", "d"].map((id) => ({ id }));
    const plan = planIncludedHomeWeeks(artists, 4, [{ sellerId: "a", weekIndex: 2 }]);
    const homes = plan.weeks.flatMap((week, index) => week.filter((artist) => artist.id === "a").map(() => index));
    expect(homes).toEqual([2]);
    expect(plan.unscheduled).toEqual([]);
    expect(plan.weeks.flat()).toHaveLength(4);
    expect(homeClaimFits(artists, 4, [{ sellerId: "a", weekIndex: 2 }], "a", 0)).toBe(true);
  });

  it("stops scheduling once a week is at capacity", () => {
    const artists = ["a", "b", "c", "d", "e"].map((id) => ({ id }));
    const plan = planIncludedHomeWeeks(artists, 1, [], 4);
    expect(plan.weeks[0]).toHaveLength(4);
    expect(plan.unscheduled.map((artist) => artist.id)).toEqual(["e"]);
    expect(homeClaimFits(artists, 1, plan.weeks[0].map((artist) => ({ sellerId: artist.id, weekIndex: 0 })), "e", 0, 4)).toBe(false);
  });

  it("refuses a claim outside this month and a second week after the first has started", () => {
    const december = monthWeeks("2026-12").find((week) => week.weekIndex === 1);
    expect(december?.sunday?.toISOString()).toBe("2026-12-13T00:00:00.000Z");
    const base = {
      status: "ACTIVE",
      monthKey: "2026-12",
      currentMonthKey: "2026-12",
      week: december,
      now: new Date("2026-12-10T00:00:00.000Z"),
      alreadyClaimed: false,
      existingWeekHasStarted: false,
      needsCategory: false,
      hasCategory: true,
      fitsCapacity: true,
    };
    expect(includedClaimDecision(base)).toBe("ok");
    expect(includedClaimDecision({ ...base, monthKey: "2026-11" })).toBe("wrong_month");
    expect(includedClaimDecision({ ...base, status: "CANCELED" })).toBe("inactive");
    expect(includedClaimDecision({ ...base, alreadyClaimed: true, existingWeekHasStarted: true })).toBe("already");
    expect(includedClaimDecision({ ...base, alreadyClaimed: true, existingWeekHasStarted: false })).toBe("ok");
    expect(includedClaimDecision({ ...base, fitsCapacity: false })).toBe("full");
    expect(includedClaimDecision({ ...base, now: new Date("2026-12-20T00:00:00.000Z") })).toBe("past");
  });

  it("says the included week and the paid extras in the plans and the FAQ", () => {
    expect(SELLER_PLANS.map((plan) => plan.comparison.placement)).toEqual([
      "1 homepage week every month",
      "1 subcategory week every month",
      "1 category week every month",
    ]);
    for (const plan of SELLER_PLANS) {
      expect(plan.highlights.some((line) => line.includes("included"))).toBe(true);
      expect(plan.highlights.some((line) => line.includes("extra"))).toBe(true);
    }
    const faq = sellerFaqItems().find((item) => item.question === "What highlight week is included?");
    expect(faq?.answer).toContain("does not roll over");
    expect(faq?.answer).toContain("$9.99");
    expect(faq?.answer).toContain("$34.99");
    expect(faq?.answer).toContain("$27.99");
    expect(faq?.answer).toContain("$20.99");
  });
});
