import type Stripe from "stripe";

import { prisma } from "@/lib/prisma";
import { FOUNDING_GALLERY_FREE_DAYS } from "@/lib/gallery-plans";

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
    const trialEndsAt = gallery.foundingClaim ? new Date(Date.now() + FOUNDING_GALLERY_FREE_DAYS * 24 * 60 * 60 * 1000) : null;
    await prisma.galleryProfile.update({
      where: { id: galleryId },
      data: {
        billingStatus: gallery.foundingClaim ? "TRIALING" : "ACTIVE",
        trialEndsAt,
        stripeSubscriptionId: subscriptionId(session),
        stripeCustomerId: typeof session.customer === "string" ? session.customer : session.customer?.id ?? null,
      },
    });
    if (gallery.sellerProfileId) {
      const tierPlan = await prisma.tierPlan.findUnique({ where: { tier: "TIER_2" } });
      if (tierPlan) {
        await prisma.sellerSubscription.upsert({
          where: { sellerProfileId: gallery.sellerProfileId },
          create: {
            sellerProfileId: gallery.sellerProfileId,
            tierPlanId: tierPlan.id,
            status: gallery.foundingClaim ? "TRIALING" : "ACTIVE",
            stripeSubscriptionId: subscriptionId(session),
            billingInterval: gallery.billingInterval,
            trialEnd: trialEndsAt,
          },
          update: {
            status: gallery.foundingClaim ? "TRIALING" : "ACTIVE",
            billingInterval: gallery.billingInterval,
            trialEnd: trialEndsAt,
          },
        });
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
