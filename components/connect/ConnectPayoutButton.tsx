"use client";

import { useState } from "react";

export default function ConnectPayoutButton() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function start() {
    setPending(true);
    setError(null);
    const res = await fetch("/api/connect/onboard", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setPending(false);
    if (!res.ok || !data.url) {
      setError(data.error ?? "Payout setup is unavailable.");
      return;
    }
    window.location.href = data.url as string;
  }

  return (
    <div>
      <button type="button" className="btn-primary" onClick={() => void start()} disabled={pending}>
        {pending ? "Opening Stripe…" : "Connect payouts"}
      </button>
      {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
      <p className="mt-3 text-[0.8rem] text-[var(--muted2)]">
        Stripe hosts the bank form. UpSycle never sees or stores those details. This opens in Stripe test mode only.
      </p>
    </div>
  );
}
