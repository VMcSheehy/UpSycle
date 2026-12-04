import type { Metadata } from "next";
import { notFound } from "next/navigation";

import WorkListing from "@/components/catalog/WorkListing";
import { loadCategoryPlacements, parseBrowseQuery } from "@/lib/browse";
import { getCategoryBySlug, isRetiredCategorySlug } from "@/lib/categories";
import { listingWindow } from "@/lib/listing-page";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; subcategory: string }>;
}): Promise<Metadata> {
  const { subcategory } = await params;
  return { title: `Highlighted ${subcategory} — UpSycle Market` };
}

export default async function SubcategoryHighlightedPage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string; subcategory: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { category: categorySlug, subcategory: subcategorySlug } = await params;
  if (isRetiredCategorySlug(categorySlug) || isRetiredCategorySlug(subcategorySlug)) notFound();
  const subcategory = await getCategoryBySlug(subcategorySlug);
  if (!subcategory?.parent || subcategory.parent.slug !== categorySlug) notFound();
  const query = parseBrowseQuery(await searchParams);
  const placements = await loadCategoryPlacements("SUBCATEGORY", subcategory.id, [subcategory.id], query);
  const window = listingWindow(query.page, placements.highlighted.length);
  return (
    <WorkListing
      eyebrow={subcategory.name}
      title="Highlighted in this category"
      products={placements.highlighted.slice(window.skip, window.skip + window.take)}
      page={window.page}
      totalPages={window.totalPages}
      total={placements.highlighted.length}
      hrefFor={(next) => `/browse/${categorySlug}/${subcategorySlug}/highlighted?page=${next}`}
      empty="No highlighted works in this category right now."
    />
  );
}
