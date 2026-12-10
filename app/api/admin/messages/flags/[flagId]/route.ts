import { NextResponse } from "next/server";

import { requireAdminApiUser } from "@/lib/auth";
import { logAdminAction } from "@/lib/messages/audit";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, { params }: { params: Promise<{ flagId: string }> }) {
  const admin = await requireAdminApiUser();
  if (admin instanceof NextResponse) return admin;
  const { flagId } = await params;
  const flag = await prisma.messageFlag.findUnique({ where: { id: flagId } });
  if (!flag) return NextResponse.json({ error: "That flag could not be found." }, { status: 404 });
  if (flag.status === "RESOLVED") return NextResponse.json({ ok: true });

  await prisma.messageFlag.update({
    where: { id: flag.id },
    data: { status: "RESOLVED", resolvedById: admin.id, resolvedAt: new Date() },
  });
  await logAdminAction({
    adminId: admin.id,
    action: "resolve_flag",
    targetType: "message_flag",
    targetId: flag.id,
    detail: `${flag.kind} on ${flag.threadId}`,
  });
  return NextResponse.json({ ok: true });
}
