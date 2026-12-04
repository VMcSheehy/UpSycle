import type { Metadata } from "next";

import WorkListing from "@/components/catalog/WorkListing";
import { pagedProducts, readPage, topArtistWorksWhere } from "@/lib/catalog-lists";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Top Artists — UpSycle Market" };

export default async function TopArtistsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = readPage((await searchParams).page);
  const result = await pagedProducts(topArtistWorksWhere(), page);
  return (
    <WorkListing
      eyebrow="Top Artist"
      title="Works from Top Artists"
      intro="Every public work from the Top Artist plan. The homepage shows a few of these each week."
      {...result}
      hrefFor={(next) => `/top-artists?page=${next}`}
      empty="No Top Artist works are public right now."
    />
  );
}
