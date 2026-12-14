import type { Metadata } from "next";

import ArtistListing from "@/components/catalog/ArtistListing";
import { pagedArtists, readPage } from "@/lib/catalog-lists";
import { publicArtistShopWhere } from "@/lib/public-catalog";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Artist of the Week — UpSycle Market" };

export default async function ArtistOfTheWeekPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = readPage((await searchParams).page);
  const result = await pagedArtists({ tier: "TIER_1", ...publicArtistShopWhere() }, page);
  return (
    <ArtistListing
      eyebrow="This month"
      title="Masterwork weeks"
      intro="Each Masterwork plan includes one homepage week a month. This is the list those weeks are drawn from. Paid highlights are separate."
      {...result}
      hrefFor={(next) => `/artist-of-the-week?page=${next}`}
    />
  );
}
