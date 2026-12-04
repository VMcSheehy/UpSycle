// Switches the price on a live seller subscription. Stripe prorates the
// difference. A Founding Artist coupon on a subscription schedule stays on
// the current and future phases. The webhook writes the new interval.
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { resolveSellerAuth, sellerAuthErrorResponse } from "@/lib/seller-auth";
import {
  canSwitchBilledPlan,
  replaceUpcomingPhasePrices,
  schedulePriceSwitchParams,
  subscriptionPriceSwitchParams,
} from "@/lib/seller-billing";
import { getStripeClient } from "@/lib/stripe";
import { preservedPhasesFromSchedule } from "@/lib/stripe-subscription-sync";
import { isSellerTierId, parseBillingInterval, sellerPlanLookupKey } from "@/lib/tiers";

export async function POST(request: NextRequest) {
  const auth = await resolveSellerAuth();
  if (!auth.ok) return sellerAuthErrorResponse(auth.failure);

  let body: { tier?: unknown; interval?: unknown };
  try {
    body = (await request.json()) as { tier?: unknown; interval?: unknown };
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const tier = typeof body.tier === "string" ? body.tier : null;
  if (!isSellerTierId(tier)) {
    return NextResponse.json({ error: "Choose Tier 1, Tier 2, or Tier 3." }, { status: 400 });
  }
  const interval = parseBillingInterval(body.interval);
  if (!interval) {
    return NextResponse.json({ error: "Choose monthly or annual billing." }, { status: 400 });
  }

  const seller = await prisma.sellerProfile.findUnique({
    where: { id: auth.seller.sellerProfileId },
    include: { subscription: true },
  });
  const current = seller?.subscription;
  if (!current?.stripeSubscriptionId || !canSwitchBilledPlan(current.status, current.stripeSubscriptionId)) {
    return NextResponse.json({ error: "Start a plan before changing it." }, { status: 409 });
  }

  const stripe = getStripeClient();
  const lookupKey = sellerPlanLookupKey(tier, interval);
  let priceId: string;
  try {
    const prices = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
    const price = prices.data[0];
    if (!price) throw new Error(`No Stripe price for ${lookupKey}.`);
    priceId = price.id;
  } catch (err) {
    console.error("Seller plan price lookup failed", err);
    return NextResponse.json(
      { error: "That plan is not available yet. Ask us to run the Stripe setup script in test mode." },
      { status: 503 },
    );
  }

  if (current.stripePriceId === priceId) {
    return NextResponse.json({ ok: true, unchanged: true, message: "You are already on this plan." });
  }

  try {
    const subscription = await stripe.subscriptions.retrieve(current.stripeSubscriptionId);
    const scheduleRef = subscription.schedule;
    const scheduleId = !scheduleRef ? null : typeof scheduleRef === "string" ? scheduleRef : scheduleRef.id;
    if (scheduleId) {
      const schedule = await stripe.subscriptionSchedules.retrieve(scheduleId);
      const phases = replaceUpcomingPhasePrices(
        preservedPhasesFromSchedule(schedule),
        priceId,
        Math.floor(Date.now() / 1000),
      );
      if (phases.length === 0 || phases.some((phase) => !phase.priceId)) {
        throw new Error("Subscription schedule is missing a price.");
      }
      await stripe.subscriptionSchedules.update(scheduleId, schedulePriceSwitchParams(phases));
    } else {
      const item = subscription.items.data[0];
      if (!item) throw new Error("Subscription has no item.");
      await stripe.subscriptions.update(
        subscription.id,
        subscriptionPriceSwitchParams({ subscriptionItemId: item.id, priceId }),
      );
    }
  } catch (err) {
    console.error("Failed to switch seller plan", err);
    return NextResponse.json({ error: "Billing is temporarily unavailable." }, { status: 503 });
  }

  return NextResponse.json({
    ok: true,
    message:
      "Stripe is updating your plan. The difference is prorated. This page updates when Stripe notifies UpSycle. A Founding Artist discount stays on the plan.",
  });
}
