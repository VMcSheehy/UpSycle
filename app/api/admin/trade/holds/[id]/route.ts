import { NextResponse, type NextRequest } from "next/server";

import { requireAdminApiUser } from "@/lib/auth";
import { captureTradeHold, releaseTradeHold } from "@/lib/trade-hold";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireAdminApiUser();
  if (authResult instanceof NextResponse) return authResult;
  const { id } = await context.params;
  let body: { action?: string };
  try {
    body = (await request.json()) as { action?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const result =
    body.action === "capture" ? await captureTradeHold(id) : body.action === "release" ? await releaseTradeHold(id) : null;
  if (!result) return NextResponse.json({ error: "Choose capture or release." }, { status: 400 });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ id, action: body.action });
}
