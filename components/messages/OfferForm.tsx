"use client";

import { useState } from "react";

export function OfferForm({ threadId }: { threadId: string }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [deposit, setDeposit] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const response = await fetch("/api/messages/offers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ threadId, title, description, deposit }),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok || typeof data.url !== "string") {
      setError(typeof data.error === "string" ? data.error : "The offer could not be opened.");
      return;
    }
    window.location.href = data.url;
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 border border-[#C78A6E]/40 p-5">
      <h3 className="font-serif text-[1.15rem] text-[#FFEBE4]">Custom work deposit</h3>
      <p className="mt-2 text-[0.82rem] font-light leading-relaxed text-[#ECB7A9]">
        Send a deposit for a commission. The buyer pays UpSycle, and the artist payout follows the same rules as an order.
      </p>
      <input
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Title"
        className="mt-4 w-full border border-[#C78A6E]/40 bg-[#000000] px-3 py-2 text-[0.9rem] text-[#FFEBE4] outline-none"
      />
      <textarea
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        placeholder="What the deposit covers"
        rows={3}
        className="mt-3 w-full border border-[#C78A6E]/40 bg-[#000000] px-3 py-2 text-[0.9rem] text-[#FFEBE4] outline-none"
      />
      <input
        value={deposit}
        onChange={(event) => setDeposit(event.target.value)}
        placeholder="Deposit in dollars"
        inputMode="decimal"
        className="mt-3 w-full border border-[#C78A6E]/40 bg-[#000000] px-3 py-2 text-[0.9rem] text-[#FFEBE4] outline-none"
      />
      {error ? <p className="mt-3 text-[0.82rem] text-[#ECB7A9]">{error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="mt-4 border border-[#C78A6E] px-4 py-2 text-[0.68rem] uppercase tracking-[0.14em] text-[#FFEBE4]"
      >
        {pending ? "Opening" : "Send offer"}
      </button>
    </form>
  );
}

export function PayDepositButton({ offerId }: { offerId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function pay() {
    setPending(true);
    setError(null);
    const response = await fetch("/api/messages/offers/pay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ offerId }),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok || typeof data.url !== "string") {
      setError(typeof data.error === "string" ? data.error : "Checkout could not be opened.");
      return;
    }
    window.location.href = data.url;
  }

  return (
    <span className="mt-3 inline-flex flex-col">
      <button type="button" onClick={pay} disabled={pending} className="text-[0.68rem] uppercase tracking-[0.14em] text-[#C78A6E]">
        {pending ? "Opening" : "Pay deposit"}
      </button>
      {error ? <span className="text-[0.75rem] text-[#ECB7A9]">{error}</span> : null}
    </span>
  );
}
