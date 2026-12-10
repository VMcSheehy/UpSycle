import type { Metadata } from "next";

import QuoteAmountForm from "@/components/shipping/QuoteAmountForm";
import { formatPriceCents } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Delivery quotes — Admin" };
export const dynamic = "force-dynamic";

export default async function AdminQuotesPage() {
  const quotes = await prisma.shippingQuoteRequest.findMany({
    where: { status: { in: ["REQUESTED", "QUOTED"] } },
    include: {
      product: { select: { title: true } },
      sellerProfile: { select: { slug: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div>
      <h1 className="mb-2 font-serif text-3xl text-[var(--cream)]">Delivery quotes</h1>
      <p className="mb-8 max-w-2xl text-[0.9rem] text-[var(--muted2)]">
        Enter a white-glove amount when the seller has not. The buyer pays it before the work ships.
      </p>
      {quotes.length === 0 ? (
        <p className="text-[var(--muted2)]">No open delivery quotes.</p>
      ) : (
        <div className="space-y-4">
          {quotes.map((quote) => (
            <article key={quote.id} className="border border-[#ECB7A9] bg-[#FFEBE4] p-5 text-[#000000]">
              <h2 className="font-serif text-xl">{quote.product.title}</h2>
              <p className="mt-1 text-[0.8rem] text-[#C78A6E]">{quote.sellerProfile.slug}</p>
              <p className="mt-2 text-[0.85rem]">
                {quote.buyerName} · {quote.buyerEmail} · ZIP {quote.postalCode}
              </p>
              {quote.message ? <p className="mt-2 text-[0.85rem]">{quote.message}</p> : null}
              <p className="mt-2 text-[0.75rem] uppercase tracking-[0.12em]">
                {quote.status}
                {quote.quotedAmountCents ? ` · ${formatPriceCents(quote.quotedAmountCents)}` : ""}
              </p>
              <QuoteAmountForm quoteId={quote.id} currentCents={quote.quotedAmountCents} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
