import Link from "next/link";

import ListingPager from "@/components/catalog/ListingPager";
import { sellerDisplayName } from "@/lib/format";
import type { ArtistCard } from "@/lib/catalog-lists";
import { planDisplayName } from "@/lib/tiers";

const TIER_LABEL = {
  TIER_1: planDisplayName("TIER_1"),
  TIER_2: planDisplayName("TIER_2"),
  TIER_3: planDisplayName("TIER_3"),
} as const;

export default function ArtistListing({
  eyebrow,
  title,
  intro,
  artists,
  page,
  totalPages,
  total,
  hrefFor,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  artists: ArtistCard[];
  page: number;
  totalPages: number;
  total: number;
  hrefFor: (page: number) => string;
}) {
  return (
    <section className="bg-[#000000] px-6 py-32 text-[#FFEBE4] md:px-14">
      <div className="sec-max">
        <p className="text-[0.65rem] uppercase tracking-[0.2em] text-[#C78A6E]">{eyebrow}</p>
        <h1 className="mt-3 font-serif text-5xl">{title}</h1>
        {intro ? <p className="mt-4 max-w-2xl text-[0.95rem] font-light leading-relaxed text-[#ECB7A9]">{intro}</p> : null}
        <p className="mt-6 text-[0.68rem] uppercase tracking-[0.14em] text-[#D9A188]">
          {total} {total === 1 ? "artist" : "artists"}
        </p>
        {artists.length === 0 ? (
          <p className="mt-10 border border-[#C78A6E] px-6 py-12 text-center text-[#ECB7A9]">No artists in this list yet.</p>
        ) : (
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {artists.map((artist) => {
              const place = [artist.shipFromCity, artist.shipFromState].filter(Boolean).join(", ");
              return (
                <Link key={artist.id} href={`/sellers/${artist.slug}`} className="border border-[#C78A6E] bg-[#000000] p-6 no-underline">
                  <p className="text-[0.6rem] uppercase tracking-[0.16em] text-[#C78A6E]">{TIER_LABEL[artist.tier]}</p>
                  <h2 className="mt-2 font-serif text-3xl text-[#FFEBE4]">{sellerDisplayName(artist)}</h2>
                  {place ? <p className="mt-1 text-[0.75rem] uppercase tracking-[0.12em] text-[#D9A188]">{place}</p> : null}
                  {artist.story ? <p className="mt-3 line-clamp-3 text-[0.9rem] font-light leading-relaxed text-[#ECB7A9]">{artist.story}</p> : null}
                </Link>
              );
            })}
          </div>
        )}
        <ListingPager page={page} totalPages={totalPages} hrefFor={hrefFor} />
      </div>
    </section>
  );
}
