export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { isLikelyEmail, normalizeEmail, upsertNewsletterOptIn } from "@/lib/newsletter";
import { prisma } from "@/lib/prisma";
import { AUTH_WINDOW_MS, rateLimitResponse, SIGNUP_LIMIT } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  const limited = rateLimitResponse(request, "newsletter", SIGNUP_LIMIT, AUTH_WINDOW_MS);
  if (limited) return limited;

  let body: { email?: unknown };
  try {
    body = (await request.json()) as { email?: unknown };
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const email = typeof body.email === "string" ? normalizeEmail(body.email) : "";
  if (!isLikelyEmail(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  await upsertNewsletterOptIn(prisma, { email, source: "footer" });
  return NextResponse.json({
    ok: true,
    message: "You are on the list. The weekly letter arrives when there are featured artists to share.",
  });
}
