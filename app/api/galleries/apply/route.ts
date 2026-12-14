import { NextResponse, type NextRequest } from "next/server";
import { GalleryPlan, Role } from "@prisma/client";

import { getCurrentUser } from "@/lib/current-user";
import { assignRosterSlugs } from "@/lib/gallery-roster";
import { FOUNDING_GALLERY_CAP, isGalleryPlanId } from "@/lib/gallery-plans";
import { prisma } from "@/lib/prisma";
import { clientIp, clientUserAgent } from "@/lib/request-meta";
import { dispatchQueuedApplication, queueApplication } from "@/lib/application-pipeline";
import { logError } from "@/lib/log";
import { sendAudienceEmail } from "@/lib/audience-mail";
import { slugify } from "@/lib/slug";
import { disciplineLabel, linksFromSocial } from "@/lib/vetting";
import { requiredTerms } from "@/lib/terms";
import { validateGalleryApplication, type GalleryApplicationInput } from "@/lib/validation/pathApplications";

export const dynamic = "force-dynamic";

async function uniqueGallerySlug(base: string): Promise<string> {
  const root = slugify(base);
  let candidate = root;
  let suffix = 2;
  while (await prisma.galleryProfile.findUnique({ where: { slug: candidate }, select: { id: true } })) {
    candidate = `${root}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errors: ["Please sign in to apply."] }, { status: 401 });

  let body: GalleryApplicationInput;
  try {
    body = (await request.json()) as GalleryApplicationInput;
  } catch {
    return NextResponse.json({ errors: ["Request body must be valid JSON."] }, { status: 400 });
  }

  const errors = validateGalleryApplication(body);
  if (errors.length > 0) return NextResponse.json({ errors }, { status: 400 });
  if (!isGalleryPlanId(body.plan)) return NextResponse.json({ errors: ["Choose a gallery plan."] }, { status: 400 });

  const existing = await prisma.galleryProfile.findUnique({ where: { userId: user.id } });
  if (existing) return NextResponse.json({ errors: ["You already have a gallery application."] }, { status: 409 });

  let foundingClaim = body.foundingClaim === true;
  if (foundingClaim) {
    const taken = await prisma.galleryProfile.count({
      where: { foundingClaim: true, applicationStatus: { in: ["PENDING", "APPROVED", "NEEDS_INFO"] } },
    });
    if (taken >= FOUNDING_GALLERY_CAP) foundingClaim = false;
  }

  const slug = await uniqueGallerySlug(body.galleryName!.trim());
  const roster = (body.roster ?? []).filter((artist) => artist.name?.trim());
  const rosterSlugs = assignRosterSlugs(roster.map((artist) => artist.name!.trim()));

  const created = await prisma.$transaction(async (tx) => {
    const hasRole = await tx.userRole.findUnique({ where: { userId_role: { userId: user.id, role: Role.GALLERY } } });
    if (!hasRole) await tx.userRole.create({ data: { userId: user.id, role: Role.GALLERY } });
    const gallery = await tx.galleryProfile.create({
      data: {
        userId: user.id,
        slug,
        galleryName: body.galleryName!.trim(),
        legalEntity: body.legalEntity!.trim(),
        line1: body.line1!.trim(),
        line2: body.line2?.trim() || null,
        city: body.city!.trim(),
        state: body.state!.trim(),
        postalCode: body.postalCode!.trim(),
        country: body.country?.trim() || "US",
        websiteUrl: body.websiteUrl!.trim(),
        instagramUrl: body.instagramUrl!.trim(),
        yearsOperating: body.yearsOperating!,
        artistCount: body.artistCount!,
        mediums: (body.mediums ?? []).filter(Boolean),
        consignmentConfirmed: true,
        plan: body.plan as GalleryPlan,
        billingInterval:
          body.billingInterval === "quarter" && body.plan === "SHOWCASE"
            ? "quarter"
            : body.billingInterval === "year"
              ? "year"
              : "month",
        foundingClaim,
        applicationStatus: "PENDING",
        tradeDisclosureAcknowledgedAt: new Date(),
        samplePhotos: { create: (body.samplePhotoUrls ?? []).filter((url) => url.trim()).map((url) => ({ url })) },
        artists: {
          create: roster.map((artist, index) => ({
            name: artist.name!.trim(),
            slug: rosterSlugs[index] ?? `artist-${index + 1}`,
            email: artist.email?.trim() || null,
            links: (artist.links ?? []).map((link) => link.trim()).filter(Boolean),
            approvalStatus: "PENDING",
          })),
        },
      },
    });
    await tx.termsAcceptance.createMany({
      data: requiredTerms("GALLERY").map((doc) => ({
        userId: user.id,
        document: doc.document,
        version: doc.version,
        ipAddress: clientIp(request),
        userAgent: clientUserAgent(request),
        signupPath: "GALLERY" as const,
      })),
    });
    const links = linksFromSocial(gallery.websiteUrl, [gallery.instagramUrl]);
    const applicationId = await queueApplication(tx, {
      kind: "GALLERY",
      galleryProfileId: gallery.id,
      applicantName: gallery.galleryName,
      email: user.email,
      discipline: disciplineLabel(null, gallery.mediums),
      originalWorkAttested: body.originalWorkAttested === true,
      ...links,
    });
    return { gallery, applicationId };
  });

  await sendAudienceEmail({
    id: "gallery-welcome",
    to: user.email,
    firstName: user.firstName ?? "there",
    galleryName: created.gallery.galleryName,
  });
  try {
    await dispatchQueuedApplication(created.applicationId);
  } catch (err) {
    logError("vetting.dispatch", err, { applicationId: created.applicationId });
  }

  return NextResponse.json({ id: created.gallery.id, foundingClaim }, { status: 201 });
}
