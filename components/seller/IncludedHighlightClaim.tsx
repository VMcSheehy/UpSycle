"use client";

import { useState } from "react";

interface WeekChoice {
  weekIndex: number;
  label: string;
  available: boolean;
}

interface CategoryChoice {
  id: string;
  label: string;
}

interface IncludedHighlightClaimProps {
  summary: string;
  claimedLabel: string | null;
  weeks: WeekChoice[];
  categories: CategoryChoice[];
  needsCategory: boolean;
}

/** Claim or move the one included highlight week for this month. */
export default function IncludedHighlightClaim({
  summary,
  claimedLabel,
  weeks,
  categories,
  needsCategory,
}: IncludedHighlightClaimProps) {
  const [weekIndex, setWeekIndex] = useState<number | null>(weeks.find((week) => week.available)?.weekIndex ?? null);
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(claimedLabel);

  async function handleReserve() {
    if (weekIndex === null) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/sellers/marketing/included", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weekIndex, categoryId: needsCategory ? categoryId : null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "That week could not be reserved.");
        return;
      }
      const chosen = weeks.find((week) => week.weekIndex === weekIndex);
      setSaved(chosen ? `Reserved for ${chosen.label}. It does not roll into next month.` : "Reserved for this month.");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="bg-[#000000] p-6 md:p-8">
      <h2 className="mb-2 font-serif text-[1.15rem] text-[#FFEBE4]">Included this month</h2>
      <p className="max-w-2xl text-[0.85rem] leading-relaxed text-[#ECB7A9]">{summary}</p>
      {saved && <p className="mt-3 text-[0.85rem] text-[#FFEBE4]">{saved}</p>}
      {needsCategory && categories.length === 0 ? (
        <p className="mt-4 text-[0.8rem] text-[#D9A188]">Add a work in a category before you can reserve the included week.</p>
      ) : (
        <div className="mt-4 grid gap-3 bg-[#FFEBE4] p-4 text-[#000000] md:grid-cols-[1fr_auto]">
          <div className="flex flex-col gap-3">
            {needsCategory && (
              <label className="text-[0.72rem] tracking-[0.12em] text-[#C78A6E] uppercase">
                Page
                <select
                  value={categoryId}
                  onChange={(event) => setCategoryId(event.target.value)}
                  className="mt-1 block w-full bg-[#FFFFFF] p-2 text-[#000000]"
                >
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="text-[0.72rem] tracking-[0.12em] text-[#C78A6E] uppercase">
              Week
              <select
                value={weekIndex ?? ""}
                onChange={(event) => setWeekIndex(Number(event.target.value))}
                className="mt-1 block w-full bg-[#FFFFFF] p-2 text-[#000000]"
              >
                {weeks.map((week) => (
                  <option key={week.weekIndex} value={week.weekIndex} disabled={!week.available}>
                    {week.label}
                    {week.available ? "" : " · unavailable"}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button
            type="button"
            onClick={handleReserve}
            disabled={pending || weekIndex === null}
            className="self-end bg-[#C78A6E] px-4 py-3 text-[0.68rem] font-semibold tracking-[0.14em] text-[#000000] uppercase disabled:bg-[#D9A188]"
          >
            {pending ? "Reserving…" : saved ? "Move this week" : "Reserve this week"}
          </button>
        </div>
      )}
      {error && <div className="mt-3 bg-[#FFEBE4] px-3 py-2 text-[0.75rem] text-[#000000]">{error}</div>}
    </div>
  );
}
