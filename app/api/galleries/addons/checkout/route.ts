import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { galleryAddonCheckoutParams } from "@/lib/gallery-checkout";
import { galleryAddonByKey, galleryAddonLookupKey } from "@/lib/gallery-addons";
import { prisma } from "@/lib/prisma";
import { randomIntegrationSuffix } from "@/lib/seller-billing";
import { getSiteUrl } from "@/lib/site-url";
import { getStripeClient } from "@/lib/stripe";
import { stripeKeyMode } from "@/lib/stripe-mode";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (stripeKeyMode() !== "test") {
    return NextResponse.json({ error: "Gallery add-ons are available in Stripe test mode only." }, { status: 503 });
  }

  let body: { addonKey?: string; quantity?: number };
  try {
    body = (await request.json()) as { addonKey?: string; quantity?: number };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const addon = galleryAddonByKey(body.addonKey);
  if (!addon) return NextResponse.json({ error: "That add-on does not exist." }, { status: 400 });
  const quantity = Math.max(1, Math.floor(body.quantity ?? 1));

  const gallery = await prisma.galleryProfile.findUnique({
    where: { userId: user.id },
    include: { user: { select: { email: true, stripeCustomerId: true } } },
  });
  if (!gallery || gallery.applicationStatus !== "APPROVED") {
    return NextResponse.json({ error: "Add-ons are available after the gallery is approved." }, { status: 409 });
  }

  const siteUrl = getSiteUrl();
  const stripe = getStripeClient();
  const lookupKey = galleryAddonLookupKey(addon.key);
  const prices = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  const price = prices.data[0];
  if (!price || price.unit_amount !== addon.priceCents) {
    return NextResponse.json(
      { error: "That add-on price is not available yet. Ask us to run the Stripe setup script in test mode." },
      { status: 503 },
    );
  }
  const purchase = await prisma.galleryAddonPurchase.create({
    data: {
      galleryProfileId: gallery.id,
      addonKey: addon.key,
      quantity,
      amountCents: addon.priceCents * quantity,
      billingInterval: addon.interval === "month" ? "month" : null,
      status: "PENDING",
    },
  });
  const session = await stripe.checkout.sessions.create(
    galleryAddonCheckoutParams({
      priceId: price.id,
      quantity,
      purchaseId: purchase.id,
      addonKey: addon.key,
      recurring: addon.interval === "month",
      customerId: gallery.user.stripeCustomerId ?? gallery.stripeCustomerId,
      customerEmail: gallery.user.email,
      siteUrl,
      integrationSuffix: randomIntegrationSuffix(),
    }),
  );

  return NextResponse.json({ url: session.url });
}
