"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { TRADE_DISCLOSURE_ACK, TRADE_DISCLOSURE_PATH } from "@/lib/trade-disclosure";
import {
  TRADE_COMMISSION_PERCENT,
  TRADE_DISCOUNT_DEFAULT_PERCENT,
  TRADE_DISCOUNT_MAX_PERCENT,
  TRADE_DISCOUNT_MIN_PERCENT,
} from "@/lib/trade-program";

export default function TradeDisclosurePanel({ acknowledged }: { acknowledged: boolean }) {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/sellers/trade-disclosure", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Could not save your acknowledgment.");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not save your acknowledgment.");
    } finally {
      setPending(false);
    }
  }

  return (
    <aside className="mb-8 border border-[#C78A6E] bg-[#000000] p-5 text-[#FFEBE4]">
      <h2 className="font-serif text-2xl text-[#FFFFFF]">Selling to the trade</h2>
      <p className="mt-3 text-[0.9rem] font-light leading-relaxed text-[#ECB7A9]">
        Approved interior designers and trade members buy at your trade price: the list price minus the
        discount you set on each piece ({TRADE_DISCOUNT_MIN_PERCENT}–{TRADE_DISCOUNT_MAX_PERCENT}%, default{" "}
        {TRADE_DISCOUNT_DEFAULT_PERCENT}%). UpSycle keeps {TRADE_COMMISSION_PERCENT}% of the trade price on
        trade orders only, taken from your payout. Regular sales have 0% commission. You can turn trade
        pricing off for a piece. The buyer pays shipping.
      </p>
      <p className="mt-3 text-sm">
        <Link href={TRADE_DISCLOSURE_PATH} className="text-[#D9A188] underline">
          Full explanation
        </Link>
      </p>
      {acknowledged ? null : (
        <div className="mt-5 border-t border-[#C78A6E] pt-4">
          <label className="flex items-start gap-3 text-[0.9rem] leading-relaxed text-[#FFEBE4]">
            <input
              type="checkbox"
              className="mt-1"
              checked={checked}
              onChange={(event) => setChecked(event.target.checked)}
            />
            <span>{TRADE_DISCLOSURE_ACK}</span>
          </label>
          {error ? <p className="mt-3 text-sm text-[#FFEBE4]">{error}</p> : null}
          <button
            type="button"
            disabled={!checked || pending}
            onClick={() => void save()}
            className="mt-4 bg-[#C78A6E] px-4 py-2 text-[0.68rem] uppercase tracking-[0.14em] text-[#000000] disabled:opacity-40"
          >
            {pending ? "Saving…" : "Save acknowledgment"}
          </button>
        </div>
      )}
    </aside>
  );
}
