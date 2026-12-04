"use client";

import { useState } from "react";

export default function AddonCheckout({ addonKey }: { addonKey: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function buy() {
    setPending(true);
    setError(null);
    const res = await fetch("/api/galleries/addons/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addonKey, quantity: 1 }),
    });
    const data = await res.json().catch(() => ({}));
    setPending(false);
    if (!res.ok || !data.url) {
      setError(data.error ?? "Checkout is unavailable.");
      return;
    }
    window.location.href = data.url as string;
  }

  return (
    <div className="mt-4">
      <button type="button" className="btn-secondary" onClick={() => void buy()} disabled={pending}>
        {pending ? "Opening…" : "Purchase in test mode"}
      </button>
      {error ? <p className="mt-2 text-sm text-[var(--danger)]">{error}</p> : null}
    </div>
  );
}
