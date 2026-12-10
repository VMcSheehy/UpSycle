"use client";

import { useState } from "react";
import BillingIntervalToggle from "@/components/billing/BillingIntervalToggle";
import {
  TRIAL_DAYS,
  formatTierPrice,
  priceCentsForInterval,
  type BillingInterval,
  type SellerPlan,
  type SellerTierId,
} from "@/lib/tiers";

export default function SellerPlanPicker({
  plans,
  foundingOffer,
  canManageBilling,
  initialInterval = "month",
  initialTier,
  livePlan = null,
}: {
  plans: SellerPlan[];
  foundingOffer: boolean;
  canManageBilling: boolean;
  initialInterval?: BillingInterval;
  initialTier?: SellerTierId;
  livePlan?: { tier: SellerTierId; interval: BillingInterval } | null;
}) {
  const [tier, setTier] = useState<SellerTierId>(
    initialTier ?? livePlan?.tier ?? plans.find((plan) => plan.popular)?.id ?? plans[0]?.id ?? "TIER_3",
  );
  const [interval, setInterval] = useState<BillingInterval>(livePlan?.interval ?? initialInterval);
  const [promotionCode, setPromotionCode] = useState("");
  const [pending, setPending] = useState<"checkout" | "portal" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const samePlan = livePlan?.tier === tier && livePlan.interval === interval;

  async function startCheckout() {
    setPending("checkout");
    setError(null);
    setNotice(null);
    try {
      if (livePlan) {
        const res = await fetch("/api/sellers/billing/switch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tier, interval }),
        });
        const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
        if (!res.ok) {
          setError(data.error ?? "Could not switch the plan.");
          return;
        }
        setNotice(data.message ?? "Stripe is updating your plan.");
        return;
      }
      const res = await fetch("/api/sellers/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier, interval, promotionCode }),
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error ?? "Could not start checkout.");
        return;
      }
      window.location.assign(data.url);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPending(null);
    }
  }

  async function manageBilling() {
    setPending("portal");
    setError(null);
    try {
      const res = await fetch("/api/sellers/billing/portal", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error ?? "Could not open billing.");
        return;
      }
      window.location.assign(data.url);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div>
      <BillingIntervalToggle interval={interval} onChange={setInterval} />
      <div className="grid grid-cols-1 gap-3">
        {plans.map((plan) => {
          const cents = priceCentsForInterval(plan.id, interval);
          const selected = tier === plan.id;
          return (
            <label
              key={plan.id}
              className={`flex cursor-pointer items-start gap-3 border px-4 py-3 ${
                selected ? "border-[var(--rg-core)] bg-[var(--panel2)]" : "border-[var(--border)]"
              }`}
            >
              <input
                type="radio"
                name="billing-tier"
                value={plan.id}
                checked={selected}
                onChange={() => setTier(plan.id)}
                className="mt-1 accent-[var(--rg-core)]"
              />
              <span className="flex-1">
                <span className="block text-sm text-[var(--cream)]">
                  {plan.tierLabel} · {plan.name}
                  {plan.popular ? " · Most popular" : ""}
                </span>
                <span className="mt-1 block text-[0.78rem] font-light text-[var(--muted2)]">{plan.pickerSummary}</span>
              </span>
              <span className="text-sm text-[var(--rg-light)]">
                {formatTierPrice(cents)}
                {interval === "year" ? "/yr" : "/mo"}
              </span>
            </label>
          );
        })}
      </div>
      {!livePlan && (
        <label className="mt-4 block text-[0.65rem] font-medium tracking-[0.13em] text-[var(--muted)] uppercase">
          Founding Artist code
          <input
            value={promotionCode}
            onChange={(event) => setPromotionCode(event.target.value)}
            placeholder="FOUNDING50"
            className="mt-2 w-full border border-[var(--border)] bg-[var(--panel2)] px-3 py-2 text-sm tracking-normal text-[var(--cream)] normal-case"
          />
        </label>
      )}
      <p className="mt-2 text-[0.78rem] font-light text-[var(--muted2)]">
        {livePlan
          ? "Switching plans is prorated. A Founding Artist discount stays on the plan."
          : foundingOffer
            ? "An admin has marked your shop for the Founding Artist offer: 90 days free, then 50% off for 9 months."
            : `Enter FOUNDING50 if you have it. The first 50 sellers get 90 days free, then 50% off for 9 months. Everyone else gets a ${TRIAL_DAYS}-day trial.`}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary" onClick={startCheckout} disabled={pending !== null || samePlan}>
          {pending === "checkout"
            ? "Updating…"
            : livePlan
              ? samePlan
                ? "Current plan"
                : "Switch plan"
              : "Start free trial"}
        </button>
        {canManageBilling && (
          <button type="button" className="btn-secondary" onClick={manageBilling} disabled={pending !== null}>
            {pending === "portal" ? "Opening…" : "Manage billing"}
          </button>
        )}
        {error && <span className="text-[0.78rem] text-[#e58a8a]">{error}</span>}
        {notice && <span className="text-[0.78rem] text-[var(--muted2)]">{notice}</span>}
      </div>
    </div>
  );
}
