// A sold piece stays on the public site for seven days, on every plan.
// The clock starts when a paid checkout takes the last unit.

export const SOLD_PUBLIC_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export function soldPublicUntil(soldAt: Date): Date {
  return new Date(soldAt.getTime() + SOLD_PUBLIC_DAYS * DAY_MS);
}

export function soldListingIsPublic(soldAt: Date | null | undefined, now = new Date()): boolean {
  if (!soldAt) return false;
  return now.getTime() < soldPublicUntil(soldAt).getTime();
}

export type ListingAvailability = "missing" | "available" | "sold";

/**
 * A product row that once existed stays on its URL. Browse still hides a sold
 * piece after seven days. The listing page itself does not 404: sold and
 * unavailable pieces render with a Sold badge and related works.
 */
export function listingAvailability(
  product: { inventoryCount: number; sellerIsPublic: boolean } | null,
): ListingAvailability {
  if (!product) return "missing";
  if (product.inventoryCount > 0 && product.sellerIsPublic) return "available";
  return "sold";
}

/** In stock, or sold within the last seven days. */
export function publicStockWhere(now = new Date()): {
  OR: Array<{ inventoryCount: { gt: number } } | { soldAt: { gt: Date } }>;
} {
  return {
    OR: [{ inventoryCount: { gt: 0 } }, { soldAt: { gt: new Date(now.getTime() - SOLD_PUBLIC_DAYS * DAY_MS) } }],
  };
}
