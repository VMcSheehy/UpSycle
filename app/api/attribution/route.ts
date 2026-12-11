import { NextResponse, type NextRequest } from "next/server";

import {
  mergeAttribution,
  sanitizeVisitPath,
  serializeAttribution,
  touchFromSearch,
  ATTRIBUTION_COOKIE,
  parseAttributionCookie,
} from "@/lib/attribution";
import { readAttribution, recordSocialVisit, setAttributionCookie } from "@/lib/attribution-request";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const search = new URLSearchParams();
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const) {
    const value = body[key];
    if (typeof value === "string" && value) search.set(key, value);
  }
  const referrer = typeof body.referrer === "string" ? body.referrer : null;
  const incoming = touchFromSearch(search, referrer, request.headers.get("host"));
  if (!incoming) return NextResponse.json({ ok: true, recorded: false });

  const current = (await readAttribution()) ?? parseAttributionCookie(request.cookies.get(ATTRIBUTION_COOKIE)?.value);
  const merged = mergeAttribution(current, incoming);
  const response = NextResponse.json({ ok: true });
  setAttributionCookie(response, serializeAttribution(merged));
  await recordSocialVisit(response, merged.last, sanitizeVisitPath(body.path));
  return response;
}
