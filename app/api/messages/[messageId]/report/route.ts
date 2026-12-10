import { NextRequest, NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { reportMessage } from "@/lib/messages/threads";
import { consumeRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: Promise<{ messageId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (!consumeRateLimit(`report:${user.id}`, 20, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many reports. Please wait and try again." }, { status: 429 });
  }
  const { messageId } = await params;
  let note: string | null = null;
  try {
    const body = (await request.json()) as { note?: unknown };
    if (typeof body.note === "string" && body.note.trim()) note = body.note.trim().slice(0, 500);
  } catch {
    note = null;
  }
  const result = await reportMessage({ messageId, reporterId: user.id, note });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
