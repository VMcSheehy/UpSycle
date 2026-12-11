import type { Metadata } from "next";
import Link from "next/link";

import TradeProCheckoutButton from "@/components/trade/TradeProCheckoutButton";

import { formatTierPrice } from "@/lib/tiers";
import {
  CONCIERGE_FEE_PERCENT,
  FOUNDING_TRADE_PRO_MONTHS,
  TRADE_COMMISSION_PERCENT,
  TRADE_DISCOUNT_DEFAULT_PERCENT,
  TRADE_DISCOUNT_MAX_PERCENT,
  TRADE_DISCOUNT_MIN_PERCENT,
  TRADE_PRO_ANNUAL_CENTS,
  TRADE_PRO_PAYMENT_TERMS,
  TRADE_PRO_SPEND_WAIVER_CENTS,
} from "@/lib/trade-program";

export const metadata: Metadata = {
  title: "UpSycle Trade — Interior Designers",
  description: "A free trade account for interior designers, with trade pricing and Trade Pro.",
};

export default function TradePage() {
  return (
    <section className="bg-[#000000] px-6 pt-36 pb-24 text-[#FFEBE4] md:px-14">
      <div className="sec-max max-w-3xl">
        <p className="text-[0.65rem] uppercase tracking-[0.2em] text-[#C78A6E]">UpSycle Trade</p>
        <h1 className="sec-title">For interior designers</h1>
        <p className="mb-8 text-[0.95rem] font-light leading-loose text-[#ECB7A9]">
          A trade account is free. Each artist or gallery sets a trade discount per listing, from{" "}
          {TRADE_DISCOUNT_MIN_PERCENT}% to {TRADE_DISCOUNT_MAX_PERCENT}%, and the default is{" "}
          {TRADE_DISCOUNT_DEFAULT_PERCENT}%. It can be turned off on a listing. Signed-in, approved trade
          accounts see the trade price. Trade orders carry no buyer service fee. UpSycle keeps{" "}
          {TRADE_COMMISSION_PERCENT}% of the trade price from the seller&apos;s payout. Regular artist and
          gallery sales stay at 0% commission. You always pay shipping.
        </p>
        <div className="border border-[#C78A6E] bg-[#000000] p-8">
          <h2 className="font-serif text-3xl text-[#FFEBE4]">Concierge projects</h2>
          <p className="mt-3 text-[0.95rem] font-light leading-relaxed text-[#ECB7A9]">
            For hospitality and commercial work, an admin can open a concierge project on your approved
            account. Attach a cart or checkout to an open project and the order adds concierge project
            services at {CONCIERGE_FEE_PERCENT}% of the trade price, before shipping. You pay that fee, and
            UpSycle keeps all of it.
          </p>
        </div>
        <div className="mt-6 border border-[#C78A6E] bg-[#000000] p-8">
          <h2 className="font-serif text-3xl text-[#FFEBE4]">Trade Pro</h2>
          <p className="mt-3 text-[0.95rem] font-light leading-relaxed text-[#ECB7A9]">
            {formatTierPrice(TRADE_PRO_ANNUAL_CENTS)} a year adds priority proposals and {TRADE_PRO_PAYMENT_TERMS}.
            It is waived once your firm has spent {formatTierPrice(TRADE_PRO_SPEND_WAIVER_CENTS)}.
            Founding designers receive Trade Pro free for the first {FOUNDING_TRADE_PRO_MONTHS} months.
            You pay the carrier&apos;s shipping rate. Payment is in full, by card, before the work ships.
            Net terms are not offered. Eligible works are held on the card for 7 days, then captured or released.
          </p>
          <TradeProCheckoutButton />
        </div>
        <div className="mt-10">
          <Link href="/signup?path=designer" className="inline-block bg-[#C78A6E] px-5 py-3 text-[0.68rem] uppercase tracking-[0.16em] text-[#000000] no-underline">
            Apply for trade
          </Link>
        </div>
      </div>
    </section>
  );
}
