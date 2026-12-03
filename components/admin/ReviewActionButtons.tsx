"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function ReviewActionButtons({ endpoint }: { endpoint: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  async function act(action: string) {
    setPending(action);
    setError(null);
    const res = await fetch(endpoint, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json().catch(() => ({}));
    setPending(null);
    if (!res.ok) {
      setError(data.error ?? "That action failed.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex flex-wrap gap-2">
      {["approve", "needs-info", "reject"].map((action) => (
        <button key={action} type="button" className="tbl-action" disabled={pending !== null} onClick={() => void act(action)}>
          {pending === action ? "…" : action}
        </button>
      ))}
      {error ? <p className="text-xs text-[var(--danger)]">{error}</p> : null}
    </div>
  );
}
