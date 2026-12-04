import { NextResponse, type NextRequest } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { galleryPriceCents, isGalleryPlanId, FOUNDING_GALLERY_FREE_DAYS } from "@/lib/gallery-plans";
import { prisma } from "@/lib/prisma";
import { getSiteUrl } from "@/lib/site-url";
import { getStripeClient } from "@/lib/stripe";
import { stripeKeyMode } from "@/lib/stripe-mode";
import type { BillingInterval } from "@/lib/tiers";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (stripeKeyMode() !== "test") {
    return NextResponse.json({ error: "Gallery billing is available in Stripe test mode only." }, { status: 503 });
  }

  let body: { plan?: string; billingInterval?: string };
  try {
    body = (await request.json()) as { plan?: string; billingInterval?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!isGalleryPlanId(body.plan)) return NextResponse.json({ error: "Choose a gallery plan." }, { status: 400 });
  const interval: BillingInterval = body.billingInterval === "year" ? "year" : "month";

  const gallery = await prisma.galleryProfile.findUnique({ where: { userId: user.id } });
  if (!gallery || gallery.applicationStatus !== "APPROVED") {
    return NextResponse.json({ error: "The gallery must be approved before you choose a plan." }, { status: 409 });
  }

  const amount = galleryPriceCents(body.plan, interval, gallery.artistCount);
  const siteUrl = getSiteUrl();
  const session = await getStripeClient().checkout.sessions.create({
    mode: "subscription",
    customer_email: user.email,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: amount,
          recurring: { interval },
          product_data: { name: `UpSycle Gallery ${body.plan}` },
        },
      },
    ],
    subscription_data: {
      trial_period_days: gallery.foundingClaim ? FOUNDING_GALLERY_FREE_DAYS : undefined,
      metadata: { kind: "gallery_plan", galleryProfileId: gallery.id },
    },
    metadata: { kind: "gallery_plan", galleryProfileId: gallery.id },
    success_url: `${siteUrl}/galleries/onboarding?billing=success`,
    cancel_url: `${siteUrl}/galleries/onboarding?billing=cancel`,
  });

  await prisma.galleryProfile.update({
    where: { id: gallery.id },
    data: { plan: body.plan, billingInterval: interval },
  });

  return NextResponse.json({ url: session.url });
}
