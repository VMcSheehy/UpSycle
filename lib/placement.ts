// Shared constants/helpers for the weekly Home/Category/Sub-Category featured
// placement system (Prompts/product_layout.md). Single source of truth so the
// Lambda draw job, the seller purchase flow, the admin override UI, and the
// three page templates can't drift from each other on slot counts/pricing.
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { publicSellerWhere, sellerListingsArePublic } from "@/lib/public-catalog";

// Prompts/product_layout.md: 10 lottery winners for every page type (Home,
// each top-level Category, each leaf Sub-Category).
export const LOTTERY_WINNER_COUNT = 10;

// Prompts/Page_layout.md: up to 20 paid "Highlighted Artists" slots per
// page/category per period — purchased ones first, unsold ones random-filled
// at Sunday finalize (product_layout.md).
export const PAID_SLOT_COUNT = 20;

// Weekly and four-week prices, savings, and Stripe lookup keys live in
// lib/placement-terms.ts so tests can read them without opening Prisma.
export {
  CYCLE_WEEK_COUNT,
  PAID_SLOT_CYCLE_PRICE_CENTS,
  PAID_SLOT_PRICE_CENTS,
  placementCycleSavingsCents,
  placementLookupKey,
  placementSlotPriceCents,
} from "@/lib/placement-terms";

/** The single period currently live on the site, if the draw/finalize jobs have ever run. */
export async function getActivePlacementPeriod() {
  return prisma.placementPeriod.findFirst({
    where: { status: "ACTIVE" },
    orderBy: { startsAt: "desc" },
  });
}

/** The newest PENDING period (drawn, purchase window open, not live yet) — used by the seller purchase flow. */
export async function getPendingPlacementPeriod() {
  return prisma.placementPeriod.findFirst({
    where: { status: "PENDING" },
    orderBy: { drawnAt: "desc" },
  });
}

const featuredProductInclude = {
  photos: { orderBy: { position: "asc" as const }, take: 1 },
  galleryArtist: {
    select: {
      name: true,
      slug: true,
      approvalStatus: true,
      galleryProfile: { select: { galleryName: true, slug: true } },
    },
  },
  sellerProfile: {
    include: {
      user: { select: { firstName: true, lastName: true, email: true } },
      subscription: { select: { status: true, delinquentSince: true } },
      galleryShop: {
        select: { applicationStatus: true, billingStatus: true, galleryName: true, slug: true },
      },
    },
  },
};

/**
 * Resolves the actual Product to render for a winning seller. `featuredProductId`
 * (set by the Sunday finalize cascade only when a seller holds more than one
 * placement in the same period — product_layout.md's Home > Sub-Category >
 * Category > random-fill-paid ranking) wins when present; otherwise falls
 * back to the seller's #1 `marketingPriority` product, which is the normal
 * case for every single-placement winner and every self-purchased paid slot.
 *
 * Pass `scope.categoryIds` on a category or subcategory page so the piece
 * actually belongs to that category (and is still an active listing from an
 * approved seller). Without a scope, behavior is unchanged for the homepage.
 */
export async function resolveFeaturedProduct(
  sellerProfileId: string,
  featuredProductId: string | null,
  scope?: { categoryIds: string[] },
) {
  const categoryScope: Prisma.ProductWhereInput = scope
    ? {
        categoryId: { in: scope.categoryIds },
        inventoryCount: { gt: 0 },
      }
    : {};

  if (featuredProductId) {
    const pinned = await prisma.product.findFirst({
      where: { id: featuredProductId, sellerProfileId, ...categoryScope },
      include: featuredProductInclude,
    });
    // A pinned piece that exists but is not publicly listable stays hidden.
    // A pin that is simply outside this category falls through to another
    // in-stock piece from the same seller.
    if (pinned) {
      return sellerListingsArePublic(pinned.sellerProfile) ? pinned : null;
    }
  }
  return prisma.product.findFirst({
    where: { sellerProfileId, sellerProfile: publicSellerWhere(), ...categoryScope },
    orderBy: { marketingPriority: "asc" },
    include: featuredProductInclude,
  });
}
