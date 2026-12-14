import type { Prisma } from "@prisma/client";

import { productCardInclude, type BrowseProduct } from "@/lib/browse";
import { listingWindow, pageParam } from "@/lib/listing-page";
import { getActivePlacementPeriod, resolveFeaturedProduct } from "@/lib/placement";
import { prisma } from "@/lib/prisma";
import { publiclyListedProductWhere, publicArtistShopWhere } from "@/lib/public-catalog";
import { publicStockWhere } from "@/lib/sold-listing";

export function readPage(value: string | undefined): number {
  return pageParam(value);
}

const artistCardSelect = {
  id: true,
  slug: true,
  story: true,
  tier: true,
  shipFromCity: true,
  shipFromState: true,
  user: { select: { firstName: true, lastName: true, email: true } },
} satisfies Prisma.SellerProfileSelect;

export type ArtistCard = Prisma.SellerProfileGetPayload<{ select: typeof artistCardSelect }>;

export async function pagedProducts(where: Prisma.ProductWhereInput, page: number) {
  const total = await prisma.product.count({ where });
  const window = listingWindow(page, total);
  const products = await prisma.product.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: window.skip,
    take: window.take,
    include: productCardInclude,
  });
  return { products, ...window };
}

export function topArtistWorksWhere(now = new Date()): Prisma.ProductWhereInput {
  return {
    AND: [
      publiclyListedProductWhere(now),
      publicStockWhere(now),
      { sellerProfile: { tier: "TIER_1", galleryShop: { is: null } } },
    ],
  };
}

export function recentlySoldWhere(now = new Date()): Prisma.ProductWhereInput {
  const cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  return {
    AND: [publiclyListedProductWhere(now), { inventoryCount: 0, soldAt: { gt: cutoff } }],
  };
}

export function artFormWhere(slug: string, now = new Date()): Prisma.ProductWhereInput {
  return {
    AND: [publiclyListedProductWhere(now), publicStockWhere(now), { category: { slug } }],
  };
}

export async function pagedArtists(where: Prisma.SellerProfileWhereInput, page: number) {
  const total = await prisma.sellerProfile.count({ where });
  const window = listingWindow(page, total);
  const artists = await prisma.sellerProfile.findMany({
    where,
    orderBy: [{ searchRankWeight: "desc" }, { slug: "asc" }],
    skip: window.skip,
    take: window.take,
    select: artistCardSelect,
  });
  return { artists, ...window };
}

export async function highlightedHomeWorks(page: number): Promise<{ products: BrowseProduct[]; page: number; totalPages: number; total: number }> {
  const period = await getActivePlacementPeriod();
  if (!period) return { products: [], page: 1, totalPages: 1, total: 0 };
  const slots = await prisma.featuredSlotPurchase.findMany({
    where: { periodId: period.id, pageType: "HOME", categoryId: null },
    orderBy: { slotNumber: "asc" },
  });
  const resolved = (
    await Promise.all(slots.map((slot) => resolveFeaturedProduct(slot.sellerProfileId, slot.featuredProductId)))
  ).filter((product): product is NonNullable<typeof product> => product !== null);
  const window = listingWindow(page, resolved.length);
  return { products: resolved.slice(window.skip, window.skip + window.take), ...window };
}

export function publicArtistsWhere(now = new Date()): Prisma.SellerProfileWhereInput {
  return publicArtistShopWhere(now);
}
