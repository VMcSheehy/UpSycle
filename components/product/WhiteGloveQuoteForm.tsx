"use client";

import { useState } from "react";

import { formatPriceCents } from "@/lib/format";

const inputClass =
  "w-full border border-[#C78A6E] bg-[#FFFFFF] px-4 py-3 text-sm text-[#000000] outline-none";

export default function WhiteGloveQuoteForm({
  productId,
  handlingLabel,
  quotedAmountCents,
}: {
  productId: string;
  handlingLabel: string;
  quotedAmountCents: number | null;
}) {
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/shipping/quote-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, buyerName, buyerEmail, postalCode, message }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not send the request.");
        return;
      }
      setDone(true);
    } catch {
      setError("Could not reach the server.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div id="white-glove-quote" className="border border-[#ECB7A9] bg-[#FFEBE4] p-5 text-[#000000]">
      <p className="text-[0.9rem]">{handlingLabel}</p>
      <p className="mt-2 text-[0.85rem] leading-relaxed">
        White-glove delivery. Live carrier rates are not used. Request a quote, then pay the quoted amount before the work ships.
      </p>
      {quotedAmountCents ? (
        <p className="mt-3 text-[0.95rem] font-medium" id="white-glove-quoted-amount">
          Your delivery quote is {formatPriceCents(quotedAmountCents)}. Add the piece to your cart to pay it.
        </p>
      ) : null}
      {done ? (
        <p className="mt-3 text-[0.9rem]">The seller has your request. You can pay the quote here once it is entered.</p>
      ) : (
        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <input className={inputClass} placeholder="Your name" value={buyerName} onChange={(event) => setBuyerName(event.target.value)} required />
          <input className={inputClass} type="email" placeholder="Email" value={buyerEmail} onChange={(event) => setBuyerEmail(event.target.value)} required />
          <input className={inputClass} placeholder="ZIP code" value={postalCode} onChange={(event) => setPostalCode(event.target.value)} required />
          <textarea className={inputClass} rows={3} placeholder="Anything about the delivery" value={message} onChange={(event) => setMessage(event.target.value)} />
          {error ? <p className="text-sm">{error}</p> : null}
          <button type="submit" className="bg-[#000000] px-5 py-3 text-[0.68rem] font-semibold tracking-[0.16em] text-[#FFFFFF] uppercase" disabled={sending}>
            {sending ? "Sending…" : "Request a delivery quote"}
          </button>
        </form>
      )}
    </div>
  );
}
