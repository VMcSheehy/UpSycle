import { attributionFromUnknown } from "@/lib/attribution";
import { attachOrderShipments } from "@/lib/order-shipments";
import { createPrismaCheckoutStore } from "@/lib/prisma-checkout-store";
import { fulfillPaidCart } from "@/lib/checkout-fulfillment";
import { ensureOrderThreads } from "@/lib/messages/threads";
import { sendOrderEmail } from "@/lib/order-email";
import { notifySellersOfTradeOrder } from "@/lib/seller-trade-email";
import { prisma } from "@/lib/prisma";
import { parseStoredCartLines } from "@/lib/stored-cart";
import { breakdownFromLines } from "@/lib/trade-pricing";

/**
 * Records a paid order without calling Stripe. Used when DEMO_MODE is on and
 * no usable test key is configured. The receipt email is logged, not sent.
 */
export async function fulfillDemoCheckout(pendingId: string): Promise<string | null> {
  const pending = await prisma.pendingCheckout.findUnique({ where: { id: pendingId } });
  if (!pending) return null;

  const stripePaymentId = `demo_${pending.id}`;
  const result = await fulfillPaidCart({
    paymentStatus: "paid",
    amountTotal: pending.totalAmountCents,
    stripePaymentId,
    pending: {
      buyerId: pending.buyerId,
      shippingAddressId: pending.shippingAddressId,
      totalAmountCents: pending.totalAmountCents,
      buyerServiceFeeCents: pending.buyerServiceFeeCents,
      tradeOrder: pending.tradeOrder,
      conciergeProjectId: pending.conciergeProjectId,
      conciergeFeeCents: pending.conciergeFeeCents,
      lines: parseStoredCartLines(pending.linesJson),
      status: pending.status,
      stripePaymentId: pending.stripePaymentId,
      refundDueCents: pending.refundDueCents,
      refundedAmountCents: pending.refundedAmountCents,
      attribution: attributionFromUnknown(pending.attribution),
    },
    store: createPrismaCheckoutStore(pending.id),
    refund: async () => {},
    savePending: async (patch) => {
      await prisma.pendingCheckout.update({ where: { id: pending.id }, data: patch });
    },
  });

  if ((result.outcome !== "fulfilled" && result.outcome !== "duplicate") || !result.orderId) {
    return null;
  }

  await prisma.order.update({
    where: { id: result.orderId },
    data: { cardLast4: "4242" },
  });
  await attachOrderShipments(result.orderId, pending.shipmentsJson);

  const order = await prisma.order.findUnique({
    where: { id: result.orderId },
    include: {
      buyer: { select: { email: true } },
      items: { include: { product: { select: { title: true } } } },
    },
  });
  if (order) {
    const itemSubtotalCents = order.items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
    const shippingCents = order.items.reduce((sum, item) => sum + item.shippingCostCents, 0);
    await notifySellersOfTradeOrder(order.id);
    await sendOrderEmail({
      to: order.buyer.email,
      kind: "placed",
      orderId: order.id,
      buyerServiceFeeCents: order.buyerServiceFeeCents,
      itemSubtotalCents,
      shippingCents,
      totalAmountCents: order.totalAmountCents,
      pieceNames: order.items.map((item) => {
        const title = item.product?.title ?? "Piece";
        if (item.artistCreditName && item.galleryCreditName) {
          return `${title} — ${item.artistCreditName}, represented by ${item.galleryCreditName}`;
        }
        return title;
      }),
      tradeBreakdown: order.tradeOrder
        ? breakdownFromLines({
            tradeOrder: true,
            conciergeFeeCents: order.conciergeFeeCents,
            buyerServiceFeeCents: order.buyerServiceFeeCents,
            lines: order.items,
          })
        : null,
    });
  }

  await ensureOrderThreads(result.orderId);
  return result.orderId;
}
