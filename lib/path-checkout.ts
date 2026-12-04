import type Stripe from "stripe";

import { prisma } from "@/lib/prisma";
import { FOUNDING_GALLERY_FREE_DAYS, isGalleryPlanId } from "@/lib/gallery-plans";

function subscriptionId(session: Stripe.Checkout.Session): string | null {
  if (!session.subscription) return null;
  return typeof session.subscription === "string" ? session.subscription : session.subscription.id;
}

export async function recordPathCheckout(session: Stripe.Checkout.Session): Promise<void> {
  if (session.payment_status !== "paid" && session.status !== "complete") return;
  const kind = session.metadata?.kind;
  const existing = await prisma.processedStripeEvent.findUnique({ where: { id: session.id } });
  if (existing) return;

  if (kind === "gallery_addon") {
    const purchaseId = session.metadata?.purchaseId;
    if (!purchaseId) return;
    await prisma.galleryAddonPurchase.update({
      where: { id: purchaseId },
      data: {
        status: "PAID",
        stripeCheckoutSessionId: session.id,
        stripeSubscriptionId: subscriptionId(session),
      },
    });
  }

  if (kind === "gallery_plan") {
    const galleryId = session.metadata?.galleryProfileId;
    if (!galleryId) return;
    const gallery = await prisma.galleryProfile.findUnique({ where: { id: galleryId } });
    if (!gallery) return;
    const incomingSubscriptionId = subscriptionId(session);
    const live =
      Boolean(gallery.stripeSubscriptionId) &&
      gallery.stripeSubscriptionId !== incomingSubscriptionId &&
      (gallery.billingStatus === "ACTIVE" || gallery.billingStatus === "TRIALING" || gallery.billingStatus === "PAST_DUE");
    if (!live) {
      const plan = isGalleryPlanId(session.metadata?.plan) ? session.metadata.plan : gallery.plan;
      const billingInterval =
        session.metadata?.billingInterval === "year" || session.metadata?.billingInterval === "month"
          ? session.metadata.billingInterval
          : gallery.billingInterval;
      const trialEndsAt = gallery.foundingClaim ? new Date(Date.now() + FOUNDING_GALLERY_FREE_DAYS * 24 * 60 * 60 * 1000) : null;
      const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id ?? null;
      await prisma.galleryProfile.update({
        where: { id: galleryId },
        data: {
          plan,
          billingInterval,
          billingStatus: gallery.foundingClaim ? "TRIALING" : "ACTIVE",
          trialEndsAt,
          stripeSubscriptionId: incomingSubscriptionId,
          stripeCustomerId: customerId,
        },
      });
      if (customerId) {
        await prisma.user.update({ where: { id: gallery.userId }, data: { stripeCustomerId: customerId } });
      }
      if (gallery.sellerProfileId) {
        const tierPlan = await prisma.tierPlan.findUnique({ where: { tier: "TIER_2" } });
        if (tierPlan) {
          await prisma.sellerSubscription.upsert({
            where: { sellerProfileId: gallery.sellerProfileId },
            create: {
              sellerProfileId: gallery.sellerProfileId,
              tierPlanId: tierPlan.id,
              status: gallery.foundingClaim ? "TRIALING" : "ACTIVE",
              stripeSubscriptionId: incomingSubscriptionId,
              billingInterval,
              trialEnd: trialEndsAt,
            },
            update: {
              status: gallery.foundingClaim ? "TRIALING" : "ACTIVE",
              billingInterval,
              trialEnd: trialEndsAt,
            },
          });
        }
      }
    }
  }

  if (kind === "trade_pro") {
    const tradeId = session.metadata?.tradeProfileId;
    if (!tradeId) return;
    const until = new Date();
    until.setUTCFullYear(until.getUTCFullYear() + 1);
    await prisma.tradeProfile.update({
      where: { id: tradeId },
      data: {
        tradeProPaidUntil: until,
        stripeSubscriptionId: subscriptionId(session),
        stripeCustomerId: typeof session.customer === "string" ? session.customer : session.customer?.id ?? null,
      },
    });
  }

  await prisma.processedStripeEvent.create({ data: { id: session.id, type: kind ?? "path_checkout" } });
}
