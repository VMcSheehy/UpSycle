import type { Metadata } from "next";
import Link from "next/link";

import ViewAllLink from "@/components/ViewAllLink";
import GalleryPricing from "@/components/galleries/GalleryPricing";
import SellingToTheTrade from "@/components/trade/SellingToTheTrade";
import { FOUNDING_GALLERY_CAP, galleryFaqItems, TOP_ARTIST_UPGRADE_MONTHLY_CENTS } from "@/lib/gallery-plans";
import { PREVIEW_COUNT } from "@/lib/listing-page";
import { prisma } from "@/lib/prisma";
import { TRIAL_DAYS, formatTierPrice } from "@/lib/tiers";

export const metadata: Metadata = {
  title: "Galleries — UpSycle Market",
  description: "One subscription for a gallery roster on UpSycle Market.",
};

export const dynamic = "force-dynamic";

export default async function GalleriesPage() {
  const galleries = await prisma.galleryProfile.findMany({
    where: { applicationStatus: "APPROVED" },
    orderBy: { galleryName: "asc" },
    include: { artists: { orderBy: { name: "asc" }, take: PREVIEW_COUNT } },
  });
  return (
    <section className="px-6 pt-36 pb-24 md:px-14">
      <div className="sec-max">
        <div className="eyebrow">Galleries</div>
        <h1 className="sec-title">One subscription for the roster</h1>
        <p className="mb-10 max-w-2xl text-[0.95rem] font-light leading-loose text-[var(--muted2)]">
          Your gallery pays one plan. Every artist you represent is reviewed individually, and sales are paid to the gallery.
          UpSycle Market accepts only original work created by the artist. AI-generated work is not permitted.
          Every plan starts with a {TRIAL_DAYS}-day free trial, monthly or annual. The first {FOUNDING_GALLERY_CAP} galleries receive 3 months free, then 25% off for 9 months. That offer applies to the plan, not to add-ons.
          Any artist can move to Masterwork visibility for {formatTierPrice(TOP_ARTIST_UPGRADE_MONTHLY_CENTS)} a month.
        </p>
        <div id="gallery-plans">
          <GalleryPricing />
        </div>
        <div className="mt-16">
          <SellingToTheTrade />
        </div>
        <div className="mt-10">
          <Link href="/signup?path=gallery" className="btn-primary">Apply as a gallery</Link>
        </div>
        <div id="gallery-faq" className="mt-16">
          <div className="eyebrow">Questions</div>
          <h2 className="sec-title">Gallery FAQ</h2>
          <div className="border-t border-[#C78A6E]">
            {galleryFaqItems().map((item) => (
              <div key={item.question} className="border-b border-[#C78A6E] py-5">
                <h3 className="font-serif text-2xl text-[#FFEBE4]">{item.question}</h3>
                <p className="mt-2 max-w-3xl text-[0.9rem] leading-relaxed text-[#ECB7A9]">{item.answer}</p>
              </div>
            ))}
          </div>
        </div>
        {galleries.length > 0 ? (
          <div className="mt-16">
            <h2 className="mb-8 font-serif text-4xl text-[#FFEBE4]">Rosters</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {galleries.map((gallery) => (
                <article key={gallery.id} className="border border-[#C78A6E] p-6">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <h3 className="font-serif text-3xl text-[#FFEBE4]">{gallery.galleryName}</h3>
                    <ViewAllLink href={`/galleries/${gallery.slug}`} />
                  </div>
                  <ul className="mt-4 space-y-2 text-[#ECB7A9]">
                    {gallery.artists.map((artist) => (
                      <li key={artist.id}>{artist.name}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
