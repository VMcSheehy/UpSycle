import type { Metadata } from "next";

import ReviewActionButtons from "@/components/admin/ReviewActionButtons";
import { galleryPlanLabel, isLegacyGalleryPlan } from "@/lib/gallery-plans";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Galleries — Admin — UpSycle Market" };
export const dynamic = "force-dynamic";

export default async function AdminGalleriesPage() {
  const galleries = await prisma.galleryProfile.findMany({
    orderBy: { createdAt: "asc" },
    include: { user: { select: { email: true } }, artists: true },
  });
  return (
    <section>
      <div className="eyebrow">Galleries</div>
      <h1 className="admin-page-title">Gallery applications</h1>
      <div className="space-y-8">
        {galleries.map((gallery) => (
          <article key={gallery.id} className="border border-[var(--border)] p-5">
            <h2 className="font-serif text-2xl">{gallery.galleryName}</h2>
            <p className="text-sm text-[var(--muted2)]">
              {gallery.user.email} · {galleryPlanLabel(gallery.plan)}
              {isLegacyGalleryPlan(gallery.plan) ? " · stored ENTERPRISE" : ""} · {gallery.billingInterval} · {gallery.applicationStatus}
              {gallery.foundingClaim ? " · Founding" : ""}
            </p>
            <ReviewActionButtons endpoint={`/api/admin/galleries/${gallery.id}`} />
            <ul className="mt-4 space-y-3">
              {gallery.artists.map((artist) => (
                <li key={artist.id} className="border-t border-[var(--border)] pt-3 text-sm">
                  {artist.name} · {artist.approvalStatus}
                  <ReviewActionButtons endpoint={`/api/admin/gallery-artists/${artist.id}`} />
                </li>
              ))}
            </ul>
          </article>
        ))}
        {galleries.length === 0 ? <p>No gallery applications yet.</p> : null}
      </div>
    </section>
  );
}
