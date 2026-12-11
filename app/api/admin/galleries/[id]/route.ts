import { NextResponse, type NextRequest } from "next/server";

import { mirrorLegacyDecision } from "@/lib/application-pipeline";
import { settleGalleryReview } from "@/lib/application-outcomes";
import { isReviewAction, reviewTransition } from "@/lib/application-review";
import { requireAdminApiUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireAdminApiUser();
  if (authResult instanceof NextResponse) return authResult;
  const { id } = await context.params;
  let body: { action?: unknown; note?: unknown };
  try {
    body = (await request.json()) as { action?: unknown; note?: unknown };
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!isReviewAction(body.action)) return NextResponse.json({ error: "Unknown action." }, { status: 400 });

  const note = typeof body.note === "string" ? body.note.trim() : "";
  if (body.action === "approve" || body.action === "reject" || body.action === "needs-info") {
    const settled = await settleGalleryReview({ galleryProfileId: id, action: body.action, note });
    if (!settled.ok) return NextResponse.json({ error: settled.error }, { status: settled.status });
    await mirrorLegacyDecision({ galleryProfileId: id, action: body.action, actor: authResult.email, note });
    return NextResponse.json({ id, applicationStatus: settled.approvalStatus });
  }

  const gallery = await prisma.galleryProfile.findUnique({ where: { id } });
  if (!gallery) return NextResponse.json({ error: "Gallery not found." }, { status: 404 });
  const next = reviewTransition(gallery.applicationStatus, body.action);
  if (!next) return NextResponse.json({ error: `Cannot ${body.action} a gallery in ${gallery.applicationStatus}.` }, { status: 409 });
  await prisma.galleryProfile.update({
    where: { id },
    data: { applicationStatus: next, reviewNote: note || gallery.reviewNote },
  });
  return NextResponse.json({ id, applicationStatus: next });
}
