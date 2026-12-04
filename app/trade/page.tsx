import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Trade — UpSycle Market",
  description: "A Trade entrance for designers and studios. The Trade program is not open yet.",
};

export default function TradePage() {
  return (
    <section className="bg-[#000000] px-6 py-32 text-[#FFEBE4] md:px-14">
      <div className="sec-max max-w-2xl">
        <p className="text-[0.65rem] uppercase tracking-[0.2em] text-[#C78A6E]">Designers</p>
        <h1 className="sec-title">Trade</h1>
        <p className="mb-8 text-[0.95rem] font-light leading-loose text-[#ECB7A9]">
          Trade is the entrance for designers and studios who buy art for projects. The program is
          not open yet. Leave your interest with the market and we will write when it is.
        </p>
        <Link href="/contact" className="bg-[#C78A6E] px-5 py-3 text-[0.68rem] uppercase tracking-[0.16em] text-[#000000] no-underline">
          Contact the market
        </Link>
      </div>
    </section>
  );
}
