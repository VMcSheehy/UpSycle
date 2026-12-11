// Terms versions recorded at signup. The pages are placeholders until counsel
// writes the agreements. A newer version forces a fresh acceptance.

export const TERMS_VERSION = "2026-12-11";
export const PRIVACY_VERSION = "2026-08-25";
export const SELLER_AGREEMENT_VERSION = "2026-12-11";
export const GALLERY_AGREEMENT_VERSION = "2026-12-11";
export const TRADE_TERMS_VERSION = "2026-12-03";

export type TermsDocument =
  | "TERMS"
  | "PRIVACY"
  | "SELLER_AGREEMENT"
  | "GALLERY_AGREEMENT"
  | "TRADE_TERMS";

export type SignupPathId = "ARTIST" | "GALLERY" | "DESIGNER" | "COLLECTOR";

export interface TermsRequirement {
  document: TermsDocument;
  version: string;
  href: string;
  label: string;
}

const TERMS: TermsRequirement = {
  document: "TERMS",
  version: TERMS_VERSION,
  href: "/terms",
  label: "Terms & Conditions",
};

const PRIVACY: TermsRequirement = {
  document: "PRIVACY",
  version: PRIVACY_VERSION,
  href: "/privacy",
  label: "Privacy Policy",
};

const ROLE_TERMS: Record<Exclude<SignupPathId, "COLLECTOR">, TermsRequirement> = {
  ARTIST: {
    document: "SELLER_AGREEMENT",
    version: SELLER_AGREEMENT_VERSION,
    href: "/terms/seller",
    label: "Seller Agreement",
  },
  GALLERY: {
    document: "GALLERY_AGREEMENT",
    version: GALLERY_AGREEMENT_VERSION,
    href: "/terms/gallery",
    label: "Gallery Agreement",
  },
  DESIGNER: {
    document: "TRADE_TERMS",
    version: TRADE_TERMS_VERSION,
    href: "/terms/trade",
    label: "Trade Terms",
  },
};

export function requiredTerms(path: SignupPathId): TermsRequirement[] {
  if (path === "COLLECTOR") return [TERMS, PRIVACY];
  return [TERMS, PRIVACY, ROLE_TERMS[path]];
}

export function missingTerms(
  accepted: Array<{ document: string; version: string }>,
  path: SignupPathId,
): string[] {
  return requiredTerms(path)
    .filter((doc) => !accepted.some((row) => row.document === doc.document && row.version === doc.version))
    .map((doc) => doc.document);
}

const PATH_FROM_QUERY: Record<string, SignupPathId> = {
  artist: "ARTIST",
  gallery: "GALLERY",
  designer: "DESIGNER",
  collector: "COLLECTOR",
  ARTIST: "ARTIST",
  GALLERY: "GALLERY",
  DESIGNER: "DESIGNER",
  COLLECTOR: "COLLECTOR",
};

export function parseSignupPath(value: string | null | undefined): SignupPathId | null {
  if (!value) return null;
  return PATH_FROM_QUERY[value] ?? null;
}

export function signupPathQuery(path: SignupPathId): string {
  return path.toLowerCase();
}
