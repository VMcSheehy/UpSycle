"use client";

import BillingIntervalToggle from "@/components/billing/BillingIntervalToggle";
import { formatTierPrice, type BillingInterval } from "@/lib/tiers";
import { GALLERY_PLANS, galleryPlanHeadline, galleryPriceCents, type GalleryPlanId } from "@/lib/gallery-plans";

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
          const quoted =
            plan.id === "ENTERPRISE" && artistCount > 30
              ? galleryPriceCents(plan.id, interval, Math.max(artistCount, 31))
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
              <div className="font-serif text-2xl text-[#FFEBE4]">{plan.name}</div>
              <p className="mt-1 text-[0.8rem] text-[#ECB7A9]">{plan.summary}</p>
              <p className="mt-3 text-[#D9A188]">{galleryPlanHeadline(plan.id, interval)}</p>
              {plan.id === "ENTERPRISE" && quoted !== null ? (
                <p className="mt-2 text-[0.75rem] text-[#ECB7A9]">
                  For {artistCount} artists: {formatTierPrice(quoted)} {interval === "year" ? "a year" : "a month"}.
                </p>
              ) : null}
            </Tag>
          );
        })}
      </div>
    </div>
  );
}
