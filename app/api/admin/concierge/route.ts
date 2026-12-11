import { NextResponse, type NextRequest } from "next/server";

import { isConciergeProjectType } from "@/lib/art-forms";
import { requireAdminApiUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const authResult = await requireAdminApiUser();
  if (authResult instanceof NextResponse) return authResult;

  let body: { tradeProfileId?: unknown; name?: unknown; projectType?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const tradeProfileId = typeof body.tradeProfileId === "string" ? body.tradeProfileId.trim() : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const projectType = typeof body.projectType === "string" ? body.projectType.trim() : "";
  if (!tradeProfileId || !name || name.length > 120) {
    return NextResponse.json({ error: "Choose a trade account and name the project." }, { status: 400 });
  }
  if (!isConciergeProjectType(projectType)) {
    return NextResponse.json({ error: "Project type must be hospitality or commercial." }, { status: 400 });
  }

  const profile = await prisma.tradeProfile.findUnique({
    where: { id: tradeProfileId },
    select: { id: true, approvalStatus: true },
  });
  if (!profile || profile.approvalStatus !== "APPROVED") {
    return NextResponse.json({ error: "Concierge projects are for approved trade accounts." }, { status: 400 });
  }

  const project = await prisma.conciergeProject.create({
    data: { tradeProfileId, name, projectType, status: "OPEN" },
    select: { id: true },
  });
  return NextResponse.json({ id: project.id }, { status: 201 });
}
