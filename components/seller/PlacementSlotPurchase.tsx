"use client";

import { useState } from "react";
import type { PlacementPageType } from "@prisma/client";
import { formatPriceCents } from "@/lib/format";

interface PlacementSlotPurchaseProps {
  periodId: string;
  pageType: PlacementPageType;
  categoryId: string | null;
  label: string;
  weeklyPriceCents: number;
  cyclePriceCents: number;
  savingsCents: number;
  weeklyRemaining: number;
  cycleRemaining: number;
  cycleOpen: boolean;
  cycleReason: string | null;
  alreadyFeatured: boolean;
}

/**
 * Weekly and four-week choices for one page. The included plan week is a
 * separate panel. Both buttons post to the same checkout route.
 */
export default function PlacementSlotPurchase({
  periodId,
  pageType,
  categoryId,
  label,
  weeklyPriceCents,
  cyclePriceCents,
  savingsCents,
  weeklyRemaining,
  cycleRemaining,
  cycleOpen,
  cycleReason,
  alreadyFeatured,
}: PlacementSlotPurchaseProps) {
  const [pending, setPending] = useState<"WEEK" | "CYCLE" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const weeklySoldOut = weeklyRemaining <= 0;
  const cycleSoldOut = cycleRemaining <= 0;

  async function handleBuy(term: "WEEK" | "CYCLE") {
    setPending(term);
    setError(null);
    try {
      const res = await fetch("/api/sellers/marketing/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ periodId, pageType, categoryId, term }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Could not start checkout. Please try again.");
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Could not reach the server. Please check your connection and try again.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="bg-[#000000] px-4 py-4">
      <div className="text-[0.95rem] text-[#FFEBE4]">{label}</div>
      <p className="mt-1 text-[0.75rem] text-[#ECB7A9]">
        Paid extra, on top of the highlight week included with your plan.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="bg-[#FFFFFF] p-4 text-[#000000]">
          <div className="text-[0.62rem] font-semibold tracking-[0.16em] text-[#C78A6E] uppercase">One week</div>
          <div className="mt-1 font-serif text-[1.8rem] leading-none">{formatPriceCents(weeklyPriceCents)}</div>
          <p className="mt-2 text-[0.78rem] leading-relaxed">
            {alreadyFeatured
              ? "You're already featured here this week."
              : weeklySoldOut
                ? "All one-week spots are taken."
                : `${weeklyRemaining} of 20 spots left this week.`}
          </p>
          <button
            type="button"
            onClick={() => handleBuy("WEEK")}
            disabled={pending !== null || weeklySoldOut || alreadyFeatured}
            className="mt-3 bg-[#C78A6E] px-4 py-2 text-[0.68rem] font-semibold tracking-[0.14em] text-[#000000] uppercase disabled:cursor-not-allowed disabled:bg-[#D9A188]"
          >
            {pending === "WEEK" ? "Redirecting…" : "Buy one week"}
          </button>
        </div>
        <div className="bg-[#FFEBE4] p-4 text-[#000000]">
          <div className="text-[0.62rem] font-semibold tracking-[0.16em] text-[#C78A6E] uppercase">Four-week slot</div>
          <div className="mt-1 font-serif text-[1.8rem] leading-none">{formatPriceCents(cyclePriceCents)}</div>
          <p className="mt-2 text-[0.78rem] leading-relaxed">
            All 4 weeks of this cycle. Save {formatPriceCents(savingsCents)} compared with four separate weeks.
          </p>
          <p className="mt-1 text-[0.75rem] text-[#000000]">
            {!cycleOpen
              ? cycleReason
              : cycleSoldOut
                ? "One of those weeks is full."
                : `${cycleRemaining} of 20 spots left across the cycle.`}
          </p>
          <button
            type="button"
            onClick={() => handleBuy("CYCLE")}
            disabled={pending !== null || !cycleOpen || cycleSoldOut || alreadyFeatured}
            className="mt-3 bg-[#000000] px-4 py-2 text-[0.68rem] font-semibold tracking-[0.14em] text-[#FFEBE4] uppercase disabled:cursor-not-allowed disabled:bg-[#D9A188] disabled:text-[#000000]"
          >
            {pending === "CYCLE" ? "Redirecting…" : "Buy 4 weeks"}
          </button>
        </div>
      </div>
      {error && <div className="mt-3 bg-[#FFEBE4] px-3 py-2 text-[0.75rem] text-[#000000]">{error}</div>}
    </div>
  );
}
