import { NextRequest, NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { blockUser, unblockUser } from "@/lib/messages/threads";
import { consumeRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

async function readUserId(request: NextRequest): Promise<string | null> {
  try {
    const body = (await request.json()) as { userId?: unknown };
    return typeof body.userId === "string" ? body.userId : null;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (!consumeRateLimit(`block:${user.id}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many block updates. Please wait and try again." }, { status: 429 });
  }
  const userId = await readUserId(request);
  if (!userId) return NextResponse.json({ error: "A member is required." }, { status: 400 });
  const result = await blockUser(user.id, userId);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const userId = await readUserId(request);
  if (!userId) return NextResponse.json({ error: "A member is required." }, { status: 400 });
  await unblockUser(user.id, userId);
  return NextResponse.json({ ok: true });
}
