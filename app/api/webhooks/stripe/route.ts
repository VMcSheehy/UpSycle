// Stripe webhook endpoint — this is where an Order actually gets created.
//
// We deliberately do NOT create the Order at Checkout Session creation time
// (see app/api/checkout/route.ts): there's no "pending payment" order state
// in the schema (Order has no payment-status field, only a shipping-status
// aggregate), so the only correct moment to write Order/OrderItem rows is
// once Stripe confirms the charge actually succeeded. Until a webhook fires,
// an abandoned/failed Checkout Session simply never becomes an Order.
//
// Signature verification requires the exact raw request body (not the
// JSON-parsed body) — Next.js route handlers give you that via
// `request.text()` as long as you don't call `.json()` first.
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import type { PlacementPageType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { constructStripeEvent, getStripeClient } from "@/lib/stripe";
import { attributionFromUnknown } from "@/lib/attribution";
import { fulfillPaidCart } from "@/lib/checkout-fulfillment";
import { createPrismaCheckoutStore } from "@/lib/prisma-checkout-store";
import { fulfillPlacementSlot } from "@/lib/placement-fulfillment";
import { placementSlotPriceCents } from "@/lib/placement";
import { recordPaidPlacement } from "@/lib/placement-booking";
import { addonCycleConfig } from "@/lib/addon-cycle";
import { fourWeekWindow, isPaidPlacementTerm, weekKey, type PaidPlacementTerm } from "@/lib/placement-terms";
import { parseStoredCartLines } from "@/lib/stored-cart";
import { paymentIntentIdFromSession, refundStripePayment } from "@/lib/stripe-refund";
import { checkoutEventShouldFulfill } from "@/lib/stripe-events";
import { attachOrderShipments } from "@/lib/order-shipments";
import { cardLast4FromPaymentMethod } from "@/lib/invoice";
import { sendOrderEmail } from "@/lib/order-email";
import { notifySellersOfTradeOrder } from "@/lib/seller-trade-email";
import { logError, logWarning } from "@/lib/log";
import { getSiteUrl } from "@/lib/site-url";
import {
  applyStripeBillingSignal,
  invoiceSubscriptionId,
  isPathSubscription,
  snapshotFromSubscription,
  subscriptionAudience,
  syncPathSubscription,
} from "@/lib/stripe-subscription-sync";
import { paymentIntentIdFromCharge, paymentIntentIdFromDispute, recordOrderChargeEvent } from "@/lib/order-charge";
import { sendConnectTransfersForOrder } from "@/lib/connect-payout";
import { breakdownFromLines } from "@/lib/trade-pricing";
import { syncConnectAccount } from "@/lib/connect-account-sync";
import { ensureOrderThreads } from "@/lib/messages/threads";
import { fulfillCommissionDeposit } from "@/lib/messages/commission";
import { recordTradeApprovalHold } from "@/lib/trade-hold";

export async function POST(request: NextRequest) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing Stripe-Signature header." }, { status: 400 });
  }

  const rawBody = await request.text();

  let event: Stripe.Event;
  try {
    event = constructStripeEvent(getStripeClient(), rawBody, signature);
  } catch (err) {
    console.error("Stripe webhook signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  if (event.type === "checkout.session.expired") {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.metadata?.kind === "seller_subscription") {
      await prisma.foundingOfferClaim.updateMany({
        where: { stripeCheckoutSessionId: session.id, status: "PENDING" },
        data: { status: "RELEASED" },
      });
    }
    return NextResponse.json({ received: true });
  }

  if (
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted" ||
    event.type === "customer.subscription.trial_will_end"
  ) {
    const subscription = event.data.object as Stripe.Subscription;
    const audience = subscriptionAudience(subscription.metadata);
    if (audience === "unknown") {
      logWarning("stripe.subscription.unknown-kind", { eventId: event.id, kind: subscription.metadata?.kind ?? null });
      return NextResponse.json({ received: true, ignored: "unknown_kind" });
    }
    if (isPathSubscription(audience)) {
      const outcome = await syncPathSubscription(subscription, event.type === "customer.subscription.deleted");
      return NextResponse.json({ received: true, outcome, audience });
    }
    const snapshot = await snapshotFromSubscription(subscription, event.type === "customer.subscription.deleted");
    const outcome = await applyStripeBillingSignal(
      { kind: "subscription", eventId: event.id, snapshot },
      event.type,
    );
    if (outcome === "retry") {
      return NextResponse.json({ error: "Seller subscription is not ready to record." }, { status: 500 });
    }
    return NextResponse.json({ received: true, outcome });
  }

  if (event.type === "invoice.paid" || event.type === "invoice.payment_failed") {
    const invoice = event.data.object as Stripe.Invoice;
    const subscriptionId = invoiceSubscriptionId(invoice);
    if (!subscriptionId) return NextResponse.json({ received: true, ignored: "no_subscription" });
    const subscription = await getStripeClient().subscriptions.retrieve(subscriptionId);
    const audience = subscriptionAudience(subscription.metadata);
    if (audience === "unknown") {
      logWarning("stripe.invoice.unknown-kind", { eventId: event.id, kind: subscription.metadata?.kind ?? null });
      return NextResponse.json({ received: true, ignored: "unknown_kind" });
    }
    if (isPathSubscription(audience)) {
      const outcome = await syncPathSubscription(subscription, false);
      return NextResponse.json({ received: true, outcome, audience });
    }
    const sellerProfileId = subscription.metadata.sellerProfileId;
    if (!sellerProfileId) {
      logWarning("stripe.invoice.missing-seller", { eventId: event.id, subscriptionId });
      return NextResponse.json({ received: true, ignored: "unknown_kind" });
    }
    const outcome = await applyStripeBillingSignal(
      {
        kind: event.type === "invoice.paid" ? "invoice_paid" : "invoice_payment_failed",
        eventId: event.id,
        sellerProfileId,
      },
      event.type,
    );
    if (outcome === "retry") {
      return NextResponse.json({ error: "Seller subscription is not ready to record." }, { status: 500 });
    }
    return NextResponse.json({ received: true, outcome });
  }

  if (event.type === "charge.refunded") {
    const charge = event.data.object as Stripe.Charge;
    const outcome = await recordOrderChargeEvent({
      eventId: event.id,
      eventType: event.type,
      paymentIntentId: paymentIntentIdFromCharge(charge),
      kind: "refund",
      amountCents: charge.amount_refunded,
      at: new Date(event.created * 1000),
    });
    return NextResponse.json({ received: true, outcome });
  }

  if (event.type === "charge.dispute.created") {
    const dispute = event.data.object as Stripe.Dispute;
    const outcome = await recordOrderChargeEvent({
      eventId: event.id,
      eventType: event.type,
      paymentIntentId: paymentIntentIdFromDispute(dispute),
      kind: "dispute",
      amountCents: dispute.amount,
      disputeId: dispute.id,
      disputeStatus: dispute.status,
      detail: dispute.reason,
      at: new Date(event.created * 1000),
    });
    return NextResponse.json({ received: true, outcome });
  }

  if (event.type === "account.updated") {
    const account = event.data.object as Stripe.Account;
    await syncConnectAccount(account);
    return NextResponse.json({ received: true });
  }

  if (!checkoutEventShouldFulfill(event.type)) {
    return NextResponse.json({ received: true });
  }

  const session = event.data.object as Stripe.Checkout.Session;
  const pathKind = session.metadata?.kind;
  if (pathKind === "gallery_plan" || pathKind === "gallery_addon" || pathKind === "trade_pro") {
    const { recordPathCheckout } = await import("@/lib/path-checkout");
    await recordPathCheckout(session);
    return NextResponse.json({ received: true });
  }
  if (session.mode === "subscription" || session.metadata?.kind === "seller_subscription") {
    const subscriptionId =
      typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
    if (!subscriptionId) {
      return NextResponse.json({ error: "Subscription checkout is missing a subscription." }, { status: 500 });
    }
    const subscription = await getStripeClient().subscriptions.retrieve(subscriptionId, {
      expand: ["items.data.price", "discounts"],
    });
    const snapshot = await snapshotFromSubscription(subscription, false);
    const outcome = await applyStripeBillingSignal(
      { kind: "subscription", eventId: event.id, snapshot },
      event.type,
    );
    if (outcome === "retry") {
      return NextResponse.json({ error: "Seller subscription is not ready to record." }, { status: 500 });
    }
    return NextResponse.json({ received: true, outcome });
  }

  const metadata = session.metadata ?? {};
  const stripePaymentId = paymentIntentIdFromSession(session.payment_intent) ?? session.id;

  if (metadata.kind === "placement_slot") {
    return handlePlacementSlotPurchase(session, metadata, stripePaymentId);
  }

  if (metadata.kind === "commission_deposit") {
    const offerId = metadata.offerId;
    if (!offerId) return NextResponse.json({ error: "Missing offer." }, { status: 400 });
    const outcome = await fulfillCommissionDeposit({
      offerId,
      stripePaymentId,
      paymentStatus: session.payment_status,
    });
    if (outcome === "missing") return NextResponse.json({ error: "Missing offer." }, { status: 400 });
    return NextResponse.json({ received: true, offer: outcome });
  }

  return handleCartCheckout(session, metadata, stripePaymentId);
}

async function handleCartCheckout(
  session: Stripe.Checkout.Session,
  metadata: Record<string, string>,
  stripePaymentId: string,
): Promise<NextResponse> {
  const pendingCheckoutId = metadata.pendingCheckoutId;
  if (!pendingCheckoutId) {
    console.error("Stripe webhook: cart checkout missing pendingCheckoutId", { sessionId: session.id });
    return NextResponse.json({ error: "Missing order metadata." }, { status: 400 });
  }

  const pending = await prisma.pendingCheckout.findUnique({ where: { id: pendingCheckoutId } });
  if (!pending) {
    console.error("Stripe webhook: pending checkout not found", { pendingCheckoutId, sessionId: session.id });
    return NextResponse.json({ error: "Missing order metadata." }, { status: 400 });
  }

  const paymentIntentId = paymentIntentIdFromSession(session.payment_intent);
  const stripe = getStripeClient();
  const lines = parseStoredCartLines(pending.linesJson);
  let holdAuthorized = false;
  let holdCaptured = false;
  if (metadata.tradeHold === "true") {
    if (!paymentIntentId) {
      return NextResponse.json({ error: "Trade hold is missing a payment intent." }, { status: 500 });
    }
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    holdAuthorized = paymentIntent.status === "requires_capture" || paymentIntent.status === "succeeded";
    holdCaptured = paymentIntent.status === "succeeded";
    if (!holdAuthorized) {
      return NextResponse.json({ received: true, ignored: "hold_not_authorized" });
    }
  }

  try {
    const result = await fulfillPaidCart({
      paymentStatus: session.payment_status,
      amountTotal: session.amount_total,
      holdAuthorized,
      stripePaymentId,
      pending: {
        buyerId: pending.buyerId,
        shippingAddressId: pending.shippingAddressId,
        totalAmountCents: pending.totalAmountCents,
        buyerServiceFeeCents: pending.buyerServiceFeeCents,
        tradeOrder: pending.tradeOrder,
        conciergeProjectId: pending.conciergeProjectId,
        conciergeFeeCents: pending.conciergeFeeCents,
        lines,
        status: pending.status,
        stripePaymentId: pending.stripePaymentId,
        refundDueCents: pending.refundDueCents,
        refundedAmountCents: pending.refundedAmountCents,
        attribution: attributionFromUnknown(pending.attribution),
      },
      store: createPrismaCheckoutStore(pending.id),
      refund: async (amountCents) => {
        if (!paymentIntentId) {
          throw new Error("Paid session is missing a payment intent, so it cannot be refunded.");
        }
        await refundStripePayment(stripe, paymentIntentId, amountCents);
      },
      savePending: async (patch) => {
        await prisma.pendingCheckout.update({ where: { id: pending.id }, data: patch });
      },
    });

    if (result.outcome === "ignored_unpaid") {
      return NextResponse.json({ received: true, ignored: "unpaid" });
    }
    if (result.outcome === "duplicate") {
      if (result.orderId) {
        await attachOrderShipments(result.orderId, pending.shipmentsJson);
        await ensureOrderThreads(result.orderId).catch((err) => logError("order-thread.failed", err, { orderId: result.orderId }));
        if (metadata.tradeHold === "true" && paymentIntentId) {
          await recordTradeApprovalHold({
            orderId: result.orderId,
            buyerId: pending.buyerId,
            paymentIntentId,
            amountCents: pending.totalAmountCents,
            shippingCents: lines?.reduce((sum, line) => sum + line.shippingCostCents, 0) ?? 0,
            captured: holdCaptured,
          });
        }
      }
      return NextResponse.json({ received: true, orderId: result.orderId });
    }
    if (result.outcome === "refunded") {
      return NextResponse.json({ received: true, refunded: true, reason: result.reason });
    }
    await attachOrderShipments(result.orderId, pending.shipmentsJson);
    await recordReceipt(stripe, session, stripePaymentId, result.orderId);
    await ensureOrderThreads(result.orderId).catch((err) => logError("order-thread.failed", err, { orderId: result.orderId }));
    if (metadata.tradeHold === "true" && paymentIntentId) {
      await recordTradeApprovalHold({
        orderId: result.orderId,
        buyerId: pending.buyerId,
        paymentIntentId,
        amountCents: pending.totalAmountCents,
        shippingCents: lines?.reduce((sum, line) => sum + line.shippingCostCents, 0) ?? 0,
        captured: holdCaptured,
      });
      if (!holdCaptured) {
        return NextResponse.json({ received: true, orderId: result.orderId, hold: true });
      }
    }
    await sendConnectTransfersForOrder(result.orderId);
    await notifyOrderPlaced(result.orderId, result.refundedCents);
    await notifySellersOfTradeOrder(result.orderId);
    return NextResponse.json({ received: true, orderId: result.orderId, refundedCents: result.refundedCents });
  } catch (err) {
    console.error("Failed to record order after Stripe payment confirmation:", err, {
      sessionId: session.id,
      stripePaymentId,
    });
    return NextResponse.json({ error: "Failed to record order." }, { status: 500 });
  }
}

async function handlePlacementSlotPurchase(
  session: Stripe.Checkout.Session,
  metadata: Record<string, string>,
  stripePaymentId: string,
): Promise<NextResponse> {
  const periodId = metadata.periodId;
  const pageType = metadata.pageType as PlacementPageType | undefined;
  const categoryId = metadata.categoryId ? metadata.categoryId : null;
  const sellerProfileId = metadata.sellerProfileId;

  if (!periodId || !pageType || !sellerProfileId) {
    console.error("Stripe webhook: placement_slot checkout missing expected metadata", {
      sessionId: session.id,
    });
    return NextResponse.json({ error: "Missing placement slot metadata." }, { status: 400 });
  }

  const paymentIntentId = paymentIntentIdFromSession(session.payment_intent);
  const stripe = getStripeClient();

  try {
    const term: PaidPlacementTerm = isPaidPlacementTerm(metadata.term) ? metadata.term : "WEEK";
    const result = await fulfillPlacementSlot({
      paymentStatus: session.payment_status,
      amountTotal: session.amount_total,
      expectedPriceCents: placementSlotPriceCents(pageType, term),
      findExisting: async () => {
        const booking = await prisma.placementBooking.findUnique({
          where: { stripePaymentId },
          select: { id: true },
        });
        if (booking) return booking;
        return prisma.featuredSlotPurchase.findUnique({ where: { stripePaymentId }, select: { id: true } });
      },
      assignSlot: () =>
        assignPlacementSlot({ periodId, pageType, categoryId, sellerProfileId, stripePaymentId, term }),
      refund: async (amountCents) => {
        if (!paymentIntentId) {
          throw new Error("Paid session is missing a payment intent, so it cannot be refunded.");
        }
        await refundStripePayment(stripe, paymentIntentId, amountCents);
      },
    });

    if (result.outcome === "ignored_unpaid") {
      return NextResponse.json({ received: true, ignored: "unpaid" });
    }
    if (result.outcome === "refunded") {
      return NextResponse.json({ received: true, refunded: true, reason: result.reason });
    }
    return NextResponse.json({ received: true, slotPurchaseId: result.slotPurchaseId });
  } catch (err) {
    console.error("Failed to record placement slot after Stripe payment confirmation:", err, {
      sessionId: session.id,
      stripePaymentId,
    });
    return NextResponse.json({ error: "Failed to record placement slot purchase." }, { status: 500 });
  }
}

async function notifyOrderPlaced(orderId: string, refundedCents: number): Promise<void> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        totalAmountCents: true,
        buyerServiceFeeCents: true,
        tradeOrder: true,
        conciergeFeeCents: true,
        buyer: { select: { email: true } },
        items: {
          select: {
            unitPriceCents: true,
            listUnitPriceCents: true,
            quantity: true,
            commissionCents: true,
            shippingCostCents: true,
            artistCreditName: true,
            galleryCreditName: true,
            product: { select: { title: true } },
          },
        },
      },
    });
    if (!order?.buyer.email) return;
    const itemSubtotal = order.items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
    const shipping = order.items.reduce((sum, item) => sum + item.shippingCostCents, 0);
    let invoiceUrl: string | null = null;
    try {
      invoiceUrl = `${getSiteUrl()}/account/orders/${order.id}/invoice`;
    } catch (err) {
      logError("order-email.invoice-url", err, { orderId });
    }
    await sendOrderEmail({
      to: order.buyer.email,
      kind: "placed",
      orderId: order.id,
      refundCents: refundedCents,
      buyerServiceFeeCents: order.buyerServiceFeeCents,
      itemSubtotalCents: itemSubtotal,
      shippingCents: shipping,
      totalAmountCents: order.totalAmountCents,
      invoiceUrl,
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
  } catch (err) {
    logError("order-email.placed", err, { orderId });
  }
}

async function recordReceipt(
  stripe: Stripe,
  session: Stripe.Checkout.Session,
  stripePaymentId: string,
  orderId: string,
): Promise<void> {
  try {
    const taxCents = session.total_details?.amount_tax ?? 0;
    const paymentIntent = await stripe.paymentIntents.retrieve(stripePaymentId, {
      expand: ["payment_method"],
    });
    const cardLast4 = cardLast4FromPaymentMethod(paymentIntent.payment_method);
    await prisma.order.update({
      where: { id: orderId },
      data: { taxCents, ...(cardLast4 ? { cardLast4 } : {}) },
    });
  } catch (err) {
    logError("order.receipt", err, { orderId });
  }
}

async function assignPlacementSlot(input: {
  periodId: string;
  pageType: PlacementPageType;
  categoryId: string | null;
  sellerProfileId: string;
  stripePaymentId: string;
  term: PaidPlacementTerm;
}): Promise<{ id: string } | null> {
  const period = await prisma.placementPeriod.findUnique({ where: { id: input.periodId } });
  if (!period) return null;
  const cycle = fourWeekWindow(period.startsAt, addonCycleConfig());
  const weekStarts = input.term === "CYCLE" ? (cycle.open ? cycle.weekStarts : []) : [weekKey(period.startsAt)];
  if (weekStarts.length === 0) return null;
  return recordPaidPlacement({
    periodId: input.periodId,
    pageType: input.pageType,
    categoryId: input.categoryId,
    sellerProfileId: input.sellerProfileId,
    stripePaymentId: input.stripePaymentId,
    term: input.term,
    priceCents: placementSlotPriceCents(input.pageType, input.term),
    weekStarts,
  });
}
