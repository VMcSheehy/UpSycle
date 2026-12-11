import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import {
  ATTRIBUTION_COOKIE,
  ATTRIBUTION_MAX_AGE_SECONDS,
  VISIT_HIT_COOKIE,
  VISIT_HIT_MAX_AGE_SECONDS,
  VISITOR_COOKIE,
  attributionJson,
  parseAttributionCookie,
  shouldRecordVisit,
  visitHitKey,
  type Attribution,
  type AttributionTouch,
} from "@/lib/attribution";
import { prisma } from "@/lib/prisma";

export function attributionCookieOptions(maxAge = ATTRIBUTION_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

/** Cookie read for route handlers. Returns null outside a request (tests). */
export async function readAttribution(): Promise<Attribution | null> {
  try {
    const store = await cookies();
    return parseAttributionCookie(store.get(ATTRIBUTION_COOKIE)?.value);
  } catch {
    return null;
  }
}

export async function attributionForWrite(): Promise<Prisma.InputJsonValue | undefined> {
  const value = attributionJson(await readAttribution());
  if (!value) return undefined;
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export function setAttributionCookie(response: NextResponse, value: string): void {
  response.cookies.set(ATTRIBUTION_COOKIE, value, attributionCookieOptions());
}

/** One visit per visitor, path, and campaign for a few hours. */
export async function recordSocialVisit(
  response: NextResponse,
  touch: AttributionTouch,
  path: string,
): Promise<boolean> {
  if (!shouldRecordVisit(touch)) return false;
  let existingHit: string | undefined;
  let existingVisitor: string | undefined;
  try {
    const store = await cookies();
    existingHit = store.get(VISIT_HIT_COOKIE)?.value;
    existingVisitor = store.get(VISITOR_COOKIE)?.value;
  } catch {
    existingHit = undefined;
  }
  const hit = visitHitKey(touch, path);
  if (existingHit === hit) return false;
  const visitorId = existingVisitor || crypto.randomUUID();
  response.cookies.set(VISITOR_COOKIE, visitorId, attributionCookieOptions(60 * 60 * 24 * 365));
  response.cookies.set(VISIT_HIT_COOKIE, hit, attributionCookieOptions(VISIT_HIT_MAX_AGE_SECONDS));
  try {
    await prisma.socialVisit.create({
      data: {
        visitorId,
        path,
        source: touch.source,
        medium: touch.medium,
        campaign: touch.campaign,
        content: touch.content,
        referrer: touch.referrer,
      },
    });
  } catch (err) {
    console.error("Could not record social visit", err);
  }
  return true;
}
