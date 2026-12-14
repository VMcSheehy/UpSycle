import { Prisma } from "@prisma/client";

import { attributionJson } from "@/lib/attribution";
import { stockDecrementWhere, type CheckoutStore, type CheckoutTx } from "@/lib/checkout-fulfillment";
import { prisma } from "@/lib/prisma";

export function createPrismaCheckoutStore(pendingCheckoutId: string): CheckoutStore {
  return {
    findOrderByStripePaymentId(stripePaymentId) {
      return prisma.order.findUnique({ where: { stripePaymentId }, select: { id: true } });
    },
    withPaymentLock(stripePaymentId, fn) {
      return prisma.$transaction(async (tx) => {
        // Serializes webhook retries for this charge. The unique index on
        // Order.stripePaymentId is the backstop if two locks ever miss.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${stripePaymentId})::bigint)`;
        const checkoutTx: CheckoutTx = {
          findOrderByStripePaymentId(id) {
            return tx.order.findUnique({ where: { stripePaymentId: id }, select: { id: true } });
          },
          async decrementIfAvailable(productId, quantity) {
            const result = await tx.product.updateMany({
              where: stockDecrementWhere(productId, quantity),
              data: { inventoryCount: { decrement: quantity } },
            });
            if (result.count !== 1) return false;
            await tx.product.updateMany({
              where: { id: productId, inventoryCount: 0, soldAt: null },
              data: { soldAt: new Date() },
            });
            return true;
          },
          createOrder(input) {
            const attribution = attributionJson(input.attribution ?? null);
            return tx.order.create({
              data: {
                buyerId: input.buyerId,
                shippingAddressId: input.shippingAddressId,
                totalAmountCents: input.totalAmountCents,
                buyerServiceFeeCents: input.buyerServiceFeeCents,
                tradeOrder: input.tradeOrder === true,
                conciergeProjectId: input.conciergeProjectId || null,
                conciergeFeeCents: input.conciergeFeeCents ?? 0,
                stripePaymentId: input.stripePaymentId,
                ...(attribution ? { attribution: JSON.parse(JSON.stringify(attribution)) as Prisma.InputJsonValue } : {}),
                items: {
                  create: input.lines.map((line) => ({
                    productId: line.productId,
                    sellerProfileId: line.sellerProfileId,
                    quantity: line.quantity,
                    unitPriceCents: line.unitPriceCents,
                    listUnitPriceCents: line.listUnitPriceCents ?? line.unitPriceCents,
                    commissionCents: line.commissionCents ?? 0,
                    tradeDiscountPercent: line.tradeDiscountPercent ?? 0,
                    shippingCostCents: line.shippingCostCents,
                    fulfillmentMethod: line.fulfillmentMethod,
                    artistCreditName: line.artistCreditName || null,
                    galleryCreditName: line.galleryCreditName || null,
                  })),
                },
              },
              select: { id: true },
            });
          },
          async savePending(patch) {
            await tx.pendingCheckout.update({ where: { id: pendingCheckoutId }, data: patch });
          },
        };
        return fn(checkoutTx);
      });
    },
  };
}
