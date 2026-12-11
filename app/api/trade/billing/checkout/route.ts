import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { randomIntegrationSuffix } from "@/lib/seller-billing";
import { getSiteUrl } from "@/lib/site-url";
import { getStripeClient } from "@/lib/stripe";
import { stripeKeyMode } from "@/lib/stripe-mode";
import { tradeProCheckoutParams } from "@/lib/trade-checkout";
import {
  TRADE_PRO_ANNUAL_CENTS,
  TRADE_PRO_LOOKUP_KEY,
  TRADE_PRO_SPEND_WAIVER_CENTS,
  tradeProIsActive,
  tradeProIsComped,
} from "@/lib/trade-program";

export const dynamic = "force-dynamic";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (stripeKeyMode() !== "test") {
    return NextResponse.json({ error: "Trade Pro billing is available in Stripe test mode only." }, { status: 503 });
  }

  const profile = await prisma.tradeProfile.findUnique({
    where: { userId: user.id },
    include: { user: { select: { email: true, stripeCustomerId: true } } },
  });
  if (!profile || profile.approvalStatus !== "APPROVED") {
    return NextResponse.json({ error: "Trade Pro opens after the trade account is approved." }, { status: 409 });
  }
  if (tradeProIsComped(profile)) {
    return NextResponse.json({ error: "Trade Pro is already included for this founding year." }, { status: 409 });
  }
  if (tradeProIsActive(profile)) {
    return NextResponse.json({ error: "Trade Pro is already active on this account." }, { status: 409 });
  }

  const orders = await prisma.order.findMany({
    where: { buyerId: user.id, tradeOrder: true },
    select: { items: { select: { unitPriceCents: true, quantity: true } } },
  });
  const spentCents = orders.reduce(
    (sum, order) => sum + order.items.reduce((lineSum, item) => lineSum + item.unitPriceCents * item.quantity, 0),
    0,
  );
  if (spentCents >= TRADE_PRO_SPEND_WAIVER_CENTS) {
    const until = new Date();
    until.setUTCFullYear(until.getUTCFullYear() + 1);
    await prisma.tradeProfile.update({ where: { id: profile.id }, data: { tradeProPaidUntil: until } });
    return NextResponse.json({ waived: true });
  }

  let siteUrl: string;
  try {
    siteUrl = getSiteUrl();
  } catch (err) {
    console.error("Trade Pro checkout refused because SITE_URL is not configured", err);
    return NextResponse.json({ error: "Billing is temporarily unavailable." }, { status: 503 });
  }

  const stripe = getStripeClient();
  try {
    let customerId = profile.user.stripeCustomerId ?? profile.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: profile.user.email,
        metadata: { userId: profile.userId, tradeProfileId: profile.id },
      });
      customerId = customer.id;
      await prisma.user.update({ where: { id: profile.userId }, data: { stripeCustomerId: customerId } });
      await prisma.tradeProfile.update({ where: { id: profile.id }, data: { stripeCustomerId: customerId } });
    }
    const prices = await stripe.prices.list({ lookup_keys: [TRADE_PRO_LOOKUP_KEY], active: true, limit: 1 });
    const price = prices.data[0];
    if (!price || price.unit_amount !== TRADE_PRO_ANNUAL_CENTS || price.recurring?.interval !== "year") {
      return NextResponse.json(
        { error: "Trade Pro is not available yet. Ask us to run the Stripe setup script in test mode." },
        { status: 503 },
      );
    }
    const session = await stripe.checkout.sessions.create(
      tradeProCheckoutParams({
        priceId: price.id,
        tradeProfileId: profile.id,
        customerId,
        siteUrl,
        integrationSuffix: randomIntegrationSuffix(),
      }),
    );
    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("Failed to start Trade Pro billing", err);
    return NextResponse.json({ error: "Billing is temporarily unavailable." }, { status: 503 });
  }
}
