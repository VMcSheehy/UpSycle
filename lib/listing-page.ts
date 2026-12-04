export const LISTING_PAGE_SIZE = 12;
export const PREVIEW_COUNT = 4;

export function listingWindow(page: number, total: number, pageSize = LISTING_PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safe = Math.min(Math.max(1, page), totalPages);
  return { page: safe, totalPages, skip: (safe - 1) * pageSize, take: pageSize, total };
}

export function pageParam(value: string | undefined): number {
  const page = Number.parseInt(value ?? "1", 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}
