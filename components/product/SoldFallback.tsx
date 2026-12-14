import Link from "next/link";

import { formatPriceCents } from "@/lib/format";

export interface SoldWork {
  id: string;
  title: string;
  priceCents: number;
  imageUrl: string | null;
}

function Row({ title, works }: { title: string; works: SoldWork[] }) {
  return (
    <div className="mt-4">
      <h2 className="text-[0.62rem] font-medium uppercase tracking-[0.16em] text-[#D9A188]">{title}</h2>
      {works.length === 0 ? (
        <p className="mt-2 text-[0.8rem] text-[#ECB7A9]">More pieces are on the way.</p>
      ) : (
        <ul className="mt-2 flex gap-3 overflow-x-auto pb-1">
          {works.map((work) => (
            <li key={work.id} className="w-24 shrink-0">
              <Link href={`/products/${work.id}`} className="block no-underline">
                <span className="block aspect-square overflow-hidden bg-[#000000]">
                  {work.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- listing photos are stored URLs, including SVG previews
                    <img src={work.imageUrl} alt="" className="h-full w-full object-cover" />
                  ) : null}
                </span>
                <span className="mt-1 block truncate text-[0.72rem] text-[#FFEBE4]">{work.title}</span>
                <span className="block text-[0.68rem] text-[#D9A188]">{formatPriceCents(work.priceCents)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function SoldFallback({
  title,
  artistName,
  artistHref,
  representedByName,
  representedByHref,
  priceCents,
  imageUrl,
  description,
  badge,
  moreFromArtist,
  similar,
}: {
  title: string;
  artistName: string;
  artistHref: string;
  representedByName?: string | null;
  representedByHref?: string | null;
  priceCents: number;
  imageUrl: string | null;
  description: string;
  badge: string;
  moreFromArtist: SoldWork[];
  similar: SoldWork[];
}) {
  return (
    <div className="bg-[#000000] px-5 pb-16 pt-[14.5rem] text-[#FFEBE4] md:px-14 md:pt-48">
      <div className="mx-auto max-w-xl">
        <div className="relative h-28 overflow-hidden bg-[#000000] sm:h-40">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt={title} className="h-full w-full object-cover" />
          ) : null}
          <span className="absolute left-3 top-3 bg-[#C78A6E] px-2 py-1 text-[0.55rem] font-semibold uppercase tracking-[0.14em] text-[#000000]">
            {badge}
          </span>
        </div>
        <Link
          href={artistHref}
          className="mt-4 inline-block text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188] no-underline"
        >
          {artistName}
        </Link>
        {representedByName && representedByHref ? (
          <p className="mt-1 text-[0.75rem] text-[#ECB7A9]">
            Represented by{" "}
            <Link href={representedByHref} className="text-[#C78A6E] no-underline hover:text-[#FFFFFF]">
              {representedByName}
            </Link>
          </p>
        ) : null}
        <h1 className="font-serif text-[1.8rem] font-normal leading-tight text-[#FFFFFF]">{title}</h1>
        <p className="mt-1 font-serif text-[1.4rem] text-[#ECB7A9]">{formatPriceCents(priceCents)}</p>
        <p className="mt-2 text-[0.85rem] text-[#ECB7A9]">
          {badge === "Sold" ? "This piece has sold." : "This piece is no longer available."}
        </p>
        <Row title="More from this artist" works={moreFromArtist} />
        <Row title="Similar works" works={similar} />
        <p className="mt-6 whitespace-pre-line text-[0.9rem] font-light leading-relaxed text-[#FFEBE4]">{description}</p>
        <Link href="/browse" className="mt-6 inline-block text-[0.62rem] uppercase tracking-[0.16em] text-[#D9A188] no-underline">
          Browse all works
        </Link>
      </div>
    </div>
  );
}
