import type { Metadata } from "next";

import ArtistListing from "@/components/catalog/ArtistListing";
import { pagedArtists, publicArtistsWhere, readPage } from "@/lib/catalog-lists";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Artists — UpSycle Market" };

export default async function ArtistsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = readPage((await searchParams).page);
  const result = await pagedArtists(publicArtistsWhere(), page);
  return (
    <ArtistListing
      eyebrow="The roster"
      title="All artists"
      intro="Every approved artist on UpSycle, across all three plans."
      {...result}
      hrefFor={(next) => `/artists?page=${next}`}
    />
  );
}
