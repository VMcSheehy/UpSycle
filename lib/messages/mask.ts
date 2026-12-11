// Masks contact details and off-platform payment language in a message.
// Before a paid order, emails, phones, social handles, and outside URLs are
// covered, including forms like "name at gmail dot com". After a paid order,
// only payment-off-platform language stays covered. The original is returned
// only when something was covered, and only for admin storage.

export type MaskMode = "pre_purchase" | "post_purchase";

export type MaskFlagKind = "CONTACT" | "OFF_PLATFORM";

export interface MaskResult {
  body: string;
  /** The sender's text when it was changed. Null when nothing was covered. */
  originalBody: string | null;
  masked: boolean;
  notice: string | null;
  flagKinds: MaskFlagKind[];
}

export const CONTACT_NOTICE =
  "Until a work is acquired, contact details stay on UpSycle. We covered the private details in your note so the conversation can continue here.";

export const OFF_PLATFORM_NOTICE =
  "Sales stay on UpSycle. We covered the part of your note that pointed to a payment elsewhere. The rest was delivered.";

export const COMBINED_NOTICE =
  "Until a work is acquired, contact details and payment stay on UpSycle. We covered the private details in your note, including anything that pointed to a sale elsewhere.";

const CONTACT_PLACEHOLDER = "[held on UpSycle]";
const SALE_PLACEHOLDER = "[sale stays on UpSycle]";

const DOT = String.raw`(?:\.|\(\s*dot\s*\)|\[\s*dot\s*\]|\{\s*dot\s*\}|\bdot\b)`;
const AT = String.raw`(?:@|\(\s*at\s*\)|\[\s*at\s*\]|\{\s*at\s*\}|\bat\b)`;
const LABEL = String.raw`[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?`;
const TLD = String.raw`com|net|org|io|co|me|app|shop|store|art|us|uk|ca|info|biz|xyz|link|ly|be|tv|cc|studio|gallery`;

const EMAIL_RE = new RegExp(
  String.raw`\b[a-z0-9][a-z0-9._%+-]{0,64}\s*${AT}\s*${LABEL}(?:\s*${DOT}\s*${LABEL})*\s*${DOT}\s*(?:${TLD})\b`,
  "gi",
);
const DOMAIN_RE = new RegExp(
  String.raw`\b${LABEL}(?:\s*${DOT}\s*${LABEL})*\s*${DOT}\s*(?:${TLD})\b`,
  "gi",
);
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"')\]]+/gi;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-])?(?:\(\d{3}\)[\s.-]?|\d{3}[\s.-])\d{3}[\s.-]\d{4}\b/g;
const PHONE_DIGITS_RE = /(?<!\d)\+?\d{10,15}(?!\d)/g;
const PHONE_WORDS_RE =
  /\b(?:zero|oh|one|two|three|four|five|six|seven|eight|nine)(?:\s+(?:zero|oh|one|two|three|four|five|six|seven|eight|nine)){9,14}\b/gi;
const HANDLE_RE = /(?<![a-z0-9._%+-])@[a-z0-9][a-z0-9._]{1,30}\b/gi;
const SOCIAL_RE =
  /\b(?:instagram|insta|ig|facebook|fb|tiktok|snapchat|pinterest|linkedin|whatsapp|telegram|signal|discord|twitter)\b\s*[:@]?\s*@?[a-z0-9][a-z0-9._]{1,30}/gi;
const SOCIAL_ASK_RE = /\b(?:dm|message)\s+me\s+on\s+(?:instagram|facebook|tiktok|whatsapp|telegram|signal|twitter)\b/gi;
const OFF_PLATFORM_RES: RegExp[] = [
  /\bvenmo\b/gi,
  /\bpaypal\b/gi,
  /\bcash\s*app\b/gi,
  /\bzelle\b/gi,
  /\bwestern\s+union\b/gi,
  /\bmoneygram\b/gi,
  /\bbitcoin\b/gi,
  /\bcrypto\b/gi,
  /\busdt\b/gi,
  /\bwire\s+me\b/gi,
  /\bpay\s+(?:me|you)\s+on\b/gi,
  /\bbuy\s+direct\b/gi,
  /\boff[-\s]?platform\b/gi,
  /\betsy\b/gi,
  /\bshopify\b/gi,
  /\bpay\s+outside\b/gi,
  /\bskip\s+the\s+fees?\b/gi,
  /\bavoid\s+the\s+fees?\b/gi,
  /\bdirect\s+payment\b/gi,
  /\binvoice\s+me\b/gi,
];

const OFF_PLATFORM_HOSTS = [
  "venmo.com",
  "paypal.com",
  "paypal.me",
  "cash.app",
  "zelle.com",
  "etsy.com",
  "shopify.com",
  "square.com",
  "wise.com",
  "westernunion.com",
  "moneygram.com",
  "coinbase.com",
];

type SpanKind = "contact" | "off_platform" | "allowed";

interface Span {
  start: number;
  end: number;
  kind: SpanKind;
}

function hostAllowed(host: string): boolean {
  const normalized = host.toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
  if (normalized === "localhost" || normalized.endsWith(".localhost")) return true;
  if (normalized === "upsyclemarket.com" || normalized.endsWith(".upsyclemarket.com")) return true;
  if (normalized === "upsycle.test" || normalized.endsWith(".upsycle.test")) return true;
  return false;
}

function hostIsOffPlatform(host: string): boolean {
  const normalized = host.toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
  return OFF_PLATFORM_HOSTS.some(
    (blocked) => normalized === blocked || normalized.endsWith(`.${blocked}`),
  );
}

function unwrapObfuscation(value: string): string {
  return value
    .replace(/\(\s*at\s*\)|\[\s*at\s*\]|\{\s*at\s*\}|\bat\b/gi, "@")
    .replace(/\(\s*dot\s*\)|\[\s*dot\s*\]|\{\s*dot\s*\}|\bdot\b/gi, ".")
    .replace(/\s+/g, "")
    .replace(/\.+/g, ".")
    .toLowerCase();
}

function emailDomain(value: string): string | null {
  const normalized = unwrapObfuscation(value);
  const at = normalized.lastIndexOf("@");
  if (at < 1) return null;
  return normalized.slice(at + 1);
}

function collect(text: string, re: RegExp, kind: SpanKind): Span[] {
  const spans: Span[] = [];
  for (const match of text.matchAll(re)) {
    if (match.index == null) continue;
    const value = match[0].replace(/[.,;:!?)]+$/g, "");
    if (!value) continue;
    spans.push({ start: match.index, end: match.index + value.length, kind });
  }
  return spans;
}

function containedBy(span: Span, covers: Span[]): boolean {
  return covers.some((cover) => span.start >= cover.start && span.end <= cover.end);
}

function merge(spans: Span[]): Span[] {
  const sorted = [...spans].sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: Span[] = [];
  for (const span of sorted) {
    const last = merged[merged.length - 1];
    if (!last || span.start > last.end) {
      merged.push({ ...span });
      continue;
    }
    last.end = Math.max(last.end, span.end);
    if (span.kind === "off_platform" || last.kind === "off_platform") last.kind = "off_platform";
  }
  return merged;
}

export function maskMessage(input: string, mode: MaskMode): MaskResult {
  const text = input.trim();
  const allowed: Span[] = [];
  const found: Span[] = [];

  for (const span of collect(text, EMAIL_RE, "contact")) {
    const domain = emailDomain(text.slice(span.start, span.end));
    if (domain && hostAllowed(domain)) allowed.push({ ...span, kind: "allowed" });
    else if (mode === "pre_purchase") found.push(span);
  }

  for (const span of collect(text, URL_RE, "contact")) {
    const raw = text.slice(span.start, span.end);
    let host: string | null = null;
    try {
      host = new URL(raw.startsWith("http") ? raw : `https://${raw}`).hostname;
    } catch {
      host = null;
    }
    if (host && hostAllowed(host)) {
      allowed.push({ ...span, kind: "allowed" });
      continue;
    }
    if (host && hostIsOffPlatform(host)) {
      found.push({ ...span, kind: "off_platform" });
      continue;
    }
    if (mode === "pre_purchase") found.push(span);
  }

  for (const span of collect(text, DOMAIN_RE, "contact")) {
    const host = unwrapObfuscation(text.slice(span.start, span.end));
    if (hostAllowed(host)) {
      allowed.push({ ...span, kind: "allowed" });
      continue;
    }
    if (hostIsOffPlatform(host)) {
      found.push({ ...span, kind: "off_platform" });
      continue;
    }
    if (mode === "pre_purchase") found.push(span);
  }

  if (mode === "pre_purchase") {
    found.push(
      ...collect(text, PHONE_RE, "contact"),
      ...collect(text, PHONE_DIGITS_RE, "contact"),
      ...collect(text, PHONE_WORDS_RE, "contact"),
      ...collect(text, HANDLE_RE, "contact").filter((span) => {
        const handle = text.slice(span.start, span.end).toLowerCase();
        return handle !== "@upsycle" && handle !== "@upsyclemarket";
      }),
      ...collect(text, SOCIAL_RE, "contact"),
      ...collect(text, SOCIAL_ASK_RE, "contact"),
    );
  }

  for (const re of OFF_PLATFORM_RES) {
    found.push(...collect(text, re, "off_platform"));
  }

  const actionable = found.filter((span) => !containedBy(span, allowed));
  const spans = merge(actionable);
  if (spans.length === 0) {
    return { body: text, originalBody: null, masked: false, notice: null, flagKinds: [] };
  }

  let body = text;
  for (const span of [...spans].sort((a, b) => b.start - a.start)) {
    const placeholder = span.kind === "off_platform" ? SALE_PLACEHOLDER : CONTACT_PLACEHOLDER;
    body = `${body.slice(0, span.start)}${placeholder}${body.slice(span.end)}`;
  }
  body = body
    .replace(/\[sale stays on UpSycle\](?:\s+(?:and\s+)?\[sale stays on UpSycle\])+/g, SALE_PLACEHOLDER)
    .replace(/\[held on UpSycle\](?:\s+(?:and\s+)?\[held on UpSycle\])+/g, CONTACT_PLACEHOLDER)
    .replace(/\s{2,}/g, " ")
    .trim();

  const flagKinds: MaskFlagKind[] = [];
  if (spans.some((span) => span.kind === "contact")) flagKinds.push("CONTACT");
  if (spans.some((span) => span.kind === "off_platform")) flagKinds.push("OFF_PLATFORM");

  let notice = CONTACT_NOTICE;
  if (flagKinds.includes("CONTACT") && flagKinds.includes("OFF_PLATFORM")) notice = COMBINED_NOTICE;
  else if (flagKinds.includes("OFF_PLATFORM")) notice = OFF_PLATFORM_NOTICE;

  return {
    body,
    originalBody: input.trim(),
    masked: true,
    notice,
    flagKinds,
  };
}

/** Drops the admin-only original before a participant response is built. */
export function withoutOriginal<T extends { originalBody?: string | null }>(
  message: T,
): Omit<T, "originalBody"> {
  const rest = { ...message };
  delete rest.originalBody;
  return rest;
}
