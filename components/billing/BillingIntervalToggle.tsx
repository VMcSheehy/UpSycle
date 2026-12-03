"use client";

import { ANNUAL_PRICING, type BillingInterval } from "@/lib/tiers";

export default function BillingIntervalToggle({
  interval,
  onChange,
}: {
  interval: BillingInterval;
  onChange: (next: BillingInterval) => void;
}) {
  return (
    <div className="mb-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Billing interval">
        <button
          type="button"
          className={interval === "month" ? "btn-primary" : "btn-secondary"}
          aria-pressed={interval === "month"}
          onClick={() => onChange("month")}
        >
          Monthly
        </button>
        <button
          type="button"
          className={interval === "year" ? "btn-primary" : "btn-secondary"}
          aria-pressed={interval === "year"}
          onClick={() => onChange("year")}
        >
          Annual · {ANNUAL_PRICING.monthsFree} months included
        </button>
      </div>
      <p className="mt-3 max-w-xl text-[0.75rem] font-light leading-relaxed text-[rgba(255,235,228,0.72)]">
        {ANNUAL_PRICING.summary}
      </p>
    </div>
  );
}
