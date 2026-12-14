import type Stripe from "stripe";

import { connectTransferDecision, connectTransfersBySeller } from "@/lib/platform-settlement";
import { sellerDeliveryConfirmed } from "@/lib/shipping";
import { prisma } from "@/lib/prisma";
import { getStripeClient } from "@/lib/stripe";
import { connectMutationsAllowed, stripeKeyMode } from "@/lib/stripe-mode";
import { logInfo } from "@/lib/log";

function chargeIdFromPaymentIntent(paymentIntent: Stripe.PaymentIntent): string | null {
  const latest = paymentIntent.latest_charge;
  if (!latest) return null;
  return typeof latest === "string" ? latest : latest.id;
}

/**
 * Sends one transfer per seller for the item price only.
 * A second delivery of the same order does not transfer again.
 * Live keys, a turned-off Connect flag, and missing payout accounts are recorded as skipped.
 */
export async function sendConnectTransfersForOrder(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        select: {
          sellerProfileId: true,
          unitPriceCents: true,
          quantity: true,
          commissionCents: true,
          shippingStatus: true,
        },
      },
    },
  });
  if (!order?.stripePaymentId) return;

  const connectOn = connectMutationsAllowed();
  const mode = connectOn ? "test" : stripeKeyMode() === "live" ? "live" : "missing";
  const transfers = connectTransfersBySeller(order.items);
  const sellers = await prisma.sellerProfile.findMany({
    where: { id: { in: transfers.map((transfer) => transfer.sellerProfileId) } },
    select: { id: true, stripeConnectAccountId: true, payoutsEnabled: true },
  });
  const byId = new Map(sellers.map((seller) => [seller.id, seller]));

  let chargeId: string | null = null;
  if (connectOn && order.stripePaymentId.startsWith("pi_")) {
    const paymentIntent = await getStripeClient().paymentIntents.retrieve(order.stripePaymentId);
    chargeId = chargeIdFromPaymentIntent(paymentIntent);
  }

  for (const transfer of transfers) {
    const existing = await prisma.connectTransfer.findUnique({
      where: { orderId_sellerProfileId: { orderId, sellerProfileId: transfer.sellerProfileId } },
    });
    if (existing?.status === "SENT" || existing?.status === "SKIPPED") continue;

    if (!sellerDeliveryConfirmed(order.items, transfer.sellerProfileId)) continue;

    const seller = byId.get(transfer.sellerProfileId);
    const decision = connectTransferDecision({
      mode,
      connectAccountId: seller?.stripeConnectAccountId ?? null,
      payoutsEnabled: seller?.payoutsEnabled === true,
      amountCents: transfer.amountCents,
    });

    if (decision !== "send" || !chargeId || !seller?.stripeConnectAccountId) {
      logInfo("connect-transfer.skipped", { orderId, sellerProfileId: transfer.sellerProfileId, mode });
      await prisma.connectTransfer.upsert({
        where: { orderId_sellerProfileId: { orderId, sellerProfileId: transfer.sellerProfileId } },
        create: {
          orderId,
          sellerProfileId: transfer.sellerProfileId,
          amountCents: transfer.amountCents,
          status: "SKIPPED",
        },
        update: { status: "SKIPPED", amountCents: transfer.amountCents },
      });
      continue;
    }

    const created = await getStripeClient().transfers.create(
      {
        amount: transfer.amountCents,
        currency: "usd",
        destination: seller.stripeConnectAccountId,
        source_transaction: chargeId,
        metadata: { orderId, sellerProfileId: transfer.sellerProfileId },
      },
      { idempotencyKey: `connect_${orderId}_${transfer.sellerProfileId}` },
    );

    await prisma.connectTransfer.upsert({
      where: { orderId_sellerProfileId: { orderId, sellerProfileId: transfer.sellerProfileId } },
      create: {
        orderId,
        sellerProfileId: transfer.sellerProfileId,
        amountCents: transfer.amountCents,
        stripeTransferId: created.id,
        status: "SENT",
      },
      update: { status: "SENT", stripeTransferId: created.id, amountCents: transfer.amountCents },
    });
  }
}
