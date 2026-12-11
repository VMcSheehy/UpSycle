import { NextRequest, NextResponse } from "next/server";

import { requireAdminApiUser } from "@/lib/auth";
import { logAdminAction } from "@/lib/messages/audit";
import { validateMessageDraft } from "@/lib/messages/access";
import { appendMessage } from "@/lib/messages/threads";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: Promise<{ threadId: string }> }) {
  const admin = await requireAdminApiUser();
  if (admin instanceof NextResponse) return admin;
  const { threadId } = await params;

  let payload: { body?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const draft = validateMessageDraft(payload.body, [], admin.id);
  if (!draft.ok) return NextResponse.json({ error: draft.error }, { status: 400 });

  const result = await appendMessage({
    threadId,
    senderId: admin.id,
    body: draft.body,
    attachments: [],
    staffPost: true,
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  await logAdminAction({
    adminId: admin.id,
    action: "staff_reply",
    targetType: "message_thread",
    targetId: threadId,
    detail: result.message.id,
  });
  return NextResponse.json({ ok: true, notice: result.notice });
}
