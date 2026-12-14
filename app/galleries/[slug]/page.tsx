import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import ListingPager from "@/components/catalog/ListingPager";
import { readPage } from "@/lib/catalog-lists";
import { formatPriceCents } from "@/lib/format";
import { listingWindow } from "@/lib/listing-page";
import { prisma } from "@/lib/prisma";
import { publiclyListedProductWhere } from "@/lib/public-catalog";
import { publicStockWhere } from "@/lib/sold-listing";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const gallery = await prisma.galleryProfile.findUnique({ where: { slug }, select: { galleryName: true } });
  return { title: gallery ? `${gallery.galleryName} — UpSycle Market` : "Gallery — UpSycle Market" };
}

export default async function GalleryRosterPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const gallery = await prisma.galleryProfile.findUnique({
    where: { slug },
    include: {
      artists: {
        where: { approvalStatus: "APPROVED" },
        orderBy: { name: "asc" },
      },
    },
  });
  if (!gallery || gallery.applicationStatus !== "APPROVED") notFound();

  const works = gallery.sellerProfileId
    ? await prisma.product.findMany({
        where: {
          sellerProfileId: gallery.sellerProfileId,
          galleryArtistId: { in: gallery.artists.map((artist) => artist.id) },
          AND: [publiclyListedProductWhere(), publicStockWhere()],
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          priceCents: true,
          galleryArtistId: true,
          photos: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
        },
      })
    : [];
  const worksByArtist = new Map<string, typeof works>();
  for (const work of works) {
    if (!work.galleryArtistId) continue;
    const list = worksByArtist.get(work.galleryArtistId) ?? [];
    list.push(work);
    worksByArtist.set(work.galleryArtistId, list);
  }

  const page = readPage((await searchParams).page);
  const window = listingWindow(page, gallery.artists.length);
  const artists = gallery.artists.slice(window.skip, window.skip + window.take);

  return (
    <section className="bg-[#000000] px-6 py-32 text-[#FFEBE4] md:px-14">
      <div className="sec-max">
        <p className="text-[0.65rem] uppercase tracking-[0.2em] text-[#C78A6E]">Gallery roster</p>
        <h1 className="mt-3 font-serif text-5xl">{gallery.galleryName}</h1>
        {gallery.story ? (
          <p className="mt-4 max-w-2xl text-[0.95rem] font-light leading-relaxed text-[#ECB7A9]">{gallery.story}</p>
        ) : null}
        <p className="mt-6 text-[0.68rem] uppercase tracking-[0.14em] text-[#D9A188]">
          {gallery.artists.length} {gallery.artists.length === 1 ? "artist" : "artists"}
        </p>
        {artists.length === 0 ? (
          <p className="mt-8 text-[0.95rem] text-[#ECB7A9]">Artists appear here after they are approved.</p>
        ) : (
          <ul className="mt-8 flex flex-col gap-10">
            {artists.map((artist) => {
              const artistWorks = worksByArtist.get(artist.id) ?? [];
              return (
                <li key={artist.id} className="border border-[#C78A6E] p-5 md:p-6">
                  <div className="flex flex-wrap gap-5">
                    <div className="h-28 w-28 shrink-0 overflow-hidden bg-[#000000]">
                      {artist.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- portrait URLs are stored paths
                        <img src={artist.photoUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-[0.55rem] uppercase tracking-[0.12em] text-[#D9A188]">
                          Portrait
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/galleries/${slug}/artists/${artist.slug}`}
                        className="font-serif text-3xl text-[#FFEBE4] no-underline hover:text-[#ECB7A9]"
                      >
                        {artist.name}
                      </Link>
                      <p className="mt-1 text-[0.8rem] text-[#D9A188]">Represented by {gallery.galleryName}</p>
                      {artist.bio ? (
                        <p className="mt-3 max-w-2xl text-[0.95rem] font-light leading-relaxed text-[#ECB7A9]">{artist.bio}</p>
                      ) : null}
                    </div>
                  </div>
                  {artistWorks.length > 0 ? (
                    <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      {artistWorks.slice(0, 4).map((work) => (
                        <li key={work.id}>
                          <Link href={`/products/${work.id}`} className="block no-underline">
                            <span className="block aspect-square overflow-hidden bg-[#000000]">
                              {work.photos[0] ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={work.photos[0].url} alt="" className="h-full w-full object-cover" />
                              ) : null}
                            </span>
                            <span className="mt-2 block font-serif text-[1.05rem] text-[#FFEBE4]">{work.title}</span>
                            <span className="block text-[0.85rem] text-[#C78A6E]">{formatPriceCents(work.priceCents)}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-6 text-[0.85rem] text-[#D9A188]">Works from {artist.name} will be listed here.</p>
                  )}
                  <p className="mt-4">
                    <Link
                      href={`/galleries/${slug}/artists/${artist.slug}`}
                      className="text-[0.68rem] uppercase tracking-[0.14em] text-[#C78A6E] no-underline"
                    >
                      All works by {artist.name}
                    </Link>
                  </p>
                </li>
              );
            })}
          </ul>
        )}
        <ListingPager page={window.page} totalPages={window.totalPages} hrefFor={(next) => `/galleries/${slug}?page=${next}`} />
        <p className="mt-10">
          <Link href="/galleries" className="text-[0.68rem] uppercase tracking-[0.14em] text-[#C78A6E] no-underline">
            Gallery plans
          </Link>
        </p>
      </div>
    </section>
  );
}
