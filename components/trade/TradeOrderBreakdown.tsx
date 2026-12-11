import { formatPriceCents } from "@/lib/format";
import { CONCIERGE_FEE_LABEL, TRADE_COMMISSION_PERCENT } from "@/lib/trade-program";

export function TradeOrderBreakdown({
  listPriceCents,
  tradeDiscountCents,
  tradePriceCents,
  conciergeFeeCents,
  shippingCents,
  insuranceCents = 0,
  sellerNetCents,
  totalCents,
  shippingNote,
}: {
  listPriceCents: number;
  tradeDiscountCents: number;
  tradePriceCents: number;
  conciergeFeeCents: number;
  shippingCents: number;
  insuranceCents?: number;
  sellerNetCents: number;
  totalCents: number;
  shippingNote?: string;
}) {
  const row = "flex justify-between gap-4 text-[0.85rem]";
  return (
    <dl className="space-y-2">
      <div className={row}>
        <dt className="text-[#D9A188]">List price</dt>
        <dd className="text-[#FFEBE4]">{formatPriceCents(listPriceCents)}</dd>
      </div>
      <div className={row}>
        <dt className="text-[#D9A188]">Trade discount</dt>
        <dd className="text-[#FFEBE4]">−{formatPriceCents(tradeDiscountCents)}</dd>
      </div>
      <div className={row}>
        <dt className="text-[#FFEBE4]">Trade price</dt>
        <dd className="text-[#FFFFFF]">{formatPriceCents(tradePriceCents)}</dd>
      </div>
      {conciergeFeeCents > 0 ? (
        <div className={row}>
          <dt className="text-[#D9A188]">{CONCIERGE_FEE_LABEL}</dt>
          <dd className="text-[#FFEBE4]">{formatPriceCents(conciergeFeeCents)}</dd>
        </div>
      ) : null}
      <div className={row}>
        <dt className="text-[#D9A188]">Shipping</dt>
        <dd className="text-[#FFEBE4]">{shippingNote ?? formatPriceCents(shippingCents)}</dd>
      </div>
      {insuranceCents > 0 ? (
        <div className={row}>
          <dt className="text-[#D9A188]">Shipping insurance</dt>
          <dd className="text-[#FFEBE4]">{formatPriceCents(insuranceCents)}</dd>
        </div>
      ) : null}
      <div className={`${row} border-t border-[#C78A6E] pt-2`}>
        <dt className="text-[#ECB7A9]">Seller net after {TRADE_COMMISSION_PERCENT}% commission</dt>
        <dd className="text-[#FFEBE4]">{formatPriceCents(sellerNetCents)}</dd>
      </div>
      <p className="text-[0.72rem] font-light leading-relaxed text-[#ECB7A9]">
        The seller net is the artist or gallery payout. It is not added to your total. You pay shipping.
        {conciergeFeeCents > 0 ? " The concierge fee stays with UpSycle." : ""}
      </p>
      <div className={`${row} border-t border-[#C78A6E] pt-2 font-semibold`}>
        <dt className="text-[#FFFFFF]">Total</dt>
        <dd className="text-[#C78A6E]">{formatPriceCents(totalCents)}</dd>
      </div>
    </dl>
  );
}
