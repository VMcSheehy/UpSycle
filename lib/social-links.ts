// Short social links. /l/<code> redirects to the real page with UTM parameters.

export const SOCIAL_PLATFORMS = [
  { id: "instagram", label: "Instagram" },
  { id: "tiktok", label: "TikTok" },
  { id: "pinterest", label: "Pinterest" },
  { id: "facebook", label: "Facebook" },
] as const;

export type SocialPlatformId = (typeof SOCIAL_PLATFORMS)[number]["id"];
export const SOCIAL_MEDIUM = "social";

const CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function makeSocialCode(randomByte: (index: number) => number, length = 7): string {
  let code = "";
  for (let index = 0; index < length; index += 1) {
    code += CODE_ALPHABET[randomByte(index) % CODE_ALPHABET.length];
  }
  return code;
}

export function randomSocialCode(): string {
  const bytes = new Uint8Array(7);
  crypto.getRandomValues(bytes);
  return makeSocialCode((index) => bytes[index] ?? 0);
}

export function normalizeCampaign(value: string): string | null {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return cleaned.length > 0 ? cleaned : null;
}

export function contentLabel(value: string): string {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return cleaned || "link";
}

export function normalizePlatform(value: string): SocialPlatformId | null {
  const id = value.trim().toLowerCase();
  return SOCIAL_PLATFORMS.some((platform) => platform.id === id) ? (id as SocialPlatformId) : null;
}

export function safeInternalPath(path: string): string | null {
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  if (path.includes("\\") || path.includes("\n") || path.includes("\0") || path.includes("..")) return null;
  return path.slice(0, 300);
}

/** A site path or an http(s) URL. Used for feed images and explicit link targets. */
export function safePublicUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/")) return safeInternalPath(trimmed);
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString().slice(0, 500);
  } catch {
    return null;
  }
}

export type SocialTargetKind = "listing" | "artist" | "category" | "home" | "url";

export function socialTargetPath(input: {
  targetType: SocialTargetKind;
  productId?: string | null;
  sellerSlug?: string | null;
  categorySlug?: string | null;
  url?: string | null;
}): { targetPath: string; content: string } | { error: string } {
  switch (input.targetType) {
    case "listing": {
      const productId = input.productId?.trim() ?? "";
      if (!productId || productId.length > 80 || productId.includes("/") || productId.includes("..")) {
        return { error: "Choose a listing." };
      }
      return { targetPath: `/products/${productId}`, content: "listing" };
    }
    case "artist": {
      const slug = input.sellerSlug?.trim() ?? "";
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return { error: "Choose an artist." };
      return { targetPath: `/sellers/${slug}`, content: slug };
    }
    case "category": {
      const slug = input.categorySlug?.trim() ?? "";
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return { error: "Choose a category." };
      return { targetPath: `/browse/${slug}`, content: slug };
    }
    case "home":
      return { targetPath: "/", content: "home" };
    case "url": {
      const url = safePublicUrl(input.url ?? "");
      if (!url) return { error: "Enter a valid link." };
      return { targetPath: url, content: "link" };
    }
    default:
      return { error: "Choose a destination." };
  }
}

export interface SocialRedirectLink {
  targetPath: string;
  platform: string;
  medium: string;
  campaign: string;
  content: string | null;
}

/** Absolute URL the short link should redirect to, with UTM parameters attached. */
export function socialRedirectUrl(requestUrl: string, link: SocialRedirectLink): URL | null {
  let dest: URL;
  if (link.targetPath.startsWith("/") && !link.targetPath.startsWith("//")) {
    const path = safeInternalPath(link.targetPath);
    if (!path) return null;
    dest = new URL(path, requestUrl);
  } else {
    const external = safePublicUrl(link.targetPath);
    if (!external || external.startsWith("/")) return null;
    dest = new URL(external);
  }
  dest.searchParams.set("utm_source", link.platform);
  dest.searchParams.set("utm_medium", link.medium);
  dest.searchParams.set("utm_campaign", link.campaign);
  if (link.content) dest.searchParams.set("utm_content", link.content);
  return dest;
}
