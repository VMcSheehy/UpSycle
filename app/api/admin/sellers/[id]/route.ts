// Admin seller-approval actions: approve / suspend / reinstate. Modeled
// after app/api/sellers/signup/route.ts's conventions (force-dynamic,
// NextRequest/NextResponse, prisma import). Requires the caller to hold the
// ADMIN role (see lib/auth.ts's requireAdminApiUser) — this is the actual
// authorization boundary for these mutations, not app/admin/layout.tsx
// (which only guards page rendering, not API calls made directly).
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { Prisma, SellerApprovalStatus } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requireAdminApiUser } from "@/lib/auth";
import { isReviewAction, reviewTransition } from "@/lib/application-review";
import { sendAudienceEmail } from "@/lib/audience-mail";
import { ensureExpressAccount } from "@/lib/stripe-connect";

type SellerAction = "approve" | "suspend" | "reinstate" | "reject" | "needs-info" | "grant-founding" | "revoke-founding";

function isSellerAction(value: unknown): value is SellerAction {
  return value === "grant-founding" || value === "revoke-founding" || isReviewAction(value);
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireAdminApiUser();
  if (authResult instanceof NextResponse) return authResult;

  const { id } = await context.params;

  let body: { action?: unknown; note?: unknown };
  try {
    body = (await request.json()) as { action?: unknown };
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (!isSellerAction(body.action)) {
    return NextResponse.json(
      { error: "action must be approve, reject, needs-info, suspend, reinstate, grant-founding, or revoke-founding." },
      { status: 400 },
    );
  }
  const action = body.action;

  try {
    if (action === "grant-founding" || action === "revoke-founding") {
      const updated = await prisma.sellerProfile.update({
        where: { id },
        data: { foundingOffer: action === "grant-founding" },
      });
      return NextResponse.json({ id: updated.id, foundingOffer: updated.foundingOffer });
    }

    const sellerProfile = await prisma.sellerProfile.findUniqueOrThrow({
      where: { id },
      include: { user: { select: { email: true, firstName: true } } },
    });
    const current = sellerProfile.approvalStatus;
    if (!isReviewAction(action)) {
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }
    const nextStatus = reviewTransition(current, action);
    if (!nextStatus) {
      return NextResponse.json(
        { error: `Cannot ${action} a seller currently in ${current} status.` },
        { status: 409 },
      );
    }

    const note = typeof body.note === "string" ? body.note.trim() : "";
    let stripeConnectAccountId = sellerProfile.stripeConnectAccountId;
    if (nextStatus === SellerApprovalStatus.APPROVED && action === "approve") {
      stripeConnectAccountId = await ensureExpressAccount({
        email: sellerProfile.user.email,
        existingAccountId: sellerProfile.stripeConnectAccountId,
      });
    }

    const updated = await prisma.sellerProfile.update({
      where: { id },
      data: {
        approvalStatus: nextStatus,
        reviewNote: note || sellerProfile.reviewNote,
        stripeConnectAccountId,
      },
    });

    if (action === "approve") {
      await sendAudienceEmail({
        id: "seller-approved",
        to: sellerProfile.user.email,
        firstName: sellerProfile.user.firstName ?? "there",
        shopName: sellerProfile.user.firstName ?? sellerProfile.slug,
        audience: "artist",
      });
    } else if (action === "reject") {
      await sendAudienceEmail({
        id: "application-rejected",
        to: sellerProfile.user.email,
        firstName: sellerProfile.user.firstName ?? "there",
        note,
      });
    } else if (action === "needs-info") {
      await sendAudienceEmail({
        id: "application-needs-info",
        to: sellerProfile.user.email,
        firstName: sellerProfile.user.firstName ?? "there",
        note,
      });
    }

    return NextResponse.json({ id: updated.id, approvalStatus: updated.approvalStatus });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      return NextResponse.json({ error: "Seller profile not found." }, { status: 404 });
    }
    console.error("Admin seller status update failed:", err);
    return NextResponse.json({ error: "Failed to update seller status." }, { status: 500 });
  }
}
