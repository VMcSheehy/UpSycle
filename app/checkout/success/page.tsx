import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { isDemoMode } from "@/lib/demo-mode";
import { getStripeClient } from "@/lib/stripe";
import { BUYER_FEE_LABEL } from "@/lib/buyer-fee";
import { formatPriceCents } from "@/lib/format";
import { breakdownFromLines } from "@/lib/trade-pricing";
import { TradeOrderBreakdown } from "@/components/trade/TradeOrderBreakdown";
import ClearCartOnMount from "@/components/checkout/ClearCartOnMount";

export const dynamic = "force-dynamic";

interface SuccessPageProps {
  searchParams: Promise<{ session_id?: string; demo_order?: string }>;
}

// Order creation happens in the Stripe webhook, which may not have run yet
// when the browser lands here. "Payment received" is shown only when an
// order row exists. Otherwise the page says the payment is still being confirmed.
async function findOrderForSession(sessionId: string | undefined) {
  if (!sessionId) return null;
  try {
    const stripe = getStripeClient();
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const paymentIntentId =
      typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
    if (!paymentIntentId) return null;
    return await prisma.order.findFirst({
      where: { stripePaymentId: paymentIntentId },
      include: { items: { include: { product: { select: { title: true } } } } },
    });
  } catch (err) {
    console.error("checkout/success: could not resolve order for session", err);
    return null;
  }
}

export default async function CheckoutSuccessPage({ searchParams }: SuccessPageProps) {
  const { session_id: sessionId, demo_order: demoOrderId } = await searchParams;
  const demoOrder =
    isDemoMode() && demoOrderId
      ? await prisma.order.findUnique({
          where: { id: demoOrderId },
          include: { items: { include: { product: { select: { title: true } } } } },
        })
      : null;
  const order = demoOrder ?? (await findOrderForSession(sessionId));
  const tradeBreakdown = order?.tradeOrder
    ? breakdownFromLines({
        tradeOrder: true,
        conciergeFeeCents: order.conciergeFeeCents,
        buyerServiceFeeCents: order.buyerServiceFeeCents,
        lines: order.items,
      })
    : null;

  return (
    <section className="px-6 py-32 md:px-14">
      {order ? <ClearCartOnMount /> : null}
      <div className="mx-auto max-w-xl text-center">
        {order ? (
          <>
            <div className="eyebrow justify-center before:hidden">Thank You</div>
            <h1 className="sec-title">
              {demoOrder ? (
                <>
                  Order <em>recorded</em>
                </>
              ) : (
                <>
                  Payment <em>received</em>
                </>
              )}
            </h1>
            <p className="mb-8 text-[0.92rem] font-light leading-relaxed text-[var(--muted2)]">
              Your order has been placed. Each artist ships their own work, so you may receive separate packages.
              {demoOrder
                ? " This preview did not charge a card. The receipt was written to the server log instead of being emailed."
                : ""}
            </p>
            <div className="mb-8 border border-[var(--border)] bg-[var(--charcoal)] p-6 text-left">
              <div className="mb-4 flex justify-between text-[0.85rem]">
                <span className="text-[var(--muted)]">Order</span>
                <span className="text-[var(--cream)]">{order.id}</span>
              </div>
              <div className="divide-y divide-[var(--border)]">
                {order.items.map((item) => (
                  <div key={item.id} className="flex justify-between py-2 text-[0.85rem]">
                    <span className="text-[var(--muted2)]">
                      {item.product?.title ?? "Piece"} · Qty {item.quantity}
                    </span>
                    <span className="text-[var(--cream)]">
                      {formatPriceCents(item.unitPriceCents * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
              {tradeBreakdown ? (
                <div className="mt-4">
                  <TradeOrderBreakdown
                    listPriceCents={tradeBreakdown.listPriceCents}
                    tradeDiscountCents={tradeBreakdown.tradeDiscountCents}
                    tradePriceCents={tradeBreakdown.tradePriceCents}
                    conciergeFeeCents={tradeBreakdown.conciergeFeeCents}
                    shippingCents={tradeBreakdown.shippingCents}
                    sellerNetCents={tradeBreakdown.sellerNetCents}
                    totalCents={order.totalAmountCents}
                  />
                </div>
              ) : (
                <>
                  {order.items.some((item) => item.shippingCostCents > 0) ? (
                    <div className="mt-4 flex justify-between text-[0.85rem]">
                      <span className="text-[var(--muted)]">Shipping</span>
                      <span className="text-[var(--cream)]">
                        {formatPriceCents(order.items.reduce((sum, item) => sum + item.shippingCostCents, 0))}
                      </span>
                    </div>
                  ) : null}
                  <div className="mt-4 flex justify-between border-t border-[var(--border)] pt-4 text-[0.85rem]">
                    <span className="text-[var(--muted)]">{BUYER_FEE_LABEL}</span>
                    <span className="text-[var(--cream)]">{formatPriceCents(order.buyerServiceFeeCents)}</span>
                  </div>
                  <div className="mt-4 flex justify-between border-t border-[var(--border)] pt-4 font-semibold">
                    <span className="text-[var(--cream)]">Total</span>
                    <span className="grad-text">{formatPriceCents(order.totalAmountCents)}</span>
                  </div>
                </>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="eyebrow justify-center before:hidden">Checkout</div>
            <h1 className="sec-title">
              We&apos;re <em>confirming</em> your payment
            </h1>
            <p className="mb-8 text-[0.92rem] font-light leading-relaxed text-[var(--muted2)]">
              We don&apos;t have an order for this checkout yet. If you were charged, the order will show on
              your account once payment is confirmed. If it doesn&apos;t appear, email support@upsyclemarket.com.
            </p>
          </>
        )}

        <Link href="/browse" className="btn-primary">
          Continue Shopping
        </Link>
      </div>
    </section>
  );
}
