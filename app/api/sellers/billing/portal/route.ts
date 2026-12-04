// Opens the Stripe Customer Portal so a seller can update a card, switch
// plans (with proration), or cancel at the end of the period.
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveSellerAuth, sellerAuthErrorResponse } from "@/lib/seller-auth";
import { createBillingPortalUrl } from "@/lib/billing-portal";
import { getSiteUrl } from "@/lib/site-url";

export async function POST() {
  const auth = await resolveSellerAuth();
  if (!auth.ok) return sellerAuthErrorResponse(auth.failure);

  const seller = await prisma.sellerProfile.findUnique({
    where: { id: auth.seller.sellerProfileId },
    select: {
      user: { select: { stripeCustomerId: true } },
      subscription: { select: { stripeCustomerId: true } },
    },
  });
  const customerId = seller?.user.stripeCustomerId ?? seller?.subscription?.stripeCustomerId;
  if (!customerId) {
    return NextResponse.json({ error: "Start a plan before managing billing." }, { status: 409 });
  }

  let siteUrl: string;
  try {
    siteUrl = getSiteUrl();
  } catch (err) {
    console.error("Billing portal refused because SITE_URL is not configured", err);
    return NextResponse.json({ error: "Billing is temporarily unavailable." }, { status: 503 });
  }

  try {
    const url = await createBillingPortalUrl({ customerId, returnUrl: `${siteUrl}/sell/billing` });
    return NextResponse.json({ url });
  } catch (err) {
    console.error("Failed to open the billing portal", err);
    return NextResponse.json({ error: "Billing is temporarily unavailable." }, { status: 503 });
  }
}
