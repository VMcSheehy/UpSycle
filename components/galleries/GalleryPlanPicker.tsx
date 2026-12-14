"use client";

import PlanBenefitList, { SocialFeaturesNote } from "@/components/plans/PlanBenefitList";
import { galleryPlanCard } from "@/lib/plan-benefits";
import { ANNUAL_PRICING, TRIAL_DAYS, formatTierPrice } from "@/lib/tiers";
import type { GalleryBillingInterval } from "@/lib/gallery-plans";
import {
  FOUNDING_GALLERY_CAP,
  FOUNDING_GALLERY_DISCOUNT_MONTHS,
  FOUNDING_GALLERY_DISCOUNT_PERCENT,
  GALLERY_PLANS,
  galleryPlanHeadline,
  galleryPriceCents,
  type GalleryPlanId,
} from "@/lib/gallery-plans";

export default function GalleryPlanPicker({
  interval,
  onChange,
  artistCount,
  selected,
  onSelect,
}: {
  interval: GalleryBillingInterval;
  onChange: (next: GalleryBillingInterval) => void;
  artistCount: number;
  selected?: GalleryPlanId;
  onSelect?: (id: GalleryPlanId) => void;
}) {
  return (
    <div>
      <div className="mb-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Billing interval">
          <button type="button" className={interval === "month" ? "btn-primary" : "btn-secondary"} aria-pressed={interval === "month"} onClick={() => onChange("month")}>
            Monthly
          </button>
          <button type="button" className={interval === "quarter" ? "btn-primary" : "btn-secondary"} aria-pressed={interval === "quarter"} onClick={() => onChange("quarter")}>
            Quarterly · Showcase
          </button>
          <button type="button" className={interval === "year" ? "btn-primary" : "btn-secondary"} aria-pressed={interval === "year"} onClick={() => onChange("year")}>
            Annual · {ANNUAL_PRICING.monthsFree} months included
          </button>
        </div>
        <p className="mt-3 max-w-xl text-[0.75rem] font-light leading-relaxed text-[rgba(255,235,228,0.72)]">
          {interval === "quarter"
            ? "Showcase can be billed every 3 months. The monthly amount is still a placeholder, and the quarterly charge is that amount times 3. Other plans stay monthly or annual."
            : ANNUAL_PRICING.summary}
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {GALLERY_PLANS.map((plan) => {
          const quoted =
            plan.id === "ENTERPRISE" && artistCount > 30
              ? galleryPriceCents(plan.id, interval, Math.max(artistCount, 31))
              : null;
          const card = galleryPlanCard(plan.id);
          const active = selected === plan.id;
          const Tag = onSelect ? "button" : "div";
          return (
            <Tag
              key={plan.id}
              type={onSelect ? "button" : undefined}
              onClick={onSelect ? () => onSelect(plan.id) : undefined}
              className={`border bg-[#000000] p-5 text-left ${active ? "border-[#FFFFFF]" : "border-[#C78A6E]"}`}
            >
              <div className="font-serif text-2xl text-[#FFEBE4]">{plan.name}</div>
              <p className="mt-1 text-[0.8rem] leading-snug text-[#ECB7A9]">{card.intro}</p>
              <p className="mt-3 text-[#D9A188]">{galleryPlanHeadline(plan.id, interval)}</p>
              <PlanBenefitList card={card} />
              {plan.id === "ENTERPRISE" && quoted !== null ? (
                <p className="mt-2 text-[0.75rem] text-[#ECB7A9]">
                  For {artistCount} artists: {formatTierPrice(quoted)} {interval === "year" ? "a year" : "a month"}.
                </p>
              ) : null}
            </Tag>
          );
        })}
      </div>
      <SocialFeaturesNote />
      <p className="mt-2 text-[0.78rem] leading-relaxed text-[#ECB7A9]">
        Every plan includes a {TRIAL_DAYS}-day free trial, monthly or annual. The first {FOUNDING_GALLERY_CAP} galleries
        receive 3 months free, then {FOUNDING_GALLERY_DISCOUNT_PERCENT}% off for {FOUNDING_GALLERY_DISCOUNT_MONTHS} months.
      </p>
    </div>
  );
}
