"use client";

import { useState } from "react";

import { formatPriceCents } from "@/lib/format";

export default function ShippingEstimate({
  productId,
  handlingLabel,
  carriers,
  serviceLevel,
}: {
  productId: string;
  handlingLabel: string;
  carriers: string[];
  serviceLevel: string;
}) {
  const [postalCode, setPostalCode] = useState("");
  const [estimate, setEstimate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/shipping/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, postalCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not estimate shipping.");
        return;
      }
      if (data.mode === "estimated") {
        setEstimate(
          `Estimated shipping ${formatPriceCents(data.amountCents)} via ${data.carrier} ${data.service}. The exact rate is confirmed at checkout.`,
        );
      } else {
        setEstimate(data.message ?? "The exact carrier rate is shown at checkout.");
      }
    } catch {
      setError("Could not reach the server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div id="shipping-estimate" className="mb-8 border border-[#ECB7A9] bg-[#FFEBE4] p-4 text-[#000000]">
      <p className="text-[0.9rem]">{handlingLabel}</p>
      <p className="mt-1 text-[0.8rem]">
        {carriers.map((carrier) => (carrier === "FEDEX" ? "FedEx" : carrier)).join(", ")}{" "}
        {serviceLevel === "expedited" ? "expedited" : "ground"}. The buyer pays the carrier rate.
      </p>
      <form onSubmit={onSubmit} className="mt-3 flex flex-wrap gap-2">
        <input
          aria-label="ZIP code"
          value={postalCode}
          onChange={(event) => setPostalCode(event.target.value)}
          placeholder="ZIP code"
          className="w-32 border border-[#C78A6E] bg-[#FFFFFF] px-3 py-2 text-sm text-[#000000] outline-none"
        />
        <button type="submit" disabled={loading} className="bg-[#000000] px-4 py-2 text-[0.68rem] font-semibold tracking-[0.14em] text-[#FFFFFF] uppercase">
          {loading ? "Checking…" : "Estimate shipping"}
        </button>
      </form>
      {estimate ? <p className="mt-3 text-[0.85rem]">{estimate}</p> : null}
      {error ? <p className="mt-3 text-[0.85rem]">{error}</p> : null}
    </div>
  );
}
