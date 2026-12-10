export function listingScopeKey(productId: string, buyerId: string): string {
  return `listing:${productId}:${buyerId}`;
}

export function orderScopeKey(orderId: string, counterpartyUserId: string): string {
  return `order:${orderId}:${counterpartyUserId}`;
}

export interface ListingRouteInput {
  sellerUserId: string;
  galleryUserId: string | null;
  galleryProfileId: string | null;
}

/** Gallery-listed works are answered by the gallery. Everyone else reaches the artist. */
export function routeListingThread(input: ListingRouteInput): {
  counterpartyUserId: string;
  galleryProfileId: string | null;
  routedToGallery: boolean;
} {
  if (input.galleryUserId && input.galleryProfileId) {
    return {
      counterpartyUserId: input.galleryUserId,
      galleryProfileId: input.galleryProfileId,
      routedToGallery: true,
    };
  }
  return {
    counterpartyUserId: input.sellerUserId,
    galleryProfileId: null,
    routedToGallery: false,
  };
}

export const MESSAGE_MAX_CHARS = 2000;
export const MESSAGE_MAX_ATTACHMENTS = 4;
export const MESSAGE_RATE_LIMIT = 20;
export const MESSAGE_RATE_WINDOW_MS = 10 * 60 * 1000;
export const THREAD_RATE_LIMIT = 8;
export const THREAD_RATE_WINDOW_MS = 60 * 60 * 1000;

export const COMMISSION_MIN_DEPOSIT_CENTS = 5_000;
export const COMMISSION_MAX_DEPOSIT_CENTS = 2_000_000;

export function commissionOffersEnabled(): boolean {
  return process.env.COMMISSION_OFFERS_ENABLED === "true";
}

/** The artist is paid the deposit. The buyer service fee stays with UpSycle. */
export function commissionTransferAmountCents(depositCents: number): number {
  return depositCents;
}
