import { NextRequest, NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { validateMessageDraft } from "@/lib/messages/access";
import {
  listingScopeKey,
  MESSAGE_RATE_LIMIT,
  MESSAGE_RATE_WINDOW_MS,
  THREAD_RATE_LIMIT,
  THREAD_RATE_WINDOW_MS,
} from "@/lib/messages/keys";
import { openListingThread } from "@/lib/messages/threads";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in to write to the artist." }, { status: 401 });
  }

  let payload: { productId?: unknown; body?: unknown; attachments?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (typeof payload.productId !== "string" || !payload.productId) {
    return NextResponse.json({ error: "A work is required." }, { status: 400 });
  }

  const draft = validateMessageDraft(payload.body, payload.attachments ?? [], user.id);
  if (!draft.ok) return NextResponse.json({ error: draft.error }, { status: 400 });

  const existing = await prisma.messageThread.findUnique({
    where: { scopeKey: listingScopeKey(payload.productId, user.id) },
    select: { id: true },
  });
  if (!existing && !consumeRateLimit(`thread:${user.id}`, THREAD_RATE_LIMIT, THREAD_RATE_WINDOW_MS)) {
    return NextResponse.json({ error: "Too many new conversations. Please wait and try again." }, { status: 429 });
  }
  if (!consumeRateLimit(`message:${user.id}`, MESSAGE_RATE_LIMIT, MESSAGE_RATE_WINDOW_MS)) {
    return NextResponse.json({ error: "Too many notes. Please wait a few minutes and try again." }, { status: 429 });
  }

  const result = await openListingThread({
    productId: payload.productId,
    buyerId: user.id,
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
