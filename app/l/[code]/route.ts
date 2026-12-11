import { NextResponse, type NextRequest } from "next/server";

import {
  ATTRIBUTION_COOKIE,
  externalReferrer,
  mergeAttribution,
  parseAttributionCookie,
  serializeAttribution,
  type AttributionTouch,
} from "@/lib/attribution";
import { readAttribution, recordSocialVisit, setAttributionCookie } from "@/lib/attribution-request";
import { prisma } from "@/lib/prisma";
import { socialRedirectUrl } from "@/lib/social-links";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  if (!/^[a-z0-9]{4,16}$/.test(code)) {
    return new NextResponse("Not found", { status: 404 });
  }

  const link = await prisma.socialLink.findUnique({ where: { code } });
  if (!link) return new NextResponse("Not found", { status: 404 });

  const destination = socialRedirectUrl(request.url, link);
  if (!destination) return new NextResponse("Not found", { status: 404 });

  const touch: AttributionTouch = {
    source: link.platform,
    medium: link.medium,
    campaign: link.campaign,
    content: link.content,
    referrer: externalReferrer(request.headers.get("referer"), request.headers.get("host")),
  };
  const current = (await readAttribution()) ?? parseAttributionCookie(request.cookies.get(ATTRIBUTION_COOKIE)?.value);
  const merged = mergeAttribution(current, touch);
  const response = NextResponse.redirect(destination, 302);
  setAttributionCookie(response, serializeAttribution(merged));
  await recordSocialVisit(response, merged.last, destination.pathname);
  return response;
}
