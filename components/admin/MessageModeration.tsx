"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ResolveFlagButton({ flagId, label }: { flagId: string; label: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function resolve() {
    setPending(true);
    await fetch(`/api/admin/messages/flags/${flagId}`, { method: "POST" });
    setPending(false);
    router.refresh();
  }

  return (
    <button type="button" onClick={resolve} disabled={pending} className="text-[0.68rem] uppercase tracking-[0.12em] text-[#C78A6E]">
      {pending ? "Saving" : `Resolve ${label}`}
    </button>
  );
}

export function StaffReplyForm({ threadId }: { threadId: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const response = await fetch(`/api/admin/messages/${threadId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      setError(typeof data.error === "string" ? data.error : "The note could not be sent.");
      return;
    }
    setBody("");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="mt-8">
      <label className="mb-2 block text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]" htmlFor="staff-note">
        Reply as UpSycle
      </label>
      <textarea
        id="staff-note"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={4}
        className="w-full border border-[#C78A6E]/40 bg-[#000000] px-4 py-3 text-[0.92rem] text-[#FFEBE4] outline-none"
      />
      {error ? <p className="mt-2 text-[0.82rem] text-[#ECB7A9]">{error}</p> : null}
      <button type="submit" disabled={pending} className="mt-3 border border-[#C78A6E] bg-[#C78A6E] px-4 py-2 text-[0.68rem] uppercase tracking-[0.14em] text-[#000000]">
        {pending ? "Sending" : "Post"}
      </button>
    </form>
  );
}
