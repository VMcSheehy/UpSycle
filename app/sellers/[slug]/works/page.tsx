import type { Metadata } from "next";
import { notFound } from "next/navigation";

import WorkListing from "@/components/catalog/WorkListing";
import { pagedProducts, readPage } from "@/lib/catalog-lists";
import { sellerDisplayName } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { listingSubscriptionSelect, sellerListingsArePublic } from "@/lib/public-catalog";
import { publicStockWhere } from "@/lib/sold-listing";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const seller = await prisma.sellerProfile.findUnique({
    where: { slug },
    include: { user: { select: { firstName: true, lastName: true, email: true } } },
  });
  const name = seller ? sellerDisplayName(seller) : "Artist";
  return { title: `All works — ${name} — UpSycle Market` };
}

export default async function ArtistWorksPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const seller = await prisma.sellerProfile.findUnique({
    where: { slug },
    include: {
      user: { select: { firstName: true, lastName: true, email: true } },
      subscription: { select: listingSubscriptionSelect },
    },
  });
  if (!seller || !sellerListingsArePublic(seller)) notFound();
  const page = readPage((await searchParams).page);
  const result = await pagedProducts({ sellerProfileId: seller.id, ...publicStockWhere() }, page);
  const name = sellerDisplayName(seller);
  return (
    <WorkListing
      eyebrow={name}
      title="All works"
      intro="Every public piece from this studio, including work past the short preview on the artist page."
      {...result}
      hrefFor={(next) => `/sellers/${slug}/works?page=${next}`}
      empty="This artist has no public works right now."
    />
  );
}
