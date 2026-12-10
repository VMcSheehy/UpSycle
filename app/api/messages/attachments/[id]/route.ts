import { NextRequest, NextResponse } from "next/server";

import { isAdmin } from "@/lib/auth";
import { getCurrentUser } from "@/lib/current-user";
import { threadParticipant } from "@/lib/messages/access";
import { prisma } from "@/lib/prisma";
import { presignPrivateKey } from "@/lib/s3";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const { id } = await params;
  const attachment = await prisma.messageAttachment.findUnique({
    where: { id },
    include: { message: { select: { thread: { select: { buyerId: true, counterpartyUserId: true } } } } },
  });
  if (!attachment) return NextResponse.json({ error: "That image could not be found." }, { status: 404 });
  const thread = attachment.message.thread;
  const allowed = threadParticipant(thread, user.id) || (await isAdmin(user.id));
  if (!allowed) return NextResponse.json({ error: "That image could not be found." }, { status: 404 });

  if (attachment.storageKey.startsWith("/demo/") && !attachment.storageKey.includes("..")) {
    return NextResponse.redirect(new URL(attachment.storageKey, request.url));
  }
  try {
    const url = await presignPrivateKey(attachment.storageKey);
    return NextResponse.redirect(url);
  } catch {
    return NextResponse.json({ error: "That image is not available in this preview." }, { status: 404 });
  }
}
