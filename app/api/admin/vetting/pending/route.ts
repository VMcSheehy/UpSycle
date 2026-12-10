// Vivian polls this when a webhook was missed. Bearer token VETTING_API_TOKEN.
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { listPendingForVivian } from "@/lib/application-pipeline";
import { bearerTokenMatches } from "@/lib/vetting";

export async function GET(request: NextRequest) {
  if (!bearerTokenMatches(request.headers.get("authorization"), process.env.VETTING_API_TOKEN)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const applications = await listPendingForVivian();
  return NextResponse.json({ applications });
}
