"use client";

import { useState } from "react";

export default function TradeProCheckoutButton() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function start() {
    setPending(true);
    setError(null);
    const res = await fetch("/api/trade/billing/checkout", { method: "POST" });
    const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string; waived?: boolean };
    if (data.waived) {
      setPending(false);
      setError("Trade Pro is waived for this year because of what the firm has already spent.");
      return;
    }
    if (!res.ok || !data.url) {
      setPending(false);
      setError(data.error ?? "Trade Pro checkout is unavailable.");
      return;
    }
    window.location.href = data.url;
  }

  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={() => void start()}
        disabled={pending}
        className="bg-[#C78A6E] px-5 py-3 text-[0.68rem] uppercase tracking-[0.16em] text-[#000000] disabled:opacity-60"
      >
        {pending ? "Opening checkout…" : "Start Trade Pro"}
      </button>
      {error ? <p className="mt-3 text-sm text-[#ECB7A9]">{error}</p> : null}
    </div>
  );
}
