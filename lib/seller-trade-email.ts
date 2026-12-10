import { sellerTradeOrderEmail } from "@/lib/order-email-content";
import { sendTextEmail } from "@/lib/order-email";
import { prisma } from "@/lib/prisma";
import { logError } from "@/lib/log";

/** One confirmation per seller on a trade order, with the discount and commission labeled. */
export async function notifySellersOfTradeOrder(orderId: string): Promise<void> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        tradeOrder: true,
        items: {
          select: {
            listUnitPriceCents: true,
            unitPriceCents: true,
            quantity: true,
            commissionCents: true,
            tradeDiscountPercent: true,
            shippingCostCents: true,
            sellerProfileId: true,
            product: { select: { title: true } },
            sellerProfile: { select: { user: { select: { email: true } } } },
          },
        },
      },
    });
    if (!order?.tradeOrder) return;

    const grouped = new Map<string, { email: string; lines: Parameters<typeof sellerTradeOrderEmail>[0]["lines"] }>();
    for (const item of order.items) {
      const email = item.sellerProfile.user.email;
      const current = grouped.get(item.sellerProfileId) ?? { email, lines: [] };
      const listPriceCents = item.listUnitPriceCents * item.quantity;
      const tradePriceCents = item.unitPriceCents * item.quantity;
      current.lines.push({
        title: item.product?.title ?? "Piece",
        listPriceCents,
        tradeDiscountPercent: item.tradeDiscountPercent,
        tradeDiscountCents: listPriceCents - tradePriceCents,
        tradePriceCents,
        commissionCents: item.commissionCents,
        sellerNetCents: tradePriceCents - item.commissionCents,
        shippingCents: item.shippingCostCents,
      });
      grouped.set(item.sellerProfileId, current);
    }

    for (const seller of grouped.values()) {
      const content = sellerTradeOrderEmail({ orderId: order.id, lines: seller.lines });
      await sendTextEmail({ to: seller.email, subject: content.subject, text: content.text });
    }
  } catch (err) {
    logError("order-email.seller-trade", err, { orderId });
  }
}
