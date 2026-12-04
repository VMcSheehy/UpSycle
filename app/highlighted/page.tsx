import type { Metadata } from "next";

import WorkListing from "@/components/catalog/WorkListing";
import { highlightedHomeWorks, readPage } from "@/lib/catalog-lists";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Highlighted — UpSycle Market" };

export default async function HighlightedPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = readPage((await searchParams).page);
  const result = await highlightedHomeWorks(page);
  return (
    <WorkListing
      eyebrow="Paid add-on"
      title="Highlighted works"
      intro="Every homepage highlight bought for this placement period. The homepage shows four of them."
      {...result}
      hrefFor={(next) => `/highlighted?page=${next}`}
      empty="No highlighted works are scheduled this period."
    />
  );
}
