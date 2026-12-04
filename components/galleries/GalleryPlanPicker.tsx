"use client";

import BillingIntervalToggle from "@/components/billing/BillingIntervalToggle";
import { annualPriceCents, formatTierPrice, type BillingInterval } from "@/lib/tiers";
import { GALLERY_PLANS, galleryPriceCents, type GalleryPlanId } from "@/lib/gallery-plans";

export default function GalleryPlanPicker({
  interval,
  onChange,
  artistCount,
  selected,
  onSelect,
}: {
  interval: BillingInterval;
  onChange: (next: BillingInterval) => void;
  artistCount: number;
  selected?: GalleryPlanId;
  onSelect?: (id: GalleryPlanId) => void;
}) {
  return (
    <div>
      <BillingIntervalToggle interval={interval} onChange={onChange} />
      <div className="grid gap-4 md:grid-cols-2">
        {GALLERY_PLANS.map((plan) => {
          const billedArtists = plan.id === "ENTERPRISE" ? Math.max(artistCount, 31) : artistCount;
          const price = galleryPriceCents(plan.id, interval, plan.id === "ENTERPRISE" ? 30 : Math.max(artistCount, 2));
          const quoted = plan.id === "ENTERPRISE" && artistCount > 30
            ? galleryPriceCents(plan.id, interval, billedArtists)
            : null;
          const active = selected === plan.id;
          const Tag = onSelect ? "button" : "div";
          return (
            <Tag
              key={plan.id}
              type={onSelect ? "button" : undefined}
              onClick={onSelect ? () => onSelect(plan.id) : undefined}
              className={`border p-5 text-left ${active ? "border-[var(--rg-core)]" : "border-[var(--border)]"} bg-[var(--panel2)]`}
            >
              <div className="font-serif text-2xl text-[var(--cream)]">{plan.name}</div>
              <p className="mt-1 text-[0.8rem] text-[var(--muted2)]">{plan.summary}</p>
              <p className="mt-3 text-[var(--rg-light)]">
                {formatTierPrice(price)}
                {interval === "year" ? " a year" : " a month"}
              </p>
              {plan.id === "ENTERPRISE" ? (
                <p className="mt-2 text-[0.75rem] text-[var(--muted2)]">
                  Includes 30 artists. Each artist after that is {formatTierPrice(interval === "year" ? annualPriceCents(800) : 800)} {interval === "year" ? "a year" : "a month"}.
                  {quoted !== null ? ` For ${artistCount} artists: ${formatTierPrice(quoted)} ${interval === "year" ? "a year" : "a month"}.` : ""}
                </p>
              ) : null}
            </Tag>
          );
        })}
      </div>
    </div>
  );
}
