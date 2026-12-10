import type { Metadata } from "next";
import Link from "next/link";

import QuoteAmountForm from "@/components/shipping/QuoteAmountForm";
import { formatPriceCents } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireSellerPageAuth, sellerAuthFailureMessage } from "@/lib/seller-auth";

export const metadata: Metadata = { title: "Delivery quotes — UpSycle Market" };
export const dynamic = "force-dynamic";

export default async function SellerQuotesPage() {
  const auth = await requireSellerPageAuth("/sell/quotes");
  if (!auth.ok) {
    return <p className="text-[var(--muted2)]">{sellerAuthFailureMessage(auth.failure)}</p>;
  }

  const quotes = await prisma.shippingQuoteRequest.findMany({
    where: { sellerProfileId: auth.seller.sellerProfileId },
    include: { product: { select: { title: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div>
      <div className="eyebrow before:hidden">Shipping</div>
      <h1 className="sec-title">Delivery quotes</h1>
      <p className="mb-8 max-w-xl text-[0.9rem] text-[var(--muted2)]">
        Enter the white-glove amount. The buyer pays it at checkout before the work ships. Labels for other orders are still bought through UpSycle.
      </p>
      {quotes.length === 0 ? (
        <p className="text-[0.9rem] text-[var(--muted2)]">No delivery quotes yet.</p>
      ) : (
        <div className="space-y-4">
          {quotes.map((quote) => (
            <article key={quote.id} className="border border-[#ECB7A9] bg-[#FFEBE4] p-5 text-[#000000]">
              <h2 className="font-serif text-xl">{quote.product.title}</h2>
              <p className="mt-2 text-[0.85rem]">
                {quote.buyerName} · {quote.buyerEmail} · ZIP {quote.postalCode}
              </p>
              {quote.message ? <p className="mt-2 text-[0.85rem]">{quote.message}</p> : null}
              <p className="mt-2 text-[0.75rem] uppercase tracking-[0.12em] text-[#C78A6E]">
                {quote.status}
                {quote.quotedAmountCents ? ` · ${formatPriceCents(quote.quotedAmountCents)}` : ""}
              </p>
              {quote.sellerNote ? <p className="mt-2 text-[0.85rem]">{quote.sellerNote}</p> : null}
              {quote.status !== "PAID" ? <QuoteAmountForm quoteId={quote.id} currentCents={quote.quotedAmountCents} /> : null}
            </article>
          ))}
        </div>
      )}
      <p className="mt-8">
        <Link href="/sell/sales" className="text-[var(--rg-light)] underline">
          Back to sales
        </Link>
      </p>
    </div>
  );
}
