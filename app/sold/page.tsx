import type { Metadata } from "next";

import WorkListing from "@/components/catalog/WorkListing";
import { pagedProducts, readPage, recentlySoldWhere } from "@/lib/catalog-lists";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Recently sold — UpSycle Market" };

export default async function SoldPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = readPage((await searchParams).page);
  const result = await pagedProducts(recentlySoldWhere(), page);
  return (
    <WorkListing
      eyebrow="Last seven days"
      title="Recently sold"
      intro="Pieces that sold and are still on view. After seven days they leave the public shop."
      {...result}
      hrefFor={(next) => `/sold?page=${next}`}
      empty="Nothing has sold in the last seven days."
    />
  );
}
