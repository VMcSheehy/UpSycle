import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import AnnualCostComparison from "@/components/plans/AnnualCostComparison";
import {
  ARTIST_COST_COMPARISON,
  GALLERY_COST_COMPARISON,
  citedNoteNumbers,
  comparisonLinks,
  visibleComparisonText,
  type CostComparisonContent,
} from "@/lib/cost-comparison";
import { galleryPriceCents } from "@/lib/gallery-plans";
import { formatTierPrice, planAnnualPriceCents } from "@/lib/tiers";

const BANNED = /\b(crafts?|handmade|upcycled)\b/i;

function expectCopy(content: CostComparisonContent) {
  const text = visibleComparisonText(content);
  expect(text).not.toMatch(BANNED);
  const links = comparisonLinks(content);
  expect(links.length).toBeGreaterThan(0);
  for (const item of links) {
    expect(item.label).not.toMatch(/^https?:/i);
    expect(item.href).toMatch(/^https?:\/\//);
    expect(item.label).not.toMatch(BANNED);
  }
  expect(citedNoteNumbers(content)).toEqual(content.notes.map((note) => note.n));
  const html = renderToStaticMarkup(createElement(AnnualCostComparison, { audience: content.audience }));
  expect(html).toContain(content.headline.replace(/'/g, "&#x27;"));
  expect(html).not.toMatch(/>https?:\/\//);
  expect(html.replace(/href="[^"]*"/g, "")).not.toMatch(BANNED);
}

describe("annual cost comparison", () => {
  it("keeps the approved artist comparison, with readable source names", () => {
    expectCopy(ARTIST_COST_COMPARISON);
    const text = visibleComparisonText(ARTIST_COST_COMPARISON);
    expect(text).toContain("What artists already spend each year");
    expect(text).toContain("Do artists have to pay to be in a local gallery?");
    expect(text).toContain("Keep the fairs and galleries that earn their place.");
    expect(text).toContain(formatTierPrice(planAnnualPriceCents("TIER_3")));
    expect(text).toContain(formatTierPrice(planAnnualPriceCents("TIER_2")));
    expect(text).toContain(formatTierPrice(planAnnualPriceCents("TIER_1")));
    expect(text).toContain("$4,700 to $24,800");
    expect(text).toContain("How the annual art fair totals are built.");
    const labels = comparisonLinks(ARTIST_COST_COMPARISON).map((item) => item.label);
    expect(labels).toContain("Smithsonian juried show");
    expect(labels).toContain("VendorsMap booth cost guide");
    expect(citedNoteNumbers(ARTIST_COST_COMPARISON)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("keeps the approved gallery comparison and the fair figures", () => {
    expectCopy(GALLERY_COST_COMPARISON);
    const text = visibleComparisonText(GALLERY_COST_COMPARISON);
    expect(text).toContain("One weekend at a fair can cost more than a year with us.");
    expect(text).toContain("$2,675");
    expect(text).toContain("0% seller commission");
    expect(text).toContain("$790");
    expect(text).toContain("$1,490");
    expect(text).toContain("$2,990");
    expect(text).toContain("$80 per artist past 30");
    expect(galleryPriceCents("STUDIO", "year", 4)).toBe(79000);
    expect(galleryPriceCents("COLLECTIVE", "year", 10)).toBe(149000);
    expect(galleryPriceCents("SHOWCASE", "year", 20)).toBe(299000);
    expect(galleryPriceCents("ENTERPRISE", "year", 31) - galleryPriceCents("ENTERPRISE", "year", 30)).toBe(8000);
    expect(citedNoteNumbers(GALLERY_COST_COMPARISON)).toEqual([7, 8, 9, 10, 11]);
    expect(comparisonLinks(GALLERY_COST_COMPARISON).map((item) => item.label)).toContain("One of a Kind Show, Chicago");
  });
});
