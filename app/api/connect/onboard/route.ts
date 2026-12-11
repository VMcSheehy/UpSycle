import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { getSiteUrl } from "@/lib/site-url";
import { ensureExpressAccount, expressOnboardingUrl } from "@/lib/stripe-connect";
import { connectMutationsAllowed, stripeKeyMode } from "@/lib/stripe-mode";

export const dynamic = "force-dynamic";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (stripeKeyMode() !== "test") {
    return NextResponse.json(
      { error: "Bank onboarding runs in Stripe test mode only. UpSycle never sees or stores bank details." },
      { status: 503 },
    );
  }
  if (!connectMutationsAllowed()) {
    return NextResponse.json(
      { error: "Payout setup is turned off. Set STRIPE_CONNECT_ENABLED=true to open it in test mode." },
      { status: 503 },
    );
  }

  const seller = await prisma.sellerProfile.findUnique({ where: { userId: user.id } });
  const gallery = await prisma.galleryProfile.findUnique({ where: { userId: user.id } });
  const approved = seller?.approvalStatus === "APPROVED" || gallery?.applicationStatus === "APPROVED";
  if (!approved) return NextResponse.json({ error: "Payout setup opens after approval." }, { status: 409 });

  const accountId = await ensureExpressAccount({
    email: user.email,
    existingAccountId: seller?.stripeConnectAccountId ?? gallery?.stripeConnectAccountId ?? null,
  });
  if (!accountId) {
    return NextResponse.json({ error: "Stripe test mode did not open a payout account." }, { status: 503 });
  }

  if (seller) {
    await prisma.sellerProfile.update({ where: { id: seller.id }, data: { stripeConnectAccountId: accountId } });
  }
  if (gallery) {
    await prisma.galleryProfile.update({ where: { id: gallery.id }, data: { stripeConnectAccountId: accountId } });
    if (gallery.sellerProfileId) {
      await prisma.sellerProfile.update({
        where: { id: gallery.sellerProfileId },
        data: { stripeConnectAccountId: accountId },
      });
    }
  }

  const siteUrl = getSiteUrl();
  const returnPath = gallery ? "/galleries/onboarding" : "/sell/onboarding";
  const url = await expressOnboardingUrl({
    accountId,
    refreshUrl: `${siteUrl}${returnPath}?connect=refresh`,
    returnUrl: `${siteUrl}${returnPath}?connect=return`,
  });
  if (!url) return NextResponse.json({ error: "Stripe did not return an onboarding link." }, { status: 503 });
  return NextResponse.json({ url });
}
