"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ReportButton({ messageId }: { messageId: string }) {
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function report() {
    setError(null);
    const response = await fetch(`/api/messages/${messageId}/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(typeof data.error === "string" ? data.error : "The report could not be sent.");
      return;
    }
    setDone(true);
  }

  if (done) return <span className="text-[0.68rem] uppercase tracking-[0.12em] text-[#D9A188]">Reported</span>;
  return (
    <span className="inline-flex flex-col items-start">
      <button type="button" onClick={report} className="text-[0.68rem] uppercase tracking-[0.12em] text-[#D9A188]">
        Report
      </button>
      {error ? <span className="text-[0.72rem] text-[#ECB7A9]">{error}</span> : null}
    </span>
  );
}

export function BlockButton({ userId, blockedByMe }: { userId: string; blockedByMe: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function update(method: "POST" | "DELETE") {
    setPending(true);
    await fetch("/api/messages/blocks", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    setPending(false);
    router.refresh();
  }

  if (blockedByMe) {
    return (
      <button type="button" disabled={pending} onClick={() => update("DELETE")} className="text-[0.68rem] uppercase tracking-[0.12em] text-[#D9A188]">
        Unblock
      </button>
    );
  }
  return (
    <button type="button" disabled={pending} onClick={() => update("POST")} className="text-[0.68rem] uppercase tracking-[0.12em] text-[#D9A188]">
      Block
    </button>
  );
}
