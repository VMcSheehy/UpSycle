// First-touch and last-touch attribution for social landings.
// Stored in an httpOnly cookie and copied onto orders, applications, and signups.
// No third-party tracker is involved.

export const ATTRIBUTION_COOKIE = "upsycle_attr";
export const VISITOR_COOKIE = "upsycle_vid";
export const VISIT_HIT_COOKIE = "upsycle_hit";
export const ATTRIBUTION_MAX_AGE_SECONDS = 60 * 60 * 24 * 90;
export const VISIT_HIT_MAX_AGE_SECONDS = 60 * 60 * 6;

const MAX_FIELD = 120;

export interface AttributionTouch {
  source: string | null;
  medium: string | null;
  campaign: string | null;
  content: string | null;
  referrer: string | null;
}

export interface Attribution {
  first: AttributionTouch;
  last: AttributionTouch;
}

export function emptyTouch(): AttributionTouch {
  return { source: null, medium: null, campaign: null, content: null, referrer: null };
}

export function cleanAttributionField(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/[\u0000-\u001f]/g, "").slice(0, MAX_FIELD);
  return trimmed.length > 0 ? trimmed : null;
}

export function touchHasCampaign(touch: AttributionTouch): boolean {
  return Boolean(touch.source || touch.medium || touch.campaign || touch.content);
}

export function touchHasSignal(touch: AttributionTouch): boolean {
  return touchHasCampaign(touch) || Boolean(touch.referrer);
}

/** Drop same-site and non-http referrers. Query strings stay off the cookie. */
export function externalReferrer(referrer: string | null | undefined, siteHost: string | null): string | null {
  if (!referrer) return null;
  let url: URL;
  try {
    url = new URL(referrer);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (siteHost && url.host.toLowerCase() === siteHost.toLowerCase()) return null;
  return `${url.origin}${url.pathname}`.slice(0, 200);
}

export function touchFromSearch(
  search: { get(name: string): string | null },
  referrer: string | null | undefined,
  siteHost: string | null,
): AttributionTouch | null {
  const touch: AttributionTouch = {
    source: cleanAttributionField(search.get("utm_source")),
    medium: cleanAttributionField(search.get("utm_medium")),
    campaign: cleanAttributionField(search.get("utm_campaign")),
    content: cleanAttributionField(search.get("utm_content")),
    referrer: externalReferrer(referrer, siteHost),
  };
  return touchHasSignal(touch) ? touch : null;
}

function asTouch(value: unknown): AttributionTouch | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  return {
    source: cleanAttributionField(record.source),
    medium: cleanAttributionField(record.medium),
    campaign: cleanAttributionField(record.campaign),
    content: cleanAttributionField(record.content),
    referrer: cleanAttributionField(record.referrer),
  };
}

export function attributionFromUnknown(value: unknown): Attribution | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const first = asTouch(record.first);
  const last = asTouch(record.last);
  if (!first || !last) return null;
  if (!touchHasSignal(first) && !touchHasSignal(last)) return null;
  return { first, last };
}

export function parseAttributionCookie(raw: string | null | undefined): Attribution | null {
  if (!raw) return null;
  try {
    return attributionFromUnknown(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function serializeAttribution(value: Attribution): string {
  return JSON.stringify({ first: value.first, last: value.last });
}

export function attributionsEqual(a: Attribution | null, b: Attribution | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return serializeAttribution(a) === serializeAttribution(b);
}

/**
 * First campaign touch sticks. A referrer-only first touch is replaced by the
 * first landing that actually carries UTM parameters, so a short-link hop
 * does not lock the first touch before the campaign is known. Later campaigns
 * update last touch only.
 */
export function mergeAttribution(current: Attribution | null, incoming: AttributionTouch): Attribution {
  const previousLast = current?.last ?? emptyTouch();
  const last: AttributionTouch = touchHasCampaign(incoming)
    ? {
        source: incoming.source,
        medium: incoming.medium,
        campaign: incoming.campaign,
        content: incoming.content,
        referrer: incoming.referrer ?? previousLast.referrer,
      }
    : {
        source: previousLast.source,
        medium: previousLast.medium,
        campaign: previousLast.campaign,
        content: previousLast.content,
        referrer: incoming.referrer ?? previousLast.referrer,
      };

  const previousFirst = current?.first;
  const first =
    previousFirst && touchHasCampaign(previousFirst)
      ? previousFirst
      : touchHasCampaign(last)
        ? last
        : previousFirst && touchHasSignal(previousFirst)
          ? previousFirst
          : last;

  return { first, last };
}

export function attributionJson(value: Attribution | null): { first: AttributionTouch; last: AttributionTouch } | undefined {
  if (!value) return undefined;
  if (!touchHasSignal(value.first) && !touchHasSignal(value.last)) return undefined;
  return { first: value.first, last: value.last };
}

export function shouldRecordVisit(touch: AttributionTouch): boolean {
  return touchHasCampaign(touch);
}

export function sanitizeVisitPath(value: unknown): string {
  if (typeof value !== "string") return "/";
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\n") || value.includes("\\")) return "/";
  return value.slice(0, 200);
}

export function visitHitKey(touch: AttributionTouch, path: string): string {
  return [touch.source ?? "", touch.medium ?? "", touch.campaign ?? "", touch.content ?? "", path].join("|").slice(0, 180);
}

export function nextAttributionCookie(
  currentRaw: string | null | undefined,
  search: { get(name: string): string | null },
  referrer: string | null | undefined,
  siteHost: string | null,
): string | null {
  const incoming = touchFromSearch(search, referrer, siteHost);
  if (!incoming) return null;
  const current = parseAttributionCookie(currentRaw);
  const merged = mergeAttribution(current, incoming);
  if (attributionsEqual(current, merged)) return null;
  return serializeAttribution(merged);
}
