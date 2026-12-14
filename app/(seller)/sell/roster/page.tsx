import Link from "next/link";
import type { Metadata } from "next";

import RosterProfileForm from "@/components/galleries/RosterProfileForm";
import { prisma } from "@/lib/prisma";
import { requireSellerPageAuth, sellerAuthFailureMessage } from "@/lib/seller-auth";

export const metadata: Metadata = { title: "Roster — UpSycle Market" };
export const dynamic = "force-dynamic";

export default async function GalleryRosterEditorPage() {
  const auth = await requireSellerPageAuth("/sell/roster");
  if (!auth.ok) {
    return (
      <div className="border border-[var(--border)] bg-[var(--charcoal)] p-10 text-center">
        <h1 className="sec-title">Not quite ready yet</h1>
        <p className="mx-auto mb-8 max-w-xl text-[0.95rem] font-light text-[var(--muted2)]">
          {sellerAuthFailureMessage(auth.failure)}
        </p>
        <Link href="/" className="btn-secondary">
          Back to UpSycle Market
        </Link>
      </div>
    );
  }

  const gallery = await prisma.galleryProfile.findFirst({
    where: { sellerProfileId: auth.seller.sellerProfileId },
    include: { artists: { orderBy: { name: "asc" } } },
  });
  if (!gallery) {
    return (
      <div className="border border-[var(--border)] bg-[var(--charcoal)] p-10">
        <h1 className="sec-title">Artist roster</h1>
        <p className="text-[0.95rem] font-light text-[var(--muted2)]">
          Roster profiles are for galleries. An independent artist shop does not use them.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-10">
        <div className="eyebrow before:hidden">Gallery</div>
        <h1 className="sec-title">
          {gallery.galleryName} <em>roster</em>
        </h1>
        <p className="max-w-xl text-[0.95rem] font-light leading-loose text-[var(--muted2)]">
          Add a portrait and a short bio for each artist. Buyers see the artist as the creator and your gallery as the
          representative. Questions and payout stay with the gallery.
        </p>
        <p className="mt-4">
          <Link href="/sell/products" className="text-[0.68rem] uppercase tracking-[0.14em] text-[#C78A6E] no-underline">
            Back to listings
          </Link>
        </p>
      </div>
      <div className="flex flex-col gap-6">
        {gallery.artists.map((artist) => (
          <RosterProfileForm
            key={artist.id}
            artist={{
              id: artist.id,
              name: artist.name,
              approvalStatus: artist.approvalStatus,
              photoUrl: artist.photoUrl,
              bio: artist.bio,
            }}
          />
        ))}
      </div>
    </div>
  );
}
