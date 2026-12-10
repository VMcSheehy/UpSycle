"use client";

import { useState } from "react";

export default function ReachOutForm({ token, applicantName }: { token: string; applicantName: string }) {
  const [message, setMessage] = useState("");
  const [links, setLinks] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const res = await fetch("/api/applications/appeal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token,
        message,
        links: links
          .split("\n")
          .map((link) => link.trim())
          .filter(Boolean),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setPending(false);
    if (!res.ok) {
      setError(data.error ?? "We could not send that just now. Please try again.");
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="border border-[var(--border)] bg-[var(--charcoal)] p-8 text-center">
        <div className="eyebrow justify-center before:hidden">Message received</div>
        <h2 className="font-serif text-3xl font-normal text-[var(--cream)]">Thank you, {applicantName}.</h2>
        <p className="mx-auto mt-4 max-w-lg text-[0.95rem] font-light leading-loose text-[var(--muted2)]">
          Victoria has your message and will decide personally. There is nothing more to send. You will hear from us by email.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="border border-[var(--border)] bg-[var(--charcoal)] p-6 md:p-8">
      {error ? <p className="app-inline-note mb-4">{error}</p> : null}
      <div className="form-group">
        <label className="form-label" htmlFor="reach-out-message">
          Message for Victoria
        </label>
        <textarea
          id="reach-out-message"
          className="form-input min-h-36"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={2000}
          required
        />
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor="reach-out-links">
          Links to add, one per line
        </label>
        <textarea
          id="reach-out-links"
          className="form-input min-h-24"
          value={links}
          onChange={(event) => setLinks(event.target.value)}
          placeholder="https://"
        />
      </div>
      <button type="submit" className="btn-primary" disabled={pending}>
        {pending ? "Sending…" : "Send to Victoria"}
      </button>
    </form>
  );
}
