import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import ListingPager from "@/components/catalog/ListingPager";
import { readPage } from "@/lib/catalog-lists";
import { listingWindow } from "@/lib/listing-page";
import { prisma } from "@/lib/prisma";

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
    include: { artists: { orderBy: { name: "asc" } } },
  });
  if (!gallery || gallery.applicationStatus !== "APPROVED") notFound();
  const page = readPage((await searchParams).page);
  const window = listingWindow(page, gallery.artists.length);
  const artists = gallery.artists.slice(window.skip, window.skip + window.take);
  return (
    <section className="bg-[#000000] px-6 py-32 text-[#FFEBE4] md:px-14">
      <div className="sec-max">
        <p className="text-[0.65rem] uppercase tracking-[0.2em] text-[#C78A6E]">Gallery roster</p>
        <h1 className="mt-3 font-serif text-5xl">{gallery.galleryName}</h1>
        {gallery.story ? <p className="mt-4 max-w-2xl text-[0.95rem] font-light leading-relaxed text-[#ECB7A9]">{gallery.story}</p> : null}
        <p className="mt-6 text-[0.68rem] uppercase tracking-[0.14em] text-[#D9A188]">
          {gallery.artists.length} {gallery.artists.length === 1 ? "artist" : "artists"} · {gallery.plan} · {gallery.billingInterval}
        </p>
        <ul className="mt-8 grid gap-3 md:grid-cols-2">
          {artists.map((artist) => (
            <li key={artist.id} className="border border-[#C78A6E] px-5 py-4">
              <p className="font-serif text-2xl text-[#FFEBE4]">{artist.name}</p>
              <p className="mt-1 text-[0.68rem] uppercase tracking-[0.12em] text-[#D9A188]">{artist.approvalStatus}</p>
            </li>
          ))}
        </ul>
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
