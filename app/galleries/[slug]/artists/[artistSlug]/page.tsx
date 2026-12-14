import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import ProductCard from "@/components/ProductCard";
import { prisma } from "@/lib/prisma";
import { publiclyListedProductWhere } from "@/lib/public-catalog";
import { publicStockWhere } from "@/lib/sold-listing";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; artistSlug: string }>;
}): Promise<Metadata> {
  const { slug, artistSlug } = await params;
  const artist = await prisma.galleryArtist.findFirst({
    where: { slug: artistSlug, galleryProfile: { slug }, approvalStatus: "APPROVED" },
    select: { name: true, galleryProfile: { select: { galleryName: true } } },
  });
  if (!artist) return { title: "Artist — UpSycle Market" };
  return {
    title: `${artist.name} — Represented by ${artist.galleryProfile.galleryName} — UpSycle Market`,
    description: `${artist.name} is represented by ${artist.galleryProfile.galleryName} on UpSycle Market.`,
  };
}

export default async function GalleryArtistPage({
  params,
}: {
  params: Promise<{ slug: string; artistSlug: string }>;
}) {
  const { slug, artistSlug } = await params;
  const artist = await prisma.galleryArtist.findFirst({
    where: {
      slug: artistSlug,
      approvalStatus: "APPROVED",
      galleryProfile: { slug, applicationStatus: "APPROVED" },
    },
    include: { galleryProfile: { select: { galleryName: true, slug: true, sellerProfileId: true } } },
  });
  if (!artist) notFound();

  const works = artist.galleryProfile.sellerProfileId
    ? await prisma.product.findMany({
        where: {
          galleryArtistId: artist.id,
          sellerProfileId: artist.galleryProfile.sellerProfileId,
          AND: [publiclyListedProductWhere(), publicStockWhere()],
        },
        orderBy: { createdAt: "desc" },
        include: {
          photos: { orderBy: { position: "asc" }, take: 1 },
          sellerProfile: {
            include: {
              user: { select: { firstName: true, lastName: true, email: true } },
              galleryShop: { select: { galleryName: true, slug: true } },
            },
          },
          galleryArtist: {
            select: {
              name: true,
              slug: true,
              approvalStatus: true,
              galleryProfile: { select: { galleryName: true, slug: true } },
            },
          },
        },
      })
    : [];

  return (
    <section className="bg-[#000000] px-6 py-32 text-[#FFEBE4] md:px-14">
      <div className="sec-max">
        <p className="text-[0.65rem] uppercase tracking-[0.2em] text-[#C78A6E]">
          <Link href={`/galleries/${slug}`} className="text-[#C78A6E] no-underline hover:text-[#FFFFFF]">
            {artist.galleryProfile.galleryName}
          </Link>
        </p>
        <div className="mt-6 flex flex-wrap items-start gap-6">
          <div className="h-36 w-36 shrink-0 overflow-hidden bg-[#000000]">
            {artist.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- portrait URLs are stored paths
              <img src={artist.photoUrl} alt="" className="h-full w-full object-cover" />
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="font-serif text-5xl text-[#FFFFFF]">{artist.name}</h1>
            <p className="mt-3 text-[0.95rem] text-[#D9A188]">
              Represented by{" "}
              <Link href={`/galleries/${slug}`} className="text-[#C78A6E] no-underline hover:text-[#FFFFFF]">
                {artist.galleryProfile.galleryName}
              </Link>
            </p>
            {artist.bio ? (
              <p className="mt-4 max-w-2xl text-[0.95rem] font-light leading-relaxed text-[#ECB7A9]">{artist.bio}</p>
            ) : null}
          </div>
        </div>
        <h2 className="mb-6 mt-12 font-serif text-3xl text-[#FFEBE4]">Works</h2>
        {works.length === 0 ? (
          <p className="text-[0.95rem] text-[#ECB7A9]">No works are listed for {artist.name} yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-px bg-[#C78A6E] sm:grid-cols-2 lg:grid-cols-3">
            {works.map((work) => (
              <ProductCard key={work.id} product={work} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
