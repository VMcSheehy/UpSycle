import { NextResponse } from "next/server";

import { resolveSellerAuth } from "@/lib/seller-auth";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/current-user";

export const dynamic = "force-dynamic";

export async function POST() {
  const auth = await resolveSellerAuth();
  if (auth.ok) {
    const existing = await prisma.sellerProfile.findUnique({
      where: { id: auth.seller.sellerProfileId },
      select: { tradeDisclosureAcknowledgedAt: true },
    });
    if (!existing?.tradeDisclosureAcknowledgedAt) {
      await prisma.sellerProfile.update({
        where: { id: auth.seller.sellerProfileId },
        data: { tradeDisclosureAcknowledgedAt: new Date() },
      });
    }
    return NextResponse.json({ acknowledged: true });
  }

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const gallery = await prisma.galleryProfile.findUnique({
    where: { userId: user.id },
    select: { id: true, tradeDisclosureAcknowledgedAt: true },
  });
  if (!gallery) return NextResponse.json({ error: "No seller account found." }, { status: 404 });
  if (!gallery.tradeDisclosureAcknowledgedAt) {
    await prisma.galleryProfile.update({
      where: { id: gallery.id },
      data: { tradeDisclosureAcknowledgedAt: new Date() },
    });
  }
  return NextResponse.json({ acknowledged: true });
}
