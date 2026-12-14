import { NextResponse, type NextRequest } from "next/server";

import { createBillingPortalUrl } from "@/lib/billing-portal";
import { getCurrentUser } from "@/lib/current-user";
import { gallerySubscriptionCheckoutParams } from "@/lib/gallery-checkout";
import {
  galleryBasePriceCents,
  galleryCheckoutDecision,
  galleryExtraArtistCount,
  galleryExtraArtistLookupKey,
  galleryExtraArtistPriceCents,
  galleryPlanLookupKey,
  galleryTrialDays,
  isGalleryPlanId,
  parseGalleryBillingInterval,
  showcasePriceLookupKey,
  showcaseQuarterlyPriceCents,
} from "@/lib/gallery-plans";
import { prisma } from "@/lib/prisma";
import { randomIntegrationSuffix } from "@/lib/seller-billing";
import { getSiteUrl } from "@/lib/site-url";
import { getStripeClient } from "@/lib/stripe";
import { stripeKeyMode } from "@/lib/stripe-mode";
import type Stripe from "stripe";

async function catalogPriceId(stripe: Stripe, lookupKey: string, expectedCents: number): Promise<string> {
  const prices = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  const price = prices.data[0];
  if (!price || price.unit_amount !== expectedCents) {
    throw new Error(`No Stripe price for ${lookupKey} at ${expectedCents} cents.`);
  }
  return price.id;
}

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
  if (body.billingInterval === "quarter" && body.plan !== "SHOWCASE") {
    return NextResponse.json({ error: "Quarterly billing is available on Showcase." }, { status: 400 });
  }
  const plan = body.plan;
  const interval = parseGalleryBillingInterval(plan, body.billingInterval);

  const gallery = await prisma.galleryProfile.findUnique({
    where: { userId: user.id },
    include: { user: { select: { email: true, stripeCustomerId: true } } },
  });
  if (!gallery || gallery.applicationStatus !== "APPROVED") {
    return NextResponse.json({ error: "The gallery must be approved before you choose a plan." }, { status: 409 });
  }

  let siteUrl: string;
  try {
    siteUrl = getSiteUrl();
  } catch (err) {
    console.error("Gallery checkout refused because SITE_URL is not configured", err);
    return NextResponse.json({ error: "Billing is temporarily unavailable." }, { status: 503 });
  }

  const stripe = getStripeClient();
  try {
    const outcome = await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`gallery-checkout:${gallery.id}`})::bigint)`;
        const fresh = await tx.galleryProfile.findUnique({
          where: { id: gallery.id },
          include: { user: { select: { stripeCustomerId: true, email: true } } },
        });
        if (!fresh) return { error: "The gallery must be approved before you choose a plan.", status: 409 as const };

        let customerId = fresh.user.stripeCustomerId ?? fresh.stripeCustomerId;
        const preliminary = galleryCheckoutDecision({
          billingStatus: fresh.billingStatus,
          stripeSubscriptionId: fresh.stripeSubscriptionId,
          hasCustomer: Boolean(customerId),
          plan,
          artistCount: fresh.artistCount,
          openCheckoutSession: false,
        });
        if (preliminary.action === "reject") return { error: preliminary.error, status: preliminary.status };
        if (preliminary.action === "portal" && customerId) {
          const url = await createBillingPortalUrl({ customerId, returnUrl: `${siteUrl}/galleries/onboarding` });
          return { url };
        }

        if (!customerId) {
          const customer = await stripe.customers.create({
            email: fresh.user.email,
            metadata: { userId: fresh.userId, galleryProfileId: fresh.id },
          });
          customerId = customer.id;
          await tx.user.update({ where: { id: fresh.userId }, data: { stripeCustomerId: customerId } });
          await tx.galleryProfile.update({ where: { id: fresh.id }, data: { stripeCustomerId: customerId } });
        }

        const open = await stripe.checkout.sessions.list({ customer: customerId, status: "open", limit: 5 });
        const decision = galleryCheckoutDecision({
          billingStatus: fresh.billingStatus,
          stripeSubscriptionId: fresh.stripeSubscriptionId,
          hasCustomer: true,
          plan,
          artistCount: fresh.artistCount,
          openCheckoutSession: open.data.some((session) => session.mode === "subscription"),
        });
        if (decision.action === "reject") return { error: decision.error, status: decision.status };
        if (decision.action === "portal") {
          const url = await createBillingPortalUrl({ customerId, returnUrl: `${siteUrl}/galleries/onboarding` });
          return { url };
        }

        const priceId = await catalogPriceId(
          stripe,
          interval === "quarter" ? showcasePriceLookupKey("quarter") : galleryPlanLookupKey(plan, interval),
          interval === "quarter" ? showcaseQuarterlyPriceCents() : galleryBasePriceCents(plan, interval),
        );
        const extraInterval = interval === "quarter" ? null : interval;
        const extraCount = extraInterval ? galleryExtraArtistCount(plan, fresh.artistCount) : 0;
        const extra =
          extraInterval && extraCount > 0
            ? {
                priceId: await catalogPriceId(
                  stripe,
                  galleryExtraArtistLookupKey(extraInterval),
                  galleryExtraArtistPriceCents(plan, extraInterval),
                ),
                quantity: extraCount,
              }
            : null;
        const session = await stripe.checkout.sessions.create(
          gallerySubscriptionCheckoutParams({
            priceId,
            extra,
            galleryProfileId: fresh.id,
            plan,
            interval,
            customerId,
            founding: Boolean(fresh.foundingClaim),
            trialDays: galleryTrialDays(Boolean(fresh.foundingClaim)),
            siteUrl,
            integrationSuffix: randomIntegrationSuffix(),
          }),
        );
        return { url: session.url };
      },
      { timeout: 20_000 },
    );
    if ("error" in outcome) return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    return NextResponse.json({ url: outcome.url });
  } catch (err) {
    console.error("Failed to start gallery billing", err);
    return NextResponse.json({ error: "Billing is temporarily unavailable." }, { status: 503 });
  }
}
