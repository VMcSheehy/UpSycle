"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "@/hooks/useCart";
import { BUYER_FEE_LABEL } from "@/lib/buyer-fee";
import { readConciergeProjectId, writeConciergeProjectId } from "@/lib/concierge-selection";
import { formatPriceCents } from "@/lib/format";
import { checkoutChargeLines, checkoutItemLineCents } from "@/lib/platform-settlement";
import { conciergeFeeOnSubtotal } from "@/lib/trade-pricing";
import { ConciergeProjectPicker, type OpenConciergeProject } from "@/components/trade/ConciergeProjectPicker";
import { TradeOrderBreakdown } from "@/components/trade/TradeOrderBreakdown";

interface AddressOption {
  id: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

interface ResolvedLine {
  productId: string;
  quantity: number;
  title?: string;
  sellerName?: string;
  priceCents?: number;
  listPriceCents?: number;
  tradeDiscountCents?: number;
  sellerNetCents?: number;
  shippingCostCents?: number;
  inventoryCount?: number;
  available?: boolean;
  offersLocalPickup?: boolean;
  pickupCity?: string | null;
  pickupState?: string | null;
  sellerProfileId?: string;
  needsFreightQuote?: boolean;
  handlingDays?: number;
  shippingMode?: "live" | "unavailable" | "white_glove";
}

interface ItemRateGroup {
  productId: string;
  sellerProfileId: string;
  sellerName: string;
  title?: string;
  mode: "calculated" | "quoted" | "quote_required" | "unavailable";
  handlingDays?: number;
  insuranceRequired?: boolean;
  insuranceDefault?: boolean;
  insuranceFeeCents?: number;
  quotedCents?: number;
  rates?: Array<{
    id: string;
    carrier: string;
    service: string;
    speed: "ground" | "express";
    deliveryDays: number | null;
    buyerChargeCents: number;
  }>;
}

type FulfillmentMethod = "SHIP" | "PICKUP";

export default function CheckoutClient({
  addresses,
  guest = false,
  paymentMode = "live",
}: {
  addresses: AddressOption[];
  guest?: boolean;
  paymentMode?: "live" | "stripe-test" | "simulated" | "blocked";
}) {
  const { items, hydrated } = useCart();
  const [lines, setLines] = useState<ResolvedLine[]>([]);
  const [buyerServiceFeeCents, setBuyerServiceFeeCents] = useState(0);
  const [tradeOrder, setTradeOrder] = useState(false);
  const [projects, setProjects] = useState<OpenConciergeProject[]>([]);
  const [conciergeProjectId, setConciergeProjectId] = useState("");
  const [loading, setLoading] = useState(false);
  const [addressId, setAddressId] = useState<string | undefined>(addresses[0]?.id);
  const [addingAddress, setAddingAddress] = useState(addresses.length === 0);
  const [guestEmail, setGuestEmail] = useState("");
  const [guestName, setGuestName] = useState("");
  const [addrLine1, setAddrLine1] = useState("");
  const [addrCity, setAddrCity] = useState("");
  const [addrState, setAddrState] = useState("");
  const [addrPostal, setAddrPostal] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fulfillmentByProduct, setFulfillmentByProduct] = useState<Record<string, FulfillmentMethod>>({});
  const [rateGroups, setRateGroups] = useState<ItemRateGroup[]>([]);
  const [rateChoice, setRateChoice] = useState<Record<string, string>>({});
  const [insuredBySeller, setInsuredBySeller] = useState<Record<string, boolean>>({});
  const [ratesLoading, setRatesLoading] = useState(false);

  const fulfillmentFor = (productId: string): FulfillmentMethod => fulfillmentByProduct[productId] ?? "SHIP";

  useEffect(() => {
    // Nothing to resolve for an empty (or not-yet-hydrated) cart — the
    // render below shows the empty state directly from `items`.
    if (!hydrated || items.length === 0) return;

    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-with-loading-flag pattern; the async .then/.finally below do the real sync
    setLoading(true);
    fetch("/api/cart/resolve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          setLines(data.lines ?? []);
          setBuyerServiceFeeCents(Number.isInteger(data.buyerServiceFeeCents) ? data.buyerServiceFeeCents : 0);
          setTradeOrder(data.tradeOrder === true);
          const open = Array.isArray(data.openConciergeProjects) ? data.openConciergeProjects : [];
          setProjects(open);
          const stored = readConciergeProjectId();
          setConciergeProjectId(open.some((project: OpenConciergeProject) => project.id === stored) ? stored : "");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hydrated, items]);

  useEffect(() => {
    if (!hydrated || !addressId || lines.length === 0) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch starts after the address is known; results land in the callbacks
    setRatesLoading(true);
    fetch("/api/shipping/rates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shippingAddressId: addressId,
        items: lines.map((line) => ({
          productId: line.productId,
          quantity: line.quantity,
          fulfillmentMethod: fulfillmentFor(line.productId),
        })),
      }),
    })
      .then((res) => res.json())
      .then((data: { lines?: ItemRateGroup[] }) => {
        if (cancelled) return;
        const groups = data.lines ?? [];
        setRateGroups(groups);
        setRateChoice((current) => {
          const next = { ...current };
          for (const group of groups) {
            if (group.mode === "calculated" && group.rates?.[0] && !next[group.productId]) {
              next[group.productId] = group.rates[0].id;
            }
          }
          return next;
        });
        setInsuredBySeller((current) => {
          const next = { ...current };
          for (const group of groups) {
            if (group.insuranceRequired || (next[group.productId] === undefined && group.insuranceDefault)) {
              next[group.productId] = true;
            }
          }
          return next;
        });
      })
      .finally(() => {
        if (!cancelled) setRatesLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // fulfillmentFor changes with fulfillmentByProduct.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, addressId, lines, fulfillmentByProduct]);

  const validLines = lines.filter((l) => l.priceCents != null && l.available !== false);
  const subtotalCents = validLines.reduce(
    (sum, line) => sum + checkoutItemLineCents(line.priceCents ?? 0, line.quantity),
    0,
  );
  const listPriceCents = validLines.reduce(
    (sum, line) => sum + checkoutItemLineCents(line.listPriceCents ?? line.priceCents ?? 0, line.quantity),
    0,
  );
  const tradeDiscountCents = validLines.reduce((sum, line) => sum + (line.tradeDiscountCents ?? 0), 0);
  const sellerNetCents = validLines.reduce(
    (sum, line) => sum + (line.sellerNetCents ?? checkoutItemLineCents(line.priceCents ?? 0, line.quantity)),
    0,
  );
  const conciergeFeeCents = tradeOrder && conciergeProjectId ? conciergeFeeOnSubtotal(subtotalCents) : 0;
  const shippingCents = rateGroups.reduce((sum, group) => {
    if (group.mode === "quoted") return sum + (group.quotedCents ?? 0);
    if (group.mode !== "calculated") return sum;
    const chosen = group.rates?.find((rate) => rate.id === rateChoice[group.productId]) ?? group.rates?.[0];
    return sum + (chosen?.buyerChargeCents ?? 0);
  }, 0);
  const insuranceCents = rateGroups.reduce((sum, group) => {
    if (group.mode !== "calculated" || !insuredBySeller[group.productId]) return sum;
    return sum + (group.insuranceFeeCents ?? 0);
  }, 0);
  const charges = checkoutChargeLines({
    itemCents: subtotalCents,
    shippingCents,
    insuranceCents,
  });
  const totalCents = charges.totalCents + buyerServiceFeeCents + conciergeFeeCents;
  const distinctSellers = new Set(validLines.map((l) => l.sellerName).filter(Boolean));
  const hasShippingLine = validLines.some(
    (l) => !(l.offersLocalPickup && fulfillmentFor(l.productId) === "PICKUP"),
  );

  const canSubmit =
    hydrated &&
    !loading &&
    validLines.length === lines.length &&
    lines.length > 0 &&
    (!hasShippingLine ||
      (!addingAddress && !!addressId) ||
      (addingAddress && Boolean(addrLine1 && addrCity && addrState && addrPostal) && (!guest || guestEmail.includes("@")))) &&
    !ratesLoading &&
    (!hasShippingLine || rateGroups.length > 0) &&
    !rateGroups.some((group) => group.mode === "quote_required" || group.mode === "unavailable") &&
    rateGroups.every((group) => group.mode !== "calculated" || Boolean(rateChoice[group.productId] || group.rates?.[0]));

  async function handlePay() {
    if (hasShippingLine && !addressId) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((i) => ({ ...i, fulfillmentMethod: fulfillmentFor(i.productId) })),
          shippingAddressId: hasShippingLine && !addingAddress ? addressId : undefined,
          ...(addingAddress
            ? {
                newAddress: {
                  line1: addrLine1,
                  city: addrCity,
                  state: addrState,
                  postalCode: addrPostal,
                  country: "US",
                },
              }
            : {}),
          ...(guest ? { guest: { email: guestEmail, firstName: guestName } } : {}),
          ...(conciergeProjectId ? { conciergeProjectId } : {}),
          shipments: rateGroups
            .filter((group) => group.mode === "calculated")
            .map((group) => ({
              productId: group.productId,
              rateId: rateChoice[group.productId] ?? group.rates?.[0]?.id,
              insured: Boolean(group.insuranceRequired || insuredBySeller[group.productId]),
            })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not start checkout. Please try again.");
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Could not reach the server. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!hydrated) {
    return <p className="mt-10 text-[0.9rem] font-light text-[var(--muted2)]">Loading your order…</p>;
  }

  if (items.length === 0) {
    return (
      <div className="mt-10">
        <p className="mb-6 text-[0.9rem] font-light text-[var(--muted2)]">
          Your cart is empty — nothing to check out.
        </p>
        <Link href="/browse" className="btn-primary">
          Browse the Marketplace
        </Link>
      </div>
    );
  }

  if (loading) {
    return <p className="mt-10 text-[0.9rem] font-light text-[var(--muted2)]">Loading your order…</p>;
  }

  return (
    <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[1fr_360px]">
      <div>
        {hasShippingLine ? (
          <>
            <h2 className="mb-4 font-serif text-[1.2rem] text-[var(--cream)]">Shipping Address</h2>
            {guest ? (
              <div className="mb-6 grid gap-3">
                <input className="border border-[var(--border)] bg-[var(--panel2)] px-3 py-2 text-[var(--cream)]" placeholder="Email" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} />
                <input className="border border-[var(--border)] bg-[var(--panel2)] px-3 py-2 text-[var(--cream)]" placeholder="Name" value={guestName} onChange={(e) => setGuestName(e.target.value)} />
              </div>
            ) : null}
            {addresses.length > 0 && !addingAddress ? (
              <div className="mb-10 space-y-3">
                {addresses.map((address) => (
                  <label
                    key={address.id}
                    className={`flex cursor-pointer items-start gap-3 border p-4 text-[0.85rem] ${
                      addressId === address.id
                        ? "border-[var(--rg-core)] bg-[var(--panel)]"
                        : "border-[var(--border)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="address"
                      className="mt-1"
                      checked={addressId === address.id}
                      onChange={() => setAddressId(address.id)}
                    />
                    <span className="text-[var(--muted2)]">
                      {address.line1}
                      {address.line2 ? `, ${address.line2}` : ""}
                      <br />
                      {address.city}, {address.state} {address.postalCode}
                      <br />
                      {address.country}
                      {address.isDefault && (
                        <span className="ml-2 text-[0.6rem] uppercase tracking-[0.12em] text-[var(--rg-core)]">
                          Default
                        </span>
                      )}
                    </span>
                  </label>
                ))}
              </div>
            ) : null}
            {addingAddress ? (
              <div className="mb-10 grid gap-3">
                <input className="border border-[var(--border)] bg-[var(--panel2)] px-3 py-2 text-[var(--cream)]" placeholder="Street address" value={addrLine1} onChange={(e) => setAddrLine1(e.target.value)} />
                <input className="border border-[var(--border)] bg-[var(--panel2)] px-3 py-2 text-[var(--cream)]" placeholder="City" value={addrCity} onChange={(e) => setAddrCity(e.target.value)} />
                <input className="border border-[var(--border)] bg-[var(--panel2)] px-3 py-2 text-[var(--cream)]" placeholder="State" value={addrState} onChange={(e) => setAddrState(e.target.value)} />
                <input className="border border-[var(--border)] bg-[var(--panel2)] px-3 py-2 text-[var(--cream)]" placeholder="ZIP" value={addrPostal} onChange={(e) => setAddrPostal(e.target.value)} />
              </div>
            ) : (
              <button type="button" className="mb-10 text-[0.75rem] uppercase tracking-[0.12em] text-[var(--rg-light)]" onClick={() => setAddingAddress(true)}>
                Use a new address
              </button>
            )}
          </>
        ) : (
          <p className="form-hint mb-10">
            All items in this order are set for local pickup — no shipping address needed.
          </p>
        )}

        {ratesLoading ? <p className="mb-8 text-[0.85rem] text-[var(--muted2)]">Finding shipping rates…</p> : null}
        {rateGroups.length > 0 ? (
          <div className="mb-10" id="shipping-rates">
            <h2 className="mb-4 font-serif text-[1.2rem] text-[var(--cream)]">Shipping for each piece</h2>
            {rateGroups.map((group) => {
              const chosen = group.rates?.find((rate) => rate.id === rateChoice[group.productId]) ?? group.rates?.[0];
              return (
                <div key={group.productId} className="mb-6 border border-[#ECB7A9] bg-[#FFEBE4] p-4 text-[#000000]">
                  <div className="mb-1 font-serif text-[1.05rem]">{group.title ?? "Piece"}</div>
                  <div className="mb-3 text-[0.72rem] uppercase tracking-[0.12em] text-[#C78A6E]">
                    From {group.sellerName}
                    {group.handlingDays ? ` · ships in ${group.handlingDays} business day${group.handlingDays === 1 ? "" : "s"}` : ""}
                  </div>
                  {group.mode === "quote_required" ? (
                    <p className="text-[0.85rem]">This piece needs a white-glove quote before it can be purchased.</p>
                  ) : null}
                  {group.mode === "unavailable" ? (
                    <p className="text-[0.85rem]">No carrier rate is available for this package right now.</p>
                  ) : null}
                  {group.mode === "quoted" ? (
                    <p className="text-[0.95rem] font-medium" id={`quoted-rate-${group.productId}`}>
                      White-glove delivery {formatPriceCents(group.quotedCents ?? 0)}
                    </p>
                  ) : null}
                  {group.mode === "calculated"
                    ? group.rates?.map((rate) => (
                        <label key={rate.id} className="mb-2 flex cursor-pointer items-start gap-3 text-[0.85rem]">
                          <input
                            type="radio"
                            name={`rate-${group.productId}`}
                            className="mt-1"
                            checked={(rateChoice[group.productId] ?? group.rates?.[0]?.id) === rate.id}
                            onChange={() => setRateChoice((current) => ({ ...current, [group.productId]: rate.id }))}
                          />
                          <span>
                            <span>
                              {rate.carrier} {rate.service}
                            </span>
                            <span className="ml-2 text-[0.65rem] uppercase tracking-[0.12em] text-[#C78A6E]">
                              {rate.speed === "express" ? "Expedited" : "Ground"}
                            </span>
                            <span className="mt-1 block">
                              {formatPriceCents(rate.buyerChargeCents)}
                              {rate.deliveryDays ? ` · about ${rate.deliveryDays} transit day${rate.deliveryDays === 1 ? "" : "s"}` : ""}
                            </span>
                          </span>
                        </label>
                      ))
                    : null}
                  {group.mode === "calculated" && chosen ? (
                    <p className="mt-2 text-[0.8rem]" id={`exact-rate-${group.productId}`}>
                      Exact rate for this piece: {formatPriceCents(chosen.buyerChargeCents)}
                    </p>
                  ) : null}
                  {group.mode === "calculated" && (group.insuranceFeeCents ?? 0) > 0 ? (
                    <label className="mt-3 flex items-center gap-3 text-[0.85rem]">
                      <input
                        type="checkbox"
                        checked={Boolean(insuredBySeller[group.productId])}
                        disabled={group.insuranceRequired}
                        onChange={(event) =>
                          setInsuredBySeller((current) => ({ ...current, [group.productId]: event.target.checked }))
                        }
                      />
                      {group.insuranceRequired ? "Insurance required" : "Add shipping insurance"} ({formatPriceCents(group.insuranceFeeCents ?? 0)})
                    </label>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}

        <h2 className="mb-4 font-serif text-[1.2rem] text-[var(--cream)]">Items</h2>
        <div className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
          {lines.map((line) => (
            <div key={line.productId} className="flex items-center justify-between gap-4 py-4 text-[0.85rem]">
              <div>
                <div className="text-[var(--cream)]">
                  {line.title ?? "Unavailable listing"} × {line.quantity}
                </div>
                {line.sellerName && (
                  <div className="text-[0.62rem] uppercase tracking-[0.12em] text-[var(--muted)]">
                    Sold by {line.sellerName}
                  </div>
                )}
                {line.available === false && (
                  <div className="mt-1 text-[0.72rem] text-[var(--danger)]">
                    No longer available — go back to your cart to remove it.
                  </div>
                )}
                {line.offersLocalPickup && (
                  <div className="mt-2 flex gap-4 text-[0.72rem]">
                    <label className="flex items-center gap-1.5 text-[var(--muted2)]">
                      <input
                        type="radio"
                        name={`fulfillment-${line.productId}`}
                        checked={fulfillmentFor(line.productId) === "SHIP"}
                        onChange={() =>
                          setFulfillmentByProduct((prev) => ({ ...prev, [line.productId]: "SHIP" }))
                        }
                      />
                      Ship to Me
                    </label>
                    <label className="flex items-center gap-1.5 text-[var(--muted2)]">
                      <input
                        type="radio"
                        name={`fulfillment-${line.productId}`}
                        checked={fulfillmentFor(line.productId) === "PICKUP"}
                        onChange={() =>
                          setFulfillmentByProduct((prev) => ({ ...prev, [line.productId]: "PICKUP" }))
                        }
                      />
                      Local Pickup{line.pickupCity ? ` — ${line.pickupCity}, ${line.pickupState}` : ""}
                    </label>
                  </div>
                )}
              </div>
              {line.priceCents != null && (
                <div className="shrink-0 text-right text-[#FFEBE4]">
                  {tradeOrder && (line.tradeDiscountCents ?? 0) > 0 ? (
                    <div className="text-[0.72rem] text-[#D9A188] line-through">
                      {formatPriceCents(checkoutItemLineCents(line.listPriceCents ?? line.priceCents, line.quantity))}
                    </div>
                  ) : null}
                  {formatPriceCents(checkoutItemLineCents(line.priceCents, line.quantity))}
                </div>
              )}
            </div>
          ))}
        </div>

        {distinctSellers.size > 1 && (
          <p className="form-hint mt-4">
            This order includes work from {distinctSellers.size} artists. It is one charge to UpSycle. Each artist ships their own work, and you can track
            each item&rsquo;s shipping status separately once the order is placed.
          </p>
        )}
      </div>

      <aside className="h-fit border border-[#C78A6E] bg-[#000000] p-6">
        <h2 className="mb-5 font-serif text-[1.2rem] text-[#FFEBE4]">Order Total</h2>
        <ConciergeProjectPicker
          projects={projects}
          value={conciergeProjectId}
          onChange={(id) => {
            setConciergeProjectId(id);
            writeConciergeProjectId(id);
          }}
        />
        {tradeOrder ? (
          <div className="mb-6">
            <TradeOrderBreakdown
              listPriceCents={listPriceCents}
              tradeDiscountCents={tradeDiscountCents}
              tradePriceCents={charges.itemCents}
              conciergeFeeCents={conciergeFeeCents}
              shippingCents={charges.shippingCents}
              insuranceCents={charges.insuranceCents}
              sellerNetCents={sellerNetCents}
              totalCents={totalCents}
            />
            <p className="mt-3 text-[0.72rem] text-[#ECB7A9]">No buyer service fee on trade orders. Payment is by card, up front.</p>
          </div>
        ) : (
        <dl className="mb-6 space-y-2 text-[0.85rem]">
          <div className="flex justify-between">
            <dt className="text-[#D9A188]">Subtotal</dt>
            <dd className="text-[#FFEBE4]">{formatPriceCents(charges.itemCents)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[#D9A188]">{BUYER_FEE_LABEL}</dt>
            <dd className="text-[#FFEBE4]">{formatPriceCents(buyerServiceFeeCents)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[#D9A188]">Shipping</dt>
            <dd className="text-[#FFEBE4]">{formatPriceCents(charges.shippingCents)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[#D9A188]">Shipping insurance</dt>
            <dd className="text-[#FFEBE4]">{formatPriceCents(charges.insuranceCents)}</dd>
          </div>
          <div className="flex justify-between border-t border-[#C78A6E] pt-2 font-semibold">
            <dt className="text-[#FFFFFF]">Total</dt>
            <dd className="text-[#C78A6E]">{formatPriceCents(totalCents)}</dd>
          </div>
        </dl>
        )}

        {error && <div className="form-error">{error}</div>}

        <button
          type="button"
          disabled={!canSubmit || submitting}
          onClick={handlePay}
          className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-40"
        >
          {submitting
            ? "Placing the order…"
            : paymentMode === "simulated"
              ? "Place demo order"
              : paymentMode === "stripe-test"
                ? "Pay with test card"
                : "Pay with Stripe"}
        </button>
        <p className="form-hint" style={{ marginTop: "10px" }}>
          {paymentMode === "simulated"
            ? "No card is charged. This preview saves the order and writes the receipt to the server log. A Stripe test key would open test checkout for card 4242 4242 4242 4242."
            : paymentMode === "stripe-test"
              ? "Stripe test mode. Use card 4242 4242 4242 4242, any future date, and any CVC. A real card is not charged."
              : paymentMode === "blocked"
                ? "This preview refuses a live Stripe key. Remove it before placing an order."
                : "You’ll be redirected to Stripe’s secure checkout to complete payment."}
        </p>
      </aside>
    </div>
  );
}
