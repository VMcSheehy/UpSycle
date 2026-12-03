export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { setEmailPreference } from "@/lib/newsletter";
import { getSiteUrl } from "@/lib/site-url";

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const token = String(form.get("token") ?? "").trim();
  const op = String(form.get("op") ?? "");
  if (!token || (op !== "in" && op !== "out")) {
    return NextResponse.json({ error: "This preference link is not valid." }, { status: 400 });
  }
  const updated = await setEmailPreference(token, op === "in");
  if (!updated) {
    return NextResponse.json({ error: "This preference link is not valid." }, { status: 404 });
  }
  let origin = request.nextUrl.origin;
  try {
    origin = getSiteUrl();
  } catch {
    origin = request.nextUrl.origin;
  }
  return NextResponse.redirect(new URL(`/newsletter/preferences?token=${encodeURIComponent(token)}`, origin), 303);
}
