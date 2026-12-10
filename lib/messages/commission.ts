import type Stripe from "stripe";

import { buyerServiceFeeCents, BUYER_FEE_LABEL } from "@/lib/buyer-fee";
import { connectTransferDecision, platformCheckoutTransfer } from "@/lib/platform-settlement";
import { logError, logInfo } from "@/lib/log";
import {
  COMMISSION_MAX_DEPOSIT_CENTS,
  COMMISSION_MIN_DEPOSIT_CENTS,
  commissionOffersEnabled,
  commissionTransferAmountCents,
} from "@/lib/messages/keys";
import { prisma } from "@/lib/prisma";
import { getSiteUrl } from "@/lib/site-url";
import { getStripeClient } from "@/lib/stripe";
import { stripeKeyMode } from "@/lib/stripe-mode";
import { sendHtmlEmail } from "@/lib/order-email";
import { tradeCheckoutExempt } from "@/lib/trade-program";

export function commissionDepositAllowed(): boolean {
  return commissionOffersEnabled();
}

export async function createCommissionOffer(input: {
  threadId: string;
  artistUserId: string;
  title: string;
  description: string;
  depositCents: number;
}): Promise<{ ok: true; url: string } | { ok: false; status: number; error: string }> {
  if (!commissionOffersEnabled()) {
    return { ok: false, status: 404, error: "Custom-work deposits are not open." };
  }
  const title = input.title.trim();
  const description = input.description.trim();
  if (title.length < 2 || title.length > 120) {
    return { ok: false, status: 400, error: "Give the commission a short title." };
  }
  if (description.length < 2 || description.length > 2000) {
    return { ok: false, status: 400, error: "Describe the commission in the offer." };
  }
  if (
    !Number.isInteger(input.depositCents) ||
    input.depositCents < COMMISSION_MIN_DEPOSIT_CENTS ||
    input.depositCents > COMMISSION_MAX_DEPOSIT_CENTS
  ) {
    return { ok: false, status: 400, error: "A deposit must be between $50 and $20,000." };
  }
  if (stripeKeyMode() !== "test") {
    return { ok: false, status: 503, error: "Commission deposits use a Stripe test key." };
  }

  const thread = await prisma.messageThread.findUnique({
    where: { id: input.threadId },
    include: {
      buyer: { select: { id: true, email: true, tradeProfile: { select: { approvalStatus: true } } } },
      sellerProfile: { select: { id: true, userId: true, stripeConnectAccountId: true, payoutsEnabled: true } },
    },
  });
  if (!thread?.sellerProfile || thread.sellerProfile.userId !== input.artistUserId) {
    return { ok: false, status: 403, error: "Only the artist on this thread can offer a deposit." };
  }
  if (thread.counterpartyUserId !== input.artistUserId) {
    return { ok: false, status: 403, error: "Only the artist on this thread can offer a deposit." };
  }

  const fee = buyerServiceFeeCents(input.depositCents, {
    tradeOrder: tradeCheckoutExempt(thread.buyer.tradeProfile),
  });
  const offer = await prisma.commissionOffer.create({
    data: {
      threadId: thread.id,
      sellerProfileId: thread.sellerProfile.id,
      buyerId: thread.buyerId,
      title,
      description,
      depositCents: input.depositCents,
      buyerFeeCents: fee,
      status: "OFFERED",
    },
  });

  const site = getSiteUrl();
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [
    {
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: input.depositCents,
        product_data: { name: title, description: description.slice(0, 400) },
      },
    },
  ];
  if (fee > 0) {
    lineItems.push({
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: fee,
        product_data: { name: BUYER_FEE_LABEL },
      },
    });
  }

  const session = await getStripeClient().checkout.sessions.create(
    {
      mode: "payment",
      customer_email: thread.buyer.email,
      line_items: lineItems,
      metadata: { kind: "commission_deposit", offerId: offer.id },
      success_url: `${site}/inbox/${thread.id}?deposit=paid`,
      cancel_url: `${site}/inbox/${thread.id}?deposit=canceled`,
      ...platformCheckoutTransfer(),
    },
    { idempotencyKey: `commission_offer_${offer.id}` },
  );

  await prisma.commissionOffer.update({
    where: { id: offer.id },
    data: { stripeCheckoutSessionId: session.id },
  });
  if (!session.url) return { ok: false, status: 502, error: "Stripe did not return a checkout link." };
  return { ok: true, url: session.url };
}

async function chargeIdFromPayment(stripePaymentId: string): Promise<string | null> {
  if (!stripePaymentId.startsWith("pi_")) return null;
  const paymentIntent = await getStripeClient().paymentIntents.retrieve(stripePaymentId);
  const latest = paymentIntent.latest_charge;
  if (!latest) return null;
  return typeof latest === "string" ? latest : latest.id;
}

export async function fulfillCommissionDeposit(input: {
  offerId: string;
  stripePaymentId: string;
  paymentStatus: string | null;
}): Promise<"paid" | "ignored" | "missing"> {
  if (input.paymentStatus !== "paid") return "ignored";
  const offer = await prisma.commissionOffer.findUnique({
    where: { id: input.offerId },
    include: {
      sellerProfile: { select: { id: true, stripeConnectAccountId: true, payoutsEnabled: true } },
      buyer: { select: { email: true } },
      thread: { include: { counterparty: { select: { email: true } } } },
    },
  });
  if (!offer) return "missing";
  if (offer.status === "PAID") return "paid";

  await prisma.commissionOffer.update({
    where: { id: offer.id },
    data: { status: "PAID", stripePaymentId: input.stripePaymentId, paidAt: new Date() },
  });

  const amount = commissionTransferAmountCents(offer.depositCents);
  const decision = connectTransferDecision({
    mode: stripeKeyMode(),
    connectAccountId: offer.sellerProfile.stripeConnectAccountId,
    payoutsEnabled: offer.sellerProfile.payoutsEnabled,
    amountCents: amount,
  });
  let transferStatus = "SKIPPED";
  let stripeTransferId: string | null = null;
  if (decision === "send" && offer.sellerProfile.stripeConnectAccountId) {
    try {
      const chargeId = await chargeIdFromPayment(input.stripePaymentId);
      if (chargeId) {
        const transfer = await getStripeClient().transfers.create(
          {
            amount,
            currency: "usd",
            destination: offer.sellerProfile.stripeConnectAccountId,
            source_transaction: chargeId,
            metadata: { offerId: offer.id, sellerProfileId: offer.sellerProfile.id },
          },
          { idempotencyKey: `connect_offer_${offer.id}` },
        );
        transferStatus = "SENT";
        stripeTransferId = transfer.id;
      }
    } catch (err) {
      logError("commission-transfer.failed", err, { offerId: offer.id });
      transferStatus = "FAILED";
    }
  } else {
    logInfo("commission-transfer.skipped", { offerId: offer.id, mode: stripeKeyMode() });
  }

  await prisma.commissionOffer.update({
    where: { id: offer.id },
    data: { transferStatus, stripeTransferId },
  });

  const subject = `Deposit received — ${offer.title}`;
  const text = `The deposit for “${offer.title}” was paid on UpSycle. The conversation stays in your thread.`;
  for (const to of [offer.buyer.email, offer.thread.counterparty.email]) {
    await sendHtmlEmail({
      to,
      subject,
      text,
      html: `<p style="font-family:Georgia,serif;color:#FFEBE4;background:#000000;">${text}</p>`,
      from: process.env.SES_FROM_EMAIL?.trim() ?? "",
    });
  }
  return "paid";
}
