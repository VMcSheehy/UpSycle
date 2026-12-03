// One-click unsubscribe (RFC 8058). Mail clients POST here. A GET must not
// unsubscribe, because some clients prefetch links.
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { setEmailPreference } from "@/lib/newsletter";

export async function POST(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token")?.trim() ?? "";
  if (!token) {
    return NextResponse.json({ error: "Missing token." }, { status: 400 });
  }
  await setEmailPreference(token, false);
  return NextResponse.json({ ok: true });
}
