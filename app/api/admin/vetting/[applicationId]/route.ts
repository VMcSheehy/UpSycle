// Vivian posts a verdict here. Bearer token VETTING_API_TOKEN. The owner
// session is not accepted on this route.
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { receiveVettingVerdict } from "@/lib/application-pipeline";
import { bearerTokenMatches } from "@/lib/vetting";

export async function POST(request: NextRequest, context: { params: Promise<{ applicationId: string }> }) {
  if (!bearerTokenMatches(request.headers.get("authorization"), process.env.VETTING_API_TOKEN)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const { applicationId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const result = await receiveVettingVerdict(applicationId, body);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ applicationId, status: result.status });
}
