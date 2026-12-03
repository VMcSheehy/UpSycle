import type { Metadata } from "next";
import Link from "next/link";

import GalleryPricing from "@/components/galleries/GalleryPricing";
import { FOUNDING_GALLERY_CAP, TOP_ARTIST_UPGRADE_MONTHLY_CENTS } from "@/lib/gallery-plans";
import { formatTierPrice } from "@/lib/tiers";

export const metadata: Metadata = {
  title: "Galleries — UpSycle Market",
  description: "One subscription for a gallery roster on UpSycle Market.",
};

export default function GalleriesPage() {
  return (
    <section className="px-6 pt-36 pb-24 md:px-14">
      <div className="sec-max">
        <div className="eyebrow">Galleries</div>
        <h1 className="sec-title">One subscription for the roster</h1>
        <p className="mb-10 max-w-2xl text-[0.95rem] font-light leading-loose text-[var(--muted2)]">
          Your gallery pays one plan. Every artist you represent is reviewed individually, and sales are paid to the gallery.
          The first {FOUNDING_GALLERY_CAP} galleries receive 3 months free, then 25% off for 9 months. That offer applies to the plan, not to add-ons.
          Any artist can move to Top Artist visibility for {formatTierPrice(TOP_ARTIST_UPGRADE_MONTHLY_CENTS)} a month.
        </p>
        <GalleryPricing />
        <div className="mt-10">
          <Link href="/signup?path=gallery" className="btn-primary">Apply as a gallery</Link>
        </div>
      </div>
    </section>
  );
}
