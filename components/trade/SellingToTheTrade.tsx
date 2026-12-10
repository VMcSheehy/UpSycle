import Link from "next/link";

import { TRADE_DISCLOSURE_ACK, sellingToTheTradeParagraphs } from "@/lib/trade-disclosure";

/** Full explanation used on the plans page and seller FAQ anchor. */
export default function SellingToTheTrade() {
  const [who, commission, example] = sellingToTheTradeParagraphs();
  return (
    <section id="selling-to-the-trade" className="bg-[#000000] px-6 py-16 text-[#FFEBE4] md:px-14">
      <div className="sec-max max-w-3xl">
        <p className="text-[0.65rem] uppercase tracking-[0.2em] text-[#C78A6E]">For artists and galleries</p>
        <h2 className="mt-3 font-serif text-4xl text-[#FFFFFF]">Selling to the trade</h2>
        <div className="mt-6 space-y-4 text-[0.95rem] font-light leading-relaxed text-[#ECB7A9]">
          <p>{who}</p>
          <p>{commission}</p>
          <p className="border border-[#C78A6E] bg-[#000000] p-4 text-[#FFEBE4]">{example}</p>
          <p>Before your first listing goes live, you confirm: {TRADE_DISCLOSURE_ACK}.</p>
        </div>
        <p className="mt-6 text-sm">
          <Link href="/trade" className="text-[#D9A188] underline">
            How the Trade program works for designers
          </Link>
        </p>
      </div>
    </section>
  );
}
