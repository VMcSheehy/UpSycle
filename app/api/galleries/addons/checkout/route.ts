import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { galleryAddonByKey } from "@/lib/gallery-addons";
import { prisma } from "@/lib/prisma";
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

  const gallery = await prisma.galleryProfile.findUnique({ where: { userId: user.id } });
  if (!gallery || gallery.applicationStatus !== "APPROVED") {
    return NextResponse.json({ error: "Add-ons are available after the gallery is approved." }, { status: 409 });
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

  const siteUrl = getSiteUrl();
  const recurring = addon.interval === "month" ? { interval: "month" as const } : undefined;
  const session = await getStripeClient().checkout.sessions.create({
    mode: recurring ? "subscription" : "payment",
    customer_email: user.email,
    line_items: [
      {
        quantity,
        price_data: {
          currency: "usd",
          unit_amount: addon.priceCents,
          recurring,
          product_data: { name: addon.name, metadata: { addonKey: addon.key } },
        },
      },
    ],
    metadata: { kind: "gallery_addon", purchaseId: purchase.id, addonKey: addon.key },
    success_url: `${siteUrl}/galleries/addons?purchased=1`,
    cancel_url: `${siteUrl}/galleries/addons?purchased=0`,
  });

  return NextResponse.json({ url: session.url });
}
