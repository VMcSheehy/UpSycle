// Seller-facing view of the weekly Home/Category/Sub-Category featured
// placement system (Prompts/product_layout.md): shows this seller's free
// lottery results for the current PENDING/ACTIVE periods, and — while a
// PENDING period's purchase window is open — lets them buy one of the 20
// paid "Highlighted" slots per page/category. See lib/placement.ts for the
// shared constants/helpers this reads.
import Link from "next/link";
import type { Metadata } from "next";
import type { PlacementPageType } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requireSellerPageAuth, sellerAuthFailureMessage } from "@/lib/seller-auth";
import { PAID_SLOT_COUNT, getPendingPlacementPeriod, placementCycleSavingsCents, placementSlotPriceCents } from "@/lib/placement";
import { addonCycleConfig } from "@/lib/addon-cycle";
import { loadCapacityHolds } from "@/lib/placement-booking";
import { fourWeekWindow, placementTermLabel, remainingOnWeeks, weekKey } from "@/lib/placement-terms";
import {
  INCLUDED_WEEK_STATUSES,
  includedHighlightForTier,
  includedWeekCopy,
  monthWeeks,
  planIncludedHomeWeeks,
  placementWeekHasEnded,
  homeClaimFits,
} from "@/lib/included-highlight";
import { monthKeyFromDate, weeksInMonth } from "@/lib/top-artist-rotation";
import { publicSellerWhere } from "@/lib/public-catalog";
import { formatDate, formatPriceCents } from "@/lib/format";
import type { SellerTierId } from "@/lib/tiers";
import PlacementSlotPurchase from "@/components/seller/PlacementSlotPurchase";
import IncludedHighlightClaim from "@/components/seller/IncludedHighlightClaim";

export const metadata: Metadata = {
  title: "Marketing — UpSycle Market",
};

// Always fetched live from the DB — no build-time prerender.
export const dynamic = "force-dynamic";

type CategoryWithParent = {
  id: string;
  name: string;
  parentId: string | null;
  parent: { id: string; name: string } | null;
};

/** Human-readable "where" for a lottery win / slot purchase row. */
function placeName(pageType: PlacementPageType, category: CategoryWithParent | null): string {
  if (pageType === "HOME") return "the Home Page";
  if (pageType === "CATEGORY") return category ? `${category.name} → Category Page` : "a Category Page";
  // SUBCATEGORY
  return category ? `${category.parent?.name ?? "Category"} → ${category.name}` : "a Sub-Category Page";
}

export default async function SellerMarketingPage() {
  const auth = await requireSellerPageAuth("/sell/marketing");

  if (!auth.ok) {
    return (
      <div className="border border-[var(--border)] bg-[var(--charcoal)] p-10 text-center md:p-14">
        <div className="eyebrow justify-center before:hidden">Marketing</div>
        <h1 className="sec-title">
          Not quite <em>ready yet</em>
        </h1>
        <p className="mx-auto mb-8 max-w-xl text-[0.95rem] font-light leading-loose text-[var(--muted2)]">
          {sellerAuthFailureMessage(auth.failure)}
        </p>
        <div className="flex flex-wrap justify-center gap-4">
          {auth.failure.kind === "no-seller-profile" && (
            <Link href="/sell/signup" className="btn-primary">
              Apply to Sell
            </Link>
          )}
          <Link href="/" className="btn-secondary">
            Back to UpSycle Market
          </Link>
        </div>
      </div>
    );
  }

  const sellerProfileId = auth.seller.sellerProfileId;

  const [periods, pendingPeriod] = await Promise.all([
    prisma.placementPeriod.findMany({
      where: { status: { in: ["PENDING", "ACTIVE"] } },
      orderBy: { startsAt: "desc" },
    }),
    getPendingPlacementPeriod(),
  ]);
  const periodIds = periods.map((p) => p.id);
  const periodById = new Map(periods.map((p) => [p.id, p]));

  const [winners, purchases] = await Promise.all([
    periodIds.length
      ? prisma.lotteryWinner.findMany({
          where: { sellerProfileId, periodId: { in: periodIds } },
          include: { category: { include: { parent: true } } },
          orderBy: { createdAt: "asc" },
        })
      : Promise.resolve([]),
    periodIds.length
      ? prisma.featuredSlotPurchase.findMany({
          where: { sellerProfileId, periodId: { in: periodIds } },
          include: { category: { include: { parent: true } } },
          orderBy: { purchasedAt: "asc" },
        })
      : Promise.resolve([]),
  ]);

  // Already-featured combos for the pending period, so the purchase panel
  // doesn't offer a "Buy" button the API would just reject anyway.
  const alreadyFeaturedKeys = new Set<string>();
  if (pendingPeriod) {
    for (const w of winners) {
      if (w.periodId === pendingPeriod.id) alreadyFeaturedKeys.add(`${w.pageType}:${w.categoryId ?? ""}`);
    }
    for (const p of purchases) {
      if (p.periodId === pendingPeriod.id) alreadyFeaturedKeys.add(`${p.pageType}:${p.categoryId ?? ""}`);
    }
  }

  // Build the category picker: only categories/sub-categories this seller
  // actually has >=1 Product in (directly for SUBCATEGORY; via a child leaf
  // category for CATEGORY, since products are always filed under a leaf —
  // see app/(seller)/sell/products/new/page.tsx).
  let homeWeeklyRemaining = 0;
  let homeCycleRemaining = 0;
  let categoryRows: Array<{
    id: string;
    pageType: "CATEGORY" | "SUBCATEGORY";
    label: string;
    weeklyRemaining: number;
    cycleRemaining: number;
    alreadyFeatured: boolean;
  }> = [];

  if (pendingPeriod) {
    const sellerProducts = await prisma.product.findMany({
      where: { sellerProfileId },
      select: { categoryId: true, category: { select: { parentId: true } } },
    });
    const leafCategoryIds = new Set(sellerProducts.map((p) => p.categoryId));
    const topLevelCategoryIds = new Set(
      sellerProducts.flatMap((product) => (product.category.parentId ? [product.category.parentId] : [product.categoryId])),
    );

    const allCategories = await prisma.category.findMany({ include: { parent: true } });
    const eligibleTopLevel = allCategories.filter((c) => !c.parentId && topLevelCategoryIds.has(c.id));
    const eligibleLeaf = allCategories.filter((c) => c.parentId && leafCategoryIds.has(c.id));

    const cycleWindow = fourWeekWindow(pendingPeriod.startsAt, addonCycleConfig());
    const openWeeks = cycleWindow.open ? cycleWindow.weekStarts : [weekKey(pendingPeriod.startsAt)];
    const targets: Array<{ pageType: "HOME" | "CATEGORY" | "SUBCATEGORY"; categoryId: string | null }> = [
      { pageType: "HOME", categoryId: null },
      ...eligibleTopLevel.map((category) => ({ pageType: "CATEGORY" as const, categoryId: category.id })),
      ...eligibleLeaf.map((category) => ({ pageType: "SUBCATEGORY" as const, categoryId: category.id })),
    ];
    const holdLists = await Promise.all(
      targets.map((target) => loadCapacityHolds(target.pageType, target.categoryId, openWeeks)),
    );
    const weeklyKey = weekKey(pendingPeriod.startsAt);
    homeWeeklyRemaining = remainingOnWeeks(PAID_SLOT_COUNT, holdLists[0] ?? [], [weeklyKey]);
    homeCycleRemaining = cycleWindow.open ? remainingOnWeeks(PAID_SLOT_COUNT, holdLists[0] ?? [], cycleWindow.weekStarts) : 0;

    categoryRows = [
      ...eligibleTopLevel.map((c, i) => ({
        id: c.id,
        pageType: "CATEGORY" as const,
        label: `${c.name} (Category Page)`,
        weeklyRemaining: remainingOnWeeks(PAID_SLOT_COUNT, holdLists[i + 1] ?? [], [weeklyKey]),
        cycleRemaining: cycleWindow.open
          ? remainingOnWeeks(PAID_SLOT_COUNT, holdLists[i + 1] ?? [], cycleWindow.weekStarts)
          : 0,
        alreadyFeatured: alreadyFeaturedKeys.has(`CATEGORY:${c.id}`),
      })),
      ...eligibleLeaf.map((c, i) => ({
        id: c.id,
        pageType: "SUBCATEGORY" as const,
        label: `${c.parent?.name ?? "Category"} → ${c.name}`,
        weeklyRemaining: remainingOnWeeks(PAID_SLOT_COUNT, holdLists[eligibleTopLevel.length + i + 1] ?? [], [weeklyKey]),
        cycleRemaining: cycleWindow.open
          ? remainingOnWeeks(PAID_SLOT_COUNT, holdLists[eligibleTopLevel.length + i + 1] ?? [], cycleWindow.weekStarts)
          : 0,
        alreadyFeatured: alreadyFeaturedKeys.has(`SUBCATEGORY:${c.id}`),
      })),
    ];
  }

  const now = new Date();
  const monthKey = monthKeyFromDate(now);
  const tier = auth.seller.tier as SellerTierId;
  const highlight = includedHighlightForTier(tier);
  const cycleWindow = pendingPeriod ? fourWeekWindow(pendingPeriod.startsAt, addonCycleConfig()) : null;
  const [subscription, includedClaim, homeArtists, homeClaims] = await Promise.all([
    prisma.sellerSubscription.findUnique({
      where: { sellerProfileId },
      select: { status: true },
    }),
    prisma.placementBooking.findFirst({
      where: { sellerProfileId, term: "INCLUDED", monthKey },
    }),
    prisma.sellerProfile.findMany({
      where: { tier: "TIER_1", ...publicSellerWhere(now) },
      select: { id: true },
    }),
    prisma.placementBooking.findMany({
      where: { term: "INCLUDED", pageType: "HOME", monthKey },
      select: { sellerProfileId: true, weekIndex: true },
    }),
  ]);
  const planActive = Boolean(
    subscription && (INCLUDED_WEEK_STATUSES as readonly string[]).includes(subscription.status),
  );
  const claimRows = homeClaims.flatMap((claim) =>
    claim.weekIndex === null ? [] : [{ sellerId: claim.sellerProfileId, weekIndex: claim.weekIndex }],
  );
  const { weekCount } = weeksInMonth(now);
  const homePlan = planIncludedHomeWeeks(homeArtists, weekCount, claimRows);
  const automaticIndex = homePlan.weeks.findIndex((week) => week.some((artist) => artist.id === sellerProfileId));
  const weekChoices = monthWeeks(monthKey).map((week) => {
    const ended = week.sunday ? placementWeekHasEnded(week.sunday, now) : true;
    const open =
      planActive &&
      !ended &&
      Boolean(week.sunday) &&
      (highlight.pageType === "HOME"
        ? homeClaimFits(homeArtists, weekCount, claimRows, sellerProfileId, week.weekIndex)
        : true);
    const when = week.sunday ? formatDate(week.sunday) : "no placement week";
    return {
      weekIndex: week.weekIndex,
      label: `Week ${week.weekIndex + 1} · ${when}`,
      available: open,
    };
  });
  const claimedWeek = includedClaim
    ? weekChoices.find((week) => week.weekIndex === includedClaim.weekIndex)
    : undefined;
  const claimedLabel = claimedWeek
    ? `Reserved for ${claimedWeek.label}. It does not roll into next month.`
    : highlight.pageType === "HOME" && automaticIndex >= 0
      ? `This month you are on Week ${automaticIndex + 1}. Choose another open week if you want to move it.`
      : null;
  const claimCategories =
    highlight.pageType === "HOME"
      ? []
      : categoryRows
          .filter((row) => row.pageType === highlight.pageType)
          .map((row) => ({ id: row.id, label: row.label }));

  return (
    <div>
      <div className="mb-10">
        <div className="eyebrow before:hidden">My Shop</div>
        <h1 className="sec-title">
          Marketing &amp; <em>Featured Placement</em>
        </h1>
        <p className="mt-3 max-w-2xl text-[0.85rem] font-light text-[var(--muted2)]">
          Every plan includes one highlight week a month. It does not roll over. You can also buy a
          one-week spot or all 4 weeks of a cycle. Those paid spots are extra.
        </p>
      </div>

      <div className="border border-[var(--border)] bg-[var(--charcoal)] p-6 md:p-8">
        <h2 className="mb-4 font-serif text-[1.15rem] text-[var(--cream)]">Your Lottery Results</h2>
        {winners.length === 0 && purchases.length === 0 ? (
          <p className="text-[0.85rem] font-light text-[var(--muted2)]">
            No featured placements yet this week — check back after Saturday&rsquo;s drawing.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {winners.map((w) => {
              const period = periodById.get(w.periodId);
              return (
                <li
                  key={w.id}
                  className="border border-[var(--border)] bg-[var(--panel2)] px-4 py-3 text-[0.85rem] text-[var(--cream)]"
                >
                  You&rsquo;re a <strong className="grad-text">Featured Artist</strong> on{" "}
                  {placeName(w.pageType, w.category)} this week
                  {period?.status === "ACTIVE" ? " — live now!" : " (goes live Sunday)!"}
                </li>
              );
            })}
            {purchases.map((p) => {
              const period = periodById.get(p.periodId);
              return (
                <li
                  key={p.id}
                  className="border border-[var(--border)] bg-[var(--panel2)] px-4 py-3 text-[0.85rem] text-[var(--cream)]"
                >
                  You bought <strong className="grad-text">Highlighted slot #{p.slotNumber}</strong> on{" "}
                  {placeName(p.pageType, p.category)} ({placementTermLabel(p.term)}
                  {p.priceCents > 0 ? `, ${formatPriceCents(p.priceCents)}` : ""})
                  {period?.status === "ACTIVE" ? " — live now!" : " (goes live Sunday)!"}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {planActive ? (
        <div className="mt-8 border border-[#C78A6E]">
          <IncludedHighlightClaim
            summary={includedWeekCopy(tier)}
            claimedLabel={claimedLabel}
            weeks={weekChoices}
            categories={claimCategories}
            needsCategory={highlight.needsCategory}
          />
        </div>
      ) : (
        <div className="mt-8 border border-[#C78A6E] bg-[#000000] p-6 text-[0.85rem] text-[#ECB7A9]">
          {includedWeekCopy(tier)} It is available while your plan is active.
        </div>
      )}

      <div className="mt-8 border border-[#C78A6E] bg-[#000000] p-6 md:p-8">
        <h2 className="mb-2 font-serif text-[1.15rem] text-[#FFEBE4]">Buy a highlighted spot</h2>
        {!pendingPeriod || !cycleWindow ? (
          <p className="text-[0.85rem] font-light text-[#ECB7A9]">
            No purchase window open right now. Check back after Saturday&rsquo;s drawing.
          </p>
        ) : (
          <>
            <p className="mb-5 text-[0.8rem] font-light text-[#ECB7A9]">
              Purchase window open for the week of {formatDate(pendingPeriod.startsAt)}. Choose one week, or all 4
              weeks of the cycle when that cycle is just opening. Up to {PAID_SLOT_COUNT} spots per page. These are
              extra. They do not replace the included week.
            </p>
            <div className="flex flex-col gap-3">
              <PlacementSlotPurchase
                periodId={pendingPeriod.id}
                pageType="HOME"
                categoryId={null}
                label="Home Page"
                weeklyPriceCents={placementSlotPriceCents("HOME")}
                cyclePriceCents={placementSlotPriceCents("HOME", "CYCLE")}
                savingsCents={placementCycleSavingsCents("HOME")}
                weeklyRemaining={homeWeeklyRemaining}
                cycleRemaining={homeCycleRemaining}
                cycleOpen={cycleWindow.open}
                cycleReason={cycleWindow.reason}
                alreadyFeatured={alreadyFeaturedKeys.has("HOME:")}
              />
              {categoryRows.map((row) => (
                <PlacementSlotPurchase
                  key={`${row.pageType}:${row.id}`}
                  periodId={pendingPeriod.id}
                  pageType={row.pageType}
                  categoryId={row.id}
                  label={row.label}
                  weeklyPriceCents={placementSlotPriceCents(row.pageType)}
                  cyclePriceCents={placementSlotPriceCents(row.pageType, "CYCLE")}
                  savingsCents={placementCycleSavingsCents(row.pageType)}
                  weeklyRemaining={row.weeklyRemaining}
                  cycleRemaining={row.cycleRemaining}
                  cycleOpen={cycleWindow.open}
                  cycleReason={cycleWindow.reason}
                  alreadyFeatured={row.alreadyFeatured}
                />
              ))}
            </div>
            {categoryRows.length === 0 && (
              <p className="mt-4 text-[0.78rem] font-light text-[#D9A188]">
                Add a work to a category before you can buy a highlighted spot for it.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
