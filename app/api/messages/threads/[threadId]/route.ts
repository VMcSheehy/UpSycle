import { NextRequest, NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { validateMessageDraft } from "@/lib/messages/access";
import { MESSAGE_RATE_LIMIT, MESSAGE_RATE_WINDOW_MS } from "@/lib/messages/keys";
import { appendMessage } from "@/lib/messages/threads";
import { consumeRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: Promise<{ threadId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const { threadId } = await params;

  let payload: { body?: unknown; attachments?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const draft = validateMessageDraft(payload.body, payload.attachments ?? [], user.id);
  if (!draft.ok) return NextResponse.json({ error: draft.error }, { status: 400 });
  if (!consumeRateLimit(`message:${user.id}`, MESSAGE_RATE_LIMIT, MESSAGE_RATE_WINDOW_MS)) {
    return NextResponse.json({ error: "Too many notes. Please wait a few minutes and try again." }, { status: 429 });
  }

  const result = await appendMessage({
    threadId,
    senderId: user.id,
    body: draft.body,
    attachments: draft.attachments,
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({
    threadId: result.threadId,
    notice: result.notice,
    message: {
      id: result.message.id,
      body: result.message.body,
      masked: result.message.masked,
      createdAt: result.message.createdAt.toISOString(),
    },
  });
}
