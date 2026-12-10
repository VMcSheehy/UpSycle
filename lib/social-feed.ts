import { safePublicUrl } from "@/lib/social-links";

export interface FeedSortable {
  pinned: boolean;
  sortOrder: number;
  createdAt: Date;
}

/** Pinned posts first, then the admin order, then newest. */
export function compareFeedPosts(a: FeedSortable, b: FeedSortable): number {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
  if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
  return b.createdAt.getTime() - a.createdAt.getTime();
}

export function feedHref(post: {
  targetType: string;
  productId: string | null;
  sellerSlug: string | null;
  categorySlug: string | null;
  targetUrl: string | null;
}): string | null {
  switch (post.targetType) {
    case "LISTING":
      return post.productId ? `/products/${post.productId}` : null;
    case "ARTIST":
      return post.sellerSlug ? `/sellers/${post.sellerSlug}` : null;
    case "CATEGORY":
      return post.categorySlug ? `/browse/${post.categorySlug}` : null;
    case "HOME":
      return "/";
    case "URL":
      return post.targetUrl ? safePublicUrl(post.targetUrl) : null;
    default:
      return null;
  }
}

export function safeImageUrl(value: string): string | null {
  return safePublicUrl(value);
}

const MAX_FEED_IMAGE_BYTES = 5 * 1024 * 1024;

export function feedImageLimit(): number {
  return MAX_FEED_IMAGE_BYTES;
}

export function imageExtensionForBytes(bytes: Uint8Array): "jpg" | "png" | "webp" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "webp";
  }
  return null;
}
