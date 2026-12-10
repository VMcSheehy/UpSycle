import { NextResponse, type NextRequest } from "next/server";
import { Role } from "@prisma/client";

import { isReviewAction, reviewTransition } from "@/lib/application-review";
import { requireAdminApiUser } from "@/lib/auth";
import { sendAudienceEmail } from "@/lib/audience-mail";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slug";
import { ensureExpressAccount } from "@/lib/stripe-connect";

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

  const gallery = await prisma.galleryProfile.findUnique({
    where: { id },
    include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
  });
  if (!gallery) return NextResponse.json({ error: "Gallery not found." }, { status: 404 });
  const next = reviewTransition(gallery.applicationStatus, body.action);
  if (!next) return NextResponse.json({ error: `Cannot ${body.action} a gallery in ${gallery.applicationStatus}.` }, { status: 409 });
  const note = typeof body.note === "string" ? body.note.trim() : "";

  let sellerProfileId = gallery.sellerProfileId;
  let stripeConnectAccountId = gallery.stripeConnectAccountId;
  if (body.action === "approve") {
    stripeConnectAccountId = await ensureExpressAccount({
      email: gallery.user.email,
      existingAccountId: gallery.stripeConnectAccountId,
    });
    if (!sellerProfileId) {
      const root = slugify(gallery.galleryName);
      let slug = root;
      let suffix = 2;
      while (await prisma.sellerProfile.findUnique({ where: { slug }, select: { id: true } })) {
        slug = `${root}-${suffix}`;
        suffix += 1;
      }
      const seller = await prisma.sellerProfile.create({
        data: {
          userId: gallery.user.id,
          slug,
          story: gallery.story,
          websiteUrl: gallery.websiteUrl,
          socialMediaUrls: [gallery.instagramUrl],
          approvalStatus: "APPROVED",
          payoutsEnabled: false,
          tradeDisclosureAcknowledgedAt: gallery.tradeDisclosureAcknowledgedAt,
          stripeConnectAccountId,
          shipFromLine1: gallery.line1,
          shipFromLine2: gallery.line2,
          shipFromCity: gallery.city,
          shipFromState: gallery.state,
          shipFromPostalCode: gallery.postalCode,
          shipFromCountry: gallery.country,
        },
      });
      sellerProfileId = seller.id;
      await prisma.userRole.upsert({
        where: { userId_role: { userId: gallery.user.id, role: Role.SELLER } },
        create: { userId: gallery.user.id, role: Role.SELLER },
        update: {},
      });
    }
  }

  await prisma.galleryProfile.update({
    where: { id },
    data: {
      applicationStatus: next,
      reviewNote: note || gallery.reviewNote,
      sellerProfileId,
      stripeConnectAccountId,
    },
  });

  if (body.action === "approve") {
    await sendAudienceEmail({
      id: "seller-approved",
      to: gallery.user.email,
      firstName: gallery.user.firstName ?? "there",
      shopName: gallery.galleryName,
      galleryName: gallery.galleryName,
      audience: "gallery",
    });
  } else if (body.action === "reject" || body.action === "needs-info") {
    await sendAudienceEmail({
      id: body.action === "reject" ? "application-rejected" : "application-needs-info",
      to: gallery.user.email,
      firstName: gallery.user.firstName ?? "there",
      note,
    });
  }

  return NextResponse.json({ id, applicationStatus: next });
}
