import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import ConnectPayoutButton from "@/components/connect/ConnectPayoutButton";
import TradeDisclosurePanel from "@/components/seller/TradeDisclosurePanel";
import { getCurrentUser } from "@/lib/current-user";
import { galleryPlanLabel } from "@/lib/gallery-plans";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Build your gallery — UpSycle Market" };
export const dynamic = "force-dynamic";

export default async function GalleryOnboardingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirectTo=%2Fgalleries%2Fonboarding");
  const gallery = await prisma.galleryProfile.findUnique({
    where: { userId: user.id },
    include: { artists: true },
  });
  if (!gallery) redirect("/galleries/apply");
  const sellerAck = gallery.sellerProfileId
    ? await prisma.sellerProfile.findUnique({
        where: { id: gallery.sellerProfileId },
        select: { tradeDisclosureAcknowledgedAt: true },
      })
    : null;
  const acknowledged = Boolean(sellerAck?.tradeDisclosureAcknowledgedAt ?? gallery.tradeDisclosureAcknowledgedAt);
  const approvedArtists = gallery.artists.filter((artist) => artist.approvalStatus === "APPROVED").length;
  return (
    <section className="mx-auto max-w-3xl px-6 pt-36 pb-24">
      <div className="eyebrow">Gallery</div>
      <h1 className="sec-title">{gallery.galleryName}</h1>
      <TradeDisclosurePanel acknowledged={acknowledged} />
      <p className="mb-6 text-[var(--muted2)]">
        {approvedArtists} of {gallery.artists.length} artists are approved. The shop publishes only after payouts are verified and the gallery plan is active.
        Billing is {gallery.billingStatus.toLowerCase()}. Plan: {galleryPlanLabel(gallery.plan)},{" "}
        {gallery.billingInterval === "year" ? "annual" : gallery.billingInterval === "quarter" ? "every 3 months" : "monthly"}.
      </p>
      <div className="mb-8 flex flex-wrap gap-3">
        <Link href="/galleries/addons" className="btn-secondary">Gallery add-ons</Link>
        <Link href="/sell/roster" className="btn-secondary">Artist roster</Link>
        <Link href="/sell/products/new" className="btn-secondary">Add a listing</Link>
      </div>
      {gallery.applicationStatus === "APPROVED" ? <ConnectPayoutButton /> : <p>Payout setup opens after approval.</p>}
    </section>
  );
}
