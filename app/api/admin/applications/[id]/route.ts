export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { applyOwnerAction } from "@/lib/application-pipeline";
import { requireAdminApiUser } from "@/lib/auth";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireAdminApiUser();
  if (authResult instanceof NextResponse) return authResult;
  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const result = await applyOwnerAction(id, authResult.email, body);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ id, status: result.status });
}
