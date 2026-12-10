import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import AnnualCostComparison from "@/components/plans/AnnualCostComparison";
import {
  ARTIST_COST_COMPARISON,
  citedNoteNumbers,
  comparisonLinks,
  visibleComparisonText,
  type CostComparisonContent,
} from "@/lib/cost-comparison";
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
  const html = renderToStaticMarkup(createElement(AnnualCostComparison));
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
    expect(ARTIST_COST_COMPARISON.audience).toBe("artist");
  });

  it("shows the comparison only on the independent-artist plans page and application", () => {
    const allowed = new Set([
      "app/sell/page.tsx",
      "components/seller/SellerSignupForm.tsx",
      "components/plans/AnnualCostComparison.tsx",
      "lib/cost-comparison.ts",
    ]);
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        if (entry === "node_modules" || entry === ".next") continue;
        const full = path.join(dir, entry);
        if (statSync(full).isDirectory()) {
          walk(full);
          continue;
        }
        if (!/\.(tsx|ts)$/.test(entry) || full.endsWith("tests/cost-comparison.test.ts")) continue;
        const source = readFileSync(full, "utf8");
        if (!source.includes("AnnualCostComparison") && !source.includes("What artists already spend each year")) continue;
        const relative = path.relative(process.cwd(), full);
        if (!allowed.has(relative)) offenders.push(relative);
      }
    };
    walk(process.cwd());
    expect(offenders).toEqual([]);

    const join = readFileSync("app/join/page.tsx", "utf8");
    expect(join).toContain('plans: "/sell"');
    expect(join).toContain('plans: "/galleries"');
    expect(join).toContain('plans: "/trade"');
    expect(join).toContain("plans: null");
    expect(join).not.toContain("AnnualCostComparison");
    expect(readFileSync("app/galleries/page.tsx", "utf8")).not.toContain("AnnualCostComparison");
    expect(readFileSync("components/galleries/GalleryApplyForm.tsx", "utf8")).not.toContain("AnnualCostComparison");
    expect(readFileSync("app/trade/page.tsx", "utf8")).not.toContain("AnnualCostComparison");
    expect(readFileSync("components/auth/SignupForm.tsx", "utf8")).not.toContain("AnnualCostComparison");
    expect(readFileSync("components/galleries/GalleryPlanPicker.tsx", "utf8")).toContain("galleryPlanCard");
    expect(readFileSync("components/sell/PlanPricing.tsx", "utf8")).toContain("artistPlanCard");
  });
});
