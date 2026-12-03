"use client";

import { useState, type FormEvent } from "react";

export default function NewsletterSignup() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      setMessage(data.message ?? data.error ?? "Could not save that address.");
      if (res.ok) setEmail("");
    } catch {
      setMessage("Network error. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 max-w-md">
      <label htmlFor="newsletter-email" className="text-[0.58rem] font-semibold tracking-[0.2em] text-[var(--rg-core)] uppercase">
        The weekly letter
      </label>
      <p className="mt-2 text-[0.78rem] font-light leading-relaxed text-[var(--muted)]">
        Featured artists, once a week. Only if you ask. Unsubscribe any time.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <input
          id="newsletter-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Email address"
          className="min-w-[200px] flex-1 border border-[var(--border)] bg-[var(--black)] px-3 py-2 text-sm text-[var(--cream)]"
        />
        <button type="submit" className="btn-secondary" disabled={pending}>
          {pending ? "Saving…" : "Join"}
        </button>
      </div>
      {message && <p className="mt-2 text-[0.75rem] text-[var(--muted2)]">{message}</p>}
    </form>
  );
}
