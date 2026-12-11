"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const CONFIRM: Record<string, string> = {
  approve: "Approve this application? They will receive the storefront letter.",
  decline: "Not accept this application? They will receive a letter with a way to reach you.",
  "needs-info": "Ask for more information? They will receive a letter.",
  "override-approve": "Override the check and approve? This is recorded with your name.",
  "override-decline": "Override the check and not accept? This is recorded with your name.",
};

export default function ApplicationDecisionButtons({ applicationId }: { applicationId: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [overrideOpen, setOverrideOpen] = useState(false);

  async function act(action: "approve" | "decline" | "needs-info" | "override", decision?: "approve" | "decline") {
    const key = action === "override" ? `override-${decision}` : action;
    if (!window.confirm(CONFIRM[key])) return;
    setPending(key);
    setError(null);
    const res = await fetch(`/api/admin/applications/${applicationId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, note, decision }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setPending(null);
    if (!res.ok) {
      setError(data.error ?? "That action failed.");
      return;
    }
    setOverrideOpen(false);
    router.refresh();
  }

  return (
    <div className="app-decision">
      <label className="form-label" htmlFor="application-note">
        Note for the letter
      </label>
      <textarea
        id="application-note"
        className="form-input mb-4 min-h-24"
        value={note}
        onChange={(event) => setNote(event.target.value)}
        maxLength={2000}
      />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="app-action" disabled={pending !== null} onClick={() => void act("approve")}>
          {pending === "approve" ? "Saving…" : "Approve"}
        </button>
        <button type="button" className="app-action" disabled={pending !== null} onClick={() => void act("needs-info")}>
          {pending === "needs-info" ? "Saving…" : "Request more info"}
        </button>
        <button type="button" className="app-action app-action-quiet" disabled={pending !== null} onClick={() => void act("decline")}>
          {pending === "decline" ? "Saving…" : "Not accept"}
        </button>
        <button type="button" className="app-action" disabled={pending !== null} onClick={() => setOverrideOpen((open) => !open)}>
          Override
        </button>
      </div>
      {overrideOpen ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="app-action"
            disabled={pending !== null}
            onClick={() => void act("override", "approve")}
          >
            {pending === "override-approve" ? "Saving…" : "Override to approved"}
          </button>
          <button
            type="button"
            className="app-action app-action-quiet"
            disabled={pending !== null}
            onClick={() => void act("override", "decline")}
          >
            {pending === "override-decline" ? "Saving…" : "Override to not accepted"}
          </button>
        </div>
      ) : null}
      {error ? <p className="app-inline-note mt-3">{error}</p> : null}
    </div>
  );
}
