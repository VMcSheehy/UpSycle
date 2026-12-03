"use client";

import { useState } from "react";
import Link from "next/link";
import BillingIntervalToggle from "@/components/billing/BillingIntervalToggle";
import {
  COMPARISON_ROWS,
  SELLER_PLANS,
  TRIAL_DAYS,
  formatTierPrice,
  priceCentsForInterval,
  sellerApplyHref,
  type BillingInterval,
} from "@/lib/tiers";

export default function PlanPricing() {
  const [interval, setInterval] = useState<BillingInterval>("month");
  const cadence = interval === "year" ? "/yr" : "/mo";

  return (
    <>
      <section id="plans" className="px-6 pb-16 md:px-14">
        <div className="sec-max">
          <BillingIntervalToggle interval={interval} onChange={setInterval} />
          <div className="grid grid-cols-1 items-stretch gap-8 pt-3 lg:grid-cols-3 lg:gap-[22px]">
            {SELLER_PLANS.map((plan) => (
              <article
                key={plan.id}
                className={`relative flex flex-col px-6 pt-7 pb-6 ${
                  plan.popular
                    ? "border-2 border-[#C78A6E] bg-[linear-gradient(180deg,rgba(199,138,110,0.14)_0%,rgba(0,0,0,0)_42%)]"
                    : "border border-[rgba(199,138,110,0.4)] bg-[#000000]"
                }`}
              >
                {plan.popular && (
                  <div className="absolute top-[-12px] left-1/2 -translate-x-1/2 bg-[linear-gradient(145deg,#C78A6E_0%,#D9A188_32%,#ECB7A9_58%,#D9A188_82%,#C78A6E_100%)] px-3 py-[5px] text-[0.55rem] font-bold tracking-[0.14em] whitespace-nowrap text-[#000000] uppercase">
                    Most popular
                  </div>
                )}
                <div>
                  <span className="inline-flex bg-[linear-gradient(145deg,#C78A6E_0%,#D9A188_32%,#ECB7A9_58%,#D9A188_82%,#C78A6E_100%)] px-2.5 py-1 text-[0.55rem] font-bold tracking-[0.14em] text-[#000000] uppercase">
                    {plan.name}
                  </span>
                </div>
                <h3 className="mt-3 font-serif text-[2rem] font-normal leading-none text-[#FFEBE4]">
                  {plan.tierLabel}
                </h3>
                <p className="mt-2 mb-4 min-h-0 text-[0.72rem] leading-snug text-[rgba(255,235,228,0.72)] lg:min-h-[3.1em]">
                  {plan.audience}
                </p>
                <div className="font-serif text-[2.6rem] leading-none font-normal text-[#FFEBE4]">
                  {formatTierPrice(priceCentsForInterval(plan.id, interval))}
                  <span className="ml-1 font-sans text-[0.95rem] text-[rgba(255,235,228,0.72)]">{cadence}</span>
                </div>
                <ul className="mt-5 mb-6 flex flex-1 list-none flex-col gap-[9px]">
                  {plan.highlights.map((item) => (
                    <li
                      key={item}
                      className="relative pl-[18px] text-[0.8rem] leading-snug text-[#FFEBE4] before:absolute before:top-[0.45em] before:left-0 before:h-[7px] before:w-[7px] before:bg-[#C78A6E]"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
                <Link
                  href={sellerApplyHref(plan.id, interval)}
                  className={`${plan.popular ? "btn-primary" : "btn-secondary"} w-full text-center`}
                >
                  Apply with this plan
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="compare" className="px-6 pb-16 md:px-14">
        <div className="sec-max">
          <div className="eyebrow">Compare</div>
          <h2 className="sec-title">What&rsquo;s included</h2>
          <p className="mb-4 text-[0.8rem] text-[rgba(255,235,228,0.72)] sm:hidden">
            Swipe sideways to compare plans.
          </p>
          <div className="overflow-x-auto border border-[rgba(199,138,110,0.4)]">
            <table className="w-full min-w-[720px] border-collapse text-left text-[0.82rem]">
              <caption className="sr-only">Seller plan comparison</caption>
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="sticky left-0 bg-[rgba(255,235,228,0.05)] px-4 py-3 text-[0.62rem] font-semibold tracking-[0.14em] text-[#C78A6E] uppercase"
                  >
                    Feature
                  </th>
                  {SELLER_PLANS.map((plan) => (
                    <th
                      key={plan.id}
                      scope="col"
                      className={`px-4 py-3 text-[0.62rem] font-semibold tracking-[0.14em] text-[#C78A6E] uppercase ${
                        plan.popular ? "bg-[rgba(199,138,110,0.1)]" : "bg-[rgba(255,235,228,0.05)]"
                      }`}
                    >
                      {plan.tierLabel} · {plan.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-[rgba(199,138,110,0.4)]">
                  <th
                    scope="row"
                    className="sticky left-0 bg-[#000000] px-4 py-3 font-normal text-[rgba(255,235,228,0.72)]"
                  >
                    {interval === "year" ? "Annual price" : "Monthly price"}
                  </th>
                  {SELLER_PLANS.map((plan) => (
                    <td
                      key={plan.id}
                      className={`px-4 py-3 text-[#FFEBE4] ${plan.popular ? "bg-[rgba(199,138,110,0.1)]" : ""}`}
                    >
                      {formatTierPrice(priceCentsForInterval(plan.id, interval))}
                      {cadence}
                    </td>
                  ))}
                </tr>
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.key} className="border-t border-[rgba(199,138,110,0.4)]">
                    <th
                      scope="row"
                      className="sticky left-0 bg-[#000000] px-4 py-3 font-normal text-[rgba(255,235,228,0.72)]"
                    >
                      {row.label}
                    </th>
                    {SELLER_PLANS.map((plan) => (
                      <td
                        key={plan.id}
                        className={`px-4 py-3 text-[#FFEBE4] ${plan.popular ? "bg-[rgba(199,138,110,0.1)]" : ""}`}
                      >
                        {plan.comparison[row.key]}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="border-t border-[rgba(199,138,110,0.4)]">
                  <th
                    scope="row"
                    className="sticky left-0 bg-[#000000] px-4 py-3 font-normal text-[rgba(255,235,228,0.72)]"
                  >
                    Free trial
                  </th>
                  {SELLER_PLANS.map((plan) => (
                    <td
                      key={plan.id}
                      className={`px-4 py-3 text-[#FFEBE4] ${plan.popular ? "bg-[rgba(199,138,110,0.1)]" : ""}`}
                    >
                      {TRIAL_DAYS} days
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}
