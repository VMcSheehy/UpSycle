// Gallery works are credited to a roster artist and represented by the gallery.
// The sale still pays the gallery shop. This file stays free of Prisma so the
// listing form can share the same rules.

import { sellerDisplayName } from "@/lib/format";

export const GALLERY_ARTIST_REQUIRED =
  "Choose an approved gallery artist. Each artist is reviewed individually.";

export const GALLERY_ARTIST_NOT_APPROVED = "That artist is not approved for this gallery yet.";

export const ROSTER_BIO_MAX = 400;

const MAX_SLUG_LENGTH = 60;
const COMBINING_DIACRITICS = /[̀-ͯ]/g;

export interface RosterArtistRow {
  galleryProfileId: string;
  approvalStatus: string;
}

export function rosterArtistSelectionError(input: {
  isGalleryShop: boolean;
  galleryArtistId: string | null | undefined;
  artist: RosterArtistRow | null;
  galleryProfileId: string | null;
}): string | null {
  if (!input.isGalleryShop) return null;
  const id = input.galleryArtistId?.trim() ?? "";
  if (!id) return GALLERY_ARTIST_REQUIRED;
  if (
    !input.artist ||
    !input.galleryProfileId ||
    input.artist.galleryProfileId !== input.galleryProfileId ||
    input.artist.approvalStatus !== "APPROVED"
  ) {
    return GALLERY_ARTIST_NOT_APPROVED;
  }
  return null;
}

export function rosterProfileErrors(input: { bio?: string | null }): string[] {
  if (input.bio == null) return [];
  if (input.bio.trim().length > ROSTER_BIO_MAX) {
    return [`A short bio is ${ROSTER_BIO_MAX} characters or fewer.`];
  }
  return [];
}

function slugifyName(input: string): string {
  const base = input
    .toLowerCase()
    .normalize("NFKD")
    .replace(COMBINING_DIACRITICS, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/, "");
  return base || "artist";
}

/** Unique slugs for a new roster, in the same order as the names. */
export function assignRosterSlugs(names: string[], taken: Iterable<string> = []): string[] {
  const used = new Set(taken);
  return names.map((name) => {
    const root = slugifyName(name);
    let candidate = root;
    let suffix = 2;
    while (used.has(candidate)) {
      candidate = `${root}-${suffix}`;
      suffix += 1;
    }
    used.add(candidate);
    return candidate;
  });
}

export interface GalleryArtistCredit {
  name: string;
  slug: string;
  approvalStatus?: string;
  galleryProfile: { galleryName: string; slug: string };
}

export interface WorkCredit {
  creatorName: string;
  creatorHref: string | null;
  representedByName: string | null;
  representedByHref: string | null;
  /** One line for cart, checkout, and receipts. */
  line: string;
  /** Shop that receives the sale. A gallery work pays the gallery shop. */
  payoutSellerProfileId: string;
  askGoesToGallery: boolean;
}

export function workCredit(input: {
  sellerProfileId: string;
  sellerSlug?: string | null;
  sellerPersonalName: string;
  galleryName?: string | null;
  gallerySlug?: string | null;
  galleryArtist?: GalleryArtistCredit | null;
}): WorkCredit {
  const artist = input.galleryArtist;
  const approved = !artist?.approvalStatus || artist.approvalStatus === "APPROVED";
  if (artist && approved && artist.name.trim()) {
    const galleryName = artist.galleryProfile.galleryName;
    const galleryHref = `/galleries/${artist.galleryProfile.slug}`;
    return {
      creatorName: artist.name.trim(),
      creatorHref: `/galleries/${artist.galleryProfile.slug}/artists/${artist.slug}`,
      representedByName: galleryName,
      representedByHref: galleryHref,
      line: `${artist.name.trim()}, represented by ${galleryName}`,
      payoutSellerProfileId: input.sellerProfileId,
      askGoesToGallery: true,
    };
  }

  if (input.galleryName && input.gallerySlug) {
    return {
      creatorName: input.galleryName,
      creatorHref: `/galleries/${input.gallerySlug}`,
      representedByName: null,
      representedByHref: null,
      line: input.galleryName,
      payoutSellerProfileId: input.sellerProfileId,
      askGoesToGallery: true,
    };
  }

  const href = input.sellerSlug ? `/sellers/${input.sellerSlug}` : null;
  return {
    creatorName: input.sellerPersonalName,
    creatorHref: href,
    representedByName: null,
    representedByHref: null,
    line: input.sellerPersonalName,
    payoutSellerProfileId: input.sellerProfileId,
    askGoesToGallery: false,
  };
}

export function creditFromListing(input: {
  sellerProfileId: string;
  sellerProfile: {
    slug?: string | null;
    user: { firstName: string | null; lastName: string | null; email: string };
    galleryShop?: { galleryName: string; slug: string } | null;
  };
  galleryArtist?: GalleryArtistCredit | null;
}): WorkCredit {
  return workCredit({
    sellerProfileId: input.sellerProfileId,
    sellerSlug: input.sellerProfile.slug,
    sellerPersonalName: sellerDisplayName(input.sellerProfile),
    galleryName: input.sellerProfile.galleryShop?.galleryName ?? null,
    gallerySlug: input.sellerProfile.galleryShop?.slug ?? null,
    galleryArtist: input.galleryArtist ?? null,
  });
}

export function orderLineParts(input: {
  artistCreditName?: string | null;
  galleryCreditName?: string | null;
  galleryArtist?: { name: string; galleryProfile?: { galleryName: string } | null } | null;
  sellerPersonalName: string;
  sellerIsGallery?: boolean;
  galleryShopName?: string | null;
}): { artist: string; gallery: string | null } {
  const artist =
    input.artistCreditName?.trim() ||
    input.galleryArtist?.name?.trim() ||
    "";
  const gallery =
    input.galleryCreditName?.trim() ||
    input.galleryArtist?.galleryProfile?.galleryName?.trim() ||
    (input.sellerIsGallery ? input.galleryShopName?.trim() || "" : "");
  if (artist && gallery && artist !== gallery) return { artist, gallery };
  if (artist) return { artist, gallery: null };
  if (gallery) return { artist: gallery, gallery: null };
  if (input.sellerIsGallery) return { artist: input.galleryShopName?.trim() || "Gallery", gallery: null };
  return { artist: input.sellerPersonalName, gallery: null };
}

export function orderLineCredit(input: Parameters<typeof orderLineParts>[0]): string {
  const parts = orderLineParts(input);
  if (parts.gallery) return `${parts.artist}, represented by ${parts.gallery}`;
  return parts.artist;
}

/** Text search includes the roster artist so a name finds that artist's works. */
export function listingSearchText(input: {
  title: string;
  description: string;
  artistName?: string | null;
}): string {
  return `${input.title} ${input.description} ${input.artistName ?? ""}`.trim();
}

export function artistNameMatches(artistName: string | null | undefined, query: string | undefined): boolean {
  const needle = query?.trim().toLowerCase();
  if (!needle) return true;
  if (!artistName) return false;
  return artistName.toLowerCase().includes(needle);
}
