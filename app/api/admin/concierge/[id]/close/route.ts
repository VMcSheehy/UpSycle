import { NextResponse } from "next/server";

import { requireAdminApiUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireAdminApiUser();
  if (authResult instanceof NextResponse) return authResult;
  const { id } = await context.params;
  const project = await prisma.conciergeProject.findUnique({ where: { id }, select: { id: true, status: true } });
  if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });
  if (project.status === "CLOSED") {
    return NextResponse.json({ error: "This project is already closed." }, { status: 409 });
  }
  await prisma.conciergeProject.update({
    where: { id },
    data: { status: "CLOSED", closedAt: new Date() },
  });
  return NextResponse.json({ id, status: "CLOSED" });
}
