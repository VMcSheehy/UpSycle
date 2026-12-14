import { prisma } from "@/lib/prisma";
import { getStripeClient } from "@/lib/stripe";
import { logError } from "@/lib/log";
import { notifySellersOfTradeOrder } from "@/lib/seller-trade-email";
import { tradeHoldExpiresAt } from "@/lib/trade-program";

const HELD_SHIP_MESSAGE =
  "This trade order is in the 7-day approval period. The card is charged in full, including shipping, before the work ships.";

export async function tradeHoldShipBlock(orderId: string): Promise<string | null> {
  const hold = await prisma.tradeApprovalHold.findUnique({ where: { orderId }, select: { status: true } });
  if (hold?.status === "HELD") return HELD_SHIP_MESSAGE;
  return null;
}

export async function recordTradeApprovalHold(input: {
  orderId: string;
  buyerId: string;
  paymentIntentId: string;
  amountCents: number;
  shippingCents: number;
  captured?: boolean;
  now?: Date;
}): Promise<void> {
  const trade = await prisma.tradeProfile.findUnique({ where: { userId: input.buyerId }, select: { id: true } });
  if (!trade) return;
  const now = input.now ?? new Date();
  await prisma.tradeApprovalHold.upsert({
    where: { stripePaymentIntentId: input.paymentIntentId },
    create: {
      orderId: input.orderId,
      tradeProfileId: trade.id,
      stripePaymentIntentId: input.paymentIntentId,
      amountCents: input.amountCents,
      shippingCents: input.shippingCents,
      status: input.captured ? "CAPTURED" : "HELD",
      expiresAt: tradeHoldExpiresAt(now),
      ...(input.captured ? { capturedAt: now } : {}),
    },
    update: input.captured ? { status: "CAPTURED", capturedAt: now } : {},
  });
}

async function restoreHeldOrder(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: { select: { id: true, productId: true, quantity: true, shippingStatus: true } } },
  });
  if (!order) return;
  await prisma.$transaction(async (tx) => {
    for (const item of order.items) {
      if (item.shippingStatus === "CANCELLED") continue;
      await tx.product.update({
        where: { id: item.productId },
        data: { inventoryCount: { increment: item.quantity }, soldAt: null },
      });
      await tx.orderItem.update({ where: { id: item.id }, data: { shippingStatus: "CANCELLED" } });
    }
    await tx.order.update({ where: { id: orderId }, data: { shippingStatus: "CANCELLED" } });
  });
}

export async function captureTradeHold(id: string): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const hold = await prisma.tradeApprovalHold.findUnique({ where: { id } });
  if (!hold) return { ok: false, status: 404, error: "That approval hold was not found." };
  if (hold.status === "CAPTURED") return { ok: true };
  if (hold.status !== "HELD") return { ok: false, status: 409, error: "That hold has already been released." };
  const stripe = getStripeClient();
  const paymentIntent = await stripe.paymentIntents.retrieve(hold.stripePaymentIntentId);
  if (paymentIntent.status === "requires_capture") {
    await stripe.paymentIntents.capture(hold.stripePaymentIntentId);
  } else if (paymentIntent.status !== "succeeded") {
    return { ok: false, status: 409, error: "The card hold can no longer be captured." };
  }
  await prisma.tradeApprovalHold.update({
    where: { id: hold.id },
    data: { status: "CAPTURED", capturedAt: new Date() },
  });
  await notifySellersOfTradeOrder(hold.orderId).catch((err) => logError("trade-hold.notify", err, { orderId: hold.orderId }));
  return { ok: true };
}

export async function releaseTradeHold(id: string): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const hold = await prisma.tradeApprovalHold.findUnique({ where: { id } });
  if (!hold) return { ok: false, status: 404, error: "That approval hold was not found." };
  if (hold.status === "RELEASED") return { ok: true };
  if (hold.status === "CAPTURED") return { ok: false, status: 409, error: "That charge was already captured." };
  const stripe = getStripeClient();
  const paymentIntent = await stripe.paymentIntents.retrieve(hold.stripePaymentIntentId);
  if (paymentIntent.status === "requires_capture") {
    await stripe.paymentIntents.cancel(hold.stripePaymentIntentId);
  } else if (paymentIntent.status === "succeeded") {
    return { ok: false, status: 409, error: "That charge was already captured." };
  } else if (paymentIntent.status !== "canceled") {
    return { ok: false, status: 409, error: "The card hold can no longer be released." };
  }
  await restoreHeldOrder(hold.orderId);
  await prisma.tradeApprovalHold.update({
    where: { id: hold.id },
    data: { status: "RELEASED", releasedAt: new Date() },
  });
  return { ok: true };
}

export async function releaseExpiredTradeHolds(now = new Date()): Promise<number> {
  const due = await prisma.tradeApprovalHold.findMany({
    where: { status: "HELD", expiresAt: { lte: now } },
    select: { id: true },
  });
  let released = 0;
  for (const hold of due) {
    const result = await releaseTradeHold(hold.id);
    if (result.ok) released += 1;
  }
  return released;
}
