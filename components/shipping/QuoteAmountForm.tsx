"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { dollarsToCents } from "@/lib/format";

export default function QuoteAmountForm({ quoteId, currentCents }: { quoteId: string; currentCents: number | null }) {
  const router = useRouter();
  const [amount, setAmount] = useState(currentCents != null ? (currentCents / 100).toFixed(2) : "");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/shipping/quotes/${quoteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quotedAmountCents: dollarsToCents(amount), sellerNote: note }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not save the quote.");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-3 flex flex-wrap items-end gap-2" id={`quote-${quoteId}`}>
      <label className="text-[0.72rem] uppercase tracking-[0.12em] text-[#000000]">
        Delivery amount (USD)
        <input
          className="mt-1 block w-32 border border-[#C78A6E] bg-[#FFFFFF] px-3 py-2 text-sm normal-case tracking-normal text-[#000000]"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          inputMode="decimal"
          required
        />
      </label>
      <label className="text-[0.72rem] uppercase tracking-[0.12em] text-[#000000]">
        Note
        <input
          className="mt-1 block w-56 border border-[#C78A6E] bg-[#FFFFFF] px-3 py-2 text-sm normal-case tracking-normal text-[#000000]"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      <button type="submit" disabled={saving} className="bg-[#000000] px-4 py-2 text-[0.68rem] font-semibold tracking-[0.14em] text-[#FFFFFF] uppercase">
        {saving ? "Saving…" : "Save quote"}
      </button>
      {error ? <p className="w-full text-sm text-[#000000]">{error}</p> : null}
    </form>
  );
}
