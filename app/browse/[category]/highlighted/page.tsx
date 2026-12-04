import type { Metadata } from "next";
import { notFound } from "next/navigation";

import WorkListing from "@/components/catalog/WorkListing";
import { loadCategoryPlacements, parseBrowseQuery } from "@/lib/browse";
import { listingWindow } from "@/lib/listing-page";
import { getCategoryBySlug } from "@/lib/categories";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category } = await params;
  return { title: `Highlighted ${category} — UpSycle Market` };
}

export default async function CategoryHighlightedPage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { category: slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category || category.parentId !== null) notFound();
  const query = parseBrowseQuery(await searchParams);
  const categoryIds = [category.id, ...category.children.map((child) => child.id)];
  const placements = await loadCategoryPlacements("CATEGORY", category.id, categoryIds, query);
  const window = listingWindow(query.page, placements.highlighted.length);
  return (
    <WorkListing
      eyebrow={category.name}
      title="Highlighted in this art form"
      intro="Every paid highlight in this art form for the current period."
      products={placements.highlighted.slice(window.skip, window.skip + window.take)}
      page={window.page}
      totalPages={window.totalPages}
      total={placements.highlighted.length}
      hrefFor={(next) => `/browse/${slug}/highlighted?page=${next}`}
      empty="No highlighted works in this art form right now."
    />
  );
}
