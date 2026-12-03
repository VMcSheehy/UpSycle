import { NextResponse, type NextRequest } from "next/server";

import { isReviewAction, reviewTransition } from "@/lib/application-review";
import { requireAdminApiUser } from "@/lib/auth";
import { sendAudienceEmail } from "@/lib/audience-mail";
import { prisma } from "@/lib/prisma";
import { foundingTradeProUntil } from "@/lib/trade-program";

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

  const profile = await prisma.tradeProfile.findUnique({
    where: { id },
    include: { user: { select: { email: true, firstName: true } } },
  });
  if (!profile) return NextResponse.json({ error: "Trade account not found." }, { status: 404 });

  if (body.action === "grant-founding") {
    const until = foundingTradeProUntil(new Date());
    await prisma.tradeProfile.update({
      where: { id },
      data: { foundingDesigner: true, tradeProFreeUntil: until },
    });
    return NextResponse.json({ id, foundingDesigner: true, tradeProFreeUntil: until.toISOString() });
  }

  if (!isReviewAction(body.action)) return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  const next = reviewTransition(profile.approvalStatus, body.action);
  if (!next) return NextResponse.json({ error: `Cannot ${body.action} this trade account.` }, { status: 409 });
  const note = typeof body.note === "string" ? body.note.trim() : "";
  await prisma.tradeProfile.update({
    where: { id },
    data: { approvalStatus: next, reviewNote: note || profile.reviewNote },
  });
  if (body.action === "approve") {
    await sendAudienceEmail({
      id: "trade-verified",
      to: profile.user.email,
      firstName: profile.user.firstName ?? "there",
      firmName: profile.firmName,
    });
  } else if (body.action === "reject" || body.action === "needs-info") {
    await sendAudienceEmail({
      id: body.action === "reject" ? "application-rejected" : "application-needs-info",
      to: profile.user.email,
      firstName: profile.user.firstName ?? "there",
      note,
    });
  }
  return NextResponse.json({ id, approvalStatus: next });
}
