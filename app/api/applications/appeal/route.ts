export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { submitAppeal } from "@/lib/application-pipeline";
import { parseAppealInput } from "@/lib/vetting";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = parseAppealInput(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const result = await submitAppeal(parsed);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
