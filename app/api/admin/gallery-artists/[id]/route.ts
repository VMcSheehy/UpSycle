import { NextResponse, type NextRequest } from "next/server";

import { isReviewAction, reviewTransition } from "@/lib/application-review";
import { requireAdminApiUser } from "@/lib/auth";
import { sendAudienceEmail } from "@/lib/audience-mail";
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
  const artist = await prisma.galleryArtist.findUnique({
    where: { id },
    include: { galleryProfile: { include: { user: { select: { email: true, firstName: true } } } } },
  });
  if (!artist) return NextResponse.json({ error: "Artist not found." }, { status: 404 });
  const next = reviewTransition(artist.approvalStatus, body.action);
  if (!next) return NextResponse.json({ error: `Cannot ${body.action} this artist.` }, { status: 409 });
  const note = typeof body.note === "string" ? body.note.trim() : "";
  await prisma.galleryArtist.update({ where: { id }, data: { approvalStatus: next, reviewNote: note || artist.reviewNote } });
  await sendAudienceEmail({
    id: body.action === "approve" ? "gallery-artist-approved" : body.action === "reject" ? "application-rejected" : "application-needs-info",
    to: artist.email || artist.galleryProfile.user.email,
    firstName: artist.name,
    shopName: artist.name,
    galleryName: artist.galleryProfile.galleryName,
    audience: "artist",
    note: `${artist.name} at ${artist.galleryProfile.galleryName}. ${note}`.trim(),
  });
  return NextResponse.json({ id, approvalStatus: next });
}
