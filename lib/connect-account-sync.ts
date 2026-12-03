import type Stripe from "stripe";

import { prisma } from "@/lib/prisma";

export async function syncConnectAccount(account: Stripe.Account): Promise<void> {
  const data = {
    payoutsEnabled: account.payouts_enabled === true,
    chargesEnabled: account.charges_enabled === true,
    connectDetailsSubmitted: account.details_submitted === true,
  };
  await prisma.sellerProfile.updateMany({
    where: { stripeConnectAccountId: account.id },
    data,
  });
  const galleries = await prisma.galleryProfile.findMany({
    where: { stripeConnectAccountId: account.id },
    select: { id: true, sellerProfileId: true },
  });
  if (galleries.length === 0) return;
  await prisma.galleryProfile.updateMany({
    where: { stripeConnectAccountId: account.id },
    data,
  });
  const sellerIds = galleries.map((gallery) => gallery.sellerProfileId).filter((id): id is string => Boolean(id));
  if (sellerIds.length === 0) return;
  await prisma.sellerProfile.updateMany({
    where: { id: { in: sellerIds } },
    data: { payoutsEnabled: data.payoutsEnabled, chargesEnabled: data.chargesEnabled, connectDetailsSubmitted: data.connectDetailsSubmitted },
  });
}
