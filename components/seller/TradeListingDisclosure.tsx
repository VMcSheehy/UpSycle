"use client";

import Link from "next/link";

import { dollarsToCents } from "@/lib/format";
import {
  TRADE_COMMISSION_PERCENT,
  TRADE_DISCOUNT_DEFAULT_PERCENT,
  TRADE_DISCOUNT_MAX_PERCENT,
  TRADE_DISCOUNT_MIN_PERCENT,
} from "@/lib/trade-program";
import { TRADE_DISCLOSURE_PATH, tradeListingExample } from "@/lib/trade-disclosure";

export default function TradeListingDisclosure({
  priceDollars,
  discountPercent,
  enabled,
}: {
  priceDollars: string;
  discountPercent: string;
  enabled: boolean;
}) {
  const typed = dollarsToCents(priceDollars || "0");
  const usingExample = !Number.isInteger(typed) || typed <= 0;
  const percent = Number.parseInt(discountPercent, 10);
  const example = tradeListingExample({
    listPriceCents: usingExample ? 200_000 : typed,
    discountPercent: Number.isInteger(percent) ? percent : TRADE_DISCOUNT_DEFAULT_PERCENT,
    enabled,
  });

  return (
    <div className="mt-4 border border-[#C78A6E] bg-[#000000] p-4 text-[#FFEBE4]">
      <h3 className="font-serif text-xl text-[#FFFFFF]">Selling to the trade</h3>
      <p className="mt-3 text-[0.85rem] font-light leading-relaxed text-[#ECB7A9]">
        Approved interior designers and trade members (the Trade program) buy at the trade price. That
        is your list price minus the trade discount you choose here, {TRADE_DISCOUNT_MIN_PERCENT}–
        {TRADE_DISCOUNT_MAX_PERCENT}%, default {TRADE_DISCOUNT_DEFAULT_PERCENT}%. On trade orders only,
        UpSycle keeps {TRADE_COMMISSION_PERCENT}% of the trade price as a commission, taken from your
        payout. Regular sales have 0% commission. You can turn trade pricing off for this piece. The
        buyer pays shipping.
      </p>
      <p className="mt-3 text-[0.65rem] uppercase tracking-[0.14em] text-[#D9A188]">
        {usingExample ? "Example" : "This listing"}
      </p>
      <p className="mt-1 text-[0.9rem] leading-relaxed text-[#FFFFFF]">{example.summary}</p>
      <p className="mt-3 text-[0.78rem]">
        <Link href={TRADE_DISCLOSURE_PATH} className="text-[#D9A188] underline">
          Full explanation
        </Link>
      </p>
    </div>
  );
}
