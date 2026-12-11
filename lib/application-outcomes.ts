// Shared approval, decline, and "more info" side effects. The existing admin
// routes and Vivian's auto decisions both call these, so a high-confidence
// pass sends the same storefront and Stripe letter as a manual approval.

import { Role, type SellerApprovalStatus } from "@prisma/client";

import { reviewTransition } from "@/lib/application-review";
import { prisma } from "@/lib/prisma";
import { sendAudienceEmail } from "@/lib/audience-mail";
import { logError } from "@/lib/log";
import { getSiteUrl } from "@/lib/site-url";
import { slugify } from "@/lib/slug";
import { ensureExpressAccount } from "@/lib/stripe-connect";

type ReviewOutcome = "approve" | "reject" | "needs-info";

export type SettleResult =
  | { ok: true; approvalStatus: SellerApprovalStatus }
  | { ok: false; status: number; error: string };

function reachOutUrl(application: { appealToken: string; appealedAt: Date | null } | null): string | undefined {
  if (!application || application.appealedAt) return undefined;
  try {
    return `${getSiteUrl()}/apply/reach-out/${application.appealToken}`;
  } catch (err) {
    logError("vetting.reach-out-url", err);
    return undefined;
  }
}

export async function settleSellerReview(input: {
  sellerProfileId: string;
  action: ReviewOutcome;
  note: string;
  force?: boolean;
}): Promise<SettleResult> {
  const seller = await prisma.sellerProfile.findUnique({
    where: { id: input.sellerProfileId },
    include: {
      user: { select: { email: true, firstName: true, lastName: true } },
      marketplaceApplication: { select: { appealToken: true, appealedAt: true } },
    },
  });
  if (!seller) return { ok: false, status: 404, error: "Seller profile not found." };

  let next: SellerApprovalStatus;
  if (input.force) {
    next = input.action === "approve" ? "APPROVED" : input.action === "reject" ? "REJECTED" : "NEEDS_INFO";
  } else {
    const transition = reviewTransition(seller.approvalStatus, input.action);
    if (!transition) {
      return {
        ok: false,
        status: 409,
        error: `Cannot ${input.action} a seller currently in ${seller.approvalStatus} status.`,
      };
    }
    next = transition;
  }

  let stripeConnectAccountId = seller.stripeConnectAccountId;
  if (next === "APPROVED") {
    stripeConnectAccountId = await ensureExpressAccount({
      email: seller.user.email,
      existingAccountId: seller.stripeConnectAccountId,
    });
  }

  await prisma.sellerProfile.update({
    where: { id: seller.id },
    data: {
      approvalStatus: next,
      reviewNote: input.note || seller.reviewNote,
      stripeConnectAccountId,
    },
  });

  const firstName = seller.user.firstName ?? "there";
  if (input.action === "approve" && seller.approvalStatus !== "APPROVED") {
    await sendAudienceEmail({
      id: "seller-approved",
      to: seller.user.email,
      firstName,
      shopName: [seller.user.firstName, seller.user.lastName].filter(Boolean).join(" ") || seller.slug,
      audience: "artist",
    });
  } else if (input.action === "reject") {
    await sendAudienceEmail({
      id: "application-rejected",
      to: seller.user.email,
      firstName,
      note: input.note,
      reachOutUrl: reachOutUrl(seller.marketplaceApplication),
    });
  } else if (input.action === "needs-info") {
    await sendAudienceEmail({
      id: "application-needs-info",
      to: seller.user.email,
      firstName,
      note: input.note,
    });
  }

  return { ok: true, approvalStatus: next };
}

export async function settleGalleryReview(input: {
  galleryProfileId: string;
  action: ReviewOutcome;
  note: string;
  force?: boolean;
}): Promise<SettleResult> {
  const gallery = await prisma.galleryProfile.findUnique({
    where: { id: input.galleryProfileId },
    include: {
      user: { select: { id: true, email: true, firstName: true, lastName: true } },
      marketplaceApplication: { select: { appealToken: true, appealedAt: true } },
    },
  });
  if (!gallery) return { ok: false, status: 404, error: "Gallery not found." };

  let next: SellerApprovalStatus;
  if (input.force) {
    next = input.action === "approve" ? "APPROVED" : input.action === "reject" ? "REJECTED" : "NEEDS_INFO";
  } else {
    const transition = reviewTransition(gallery.applicationStatus, input.action);
    if (!transition) {
      return {
        ok: false,
        status: 409,
        error: `Cannot ${input.action} a gallery in ${gallery.applicationStatus}.`,
      };
    }
    next = transition;
  }

  let sellerProfileId = gallery.sellerProfileId;
  let stripeConnectAccountId = gallery.stripeConnectAccountId;
  if (next === "APPROVED") {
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
    } else {
      await prisma.sellerProfile.update({
        where: { id: sellerProfileId },
        data: { approvalStatus: "APPROVED", stripeConnectAccountId },
      });
    }
  }

  if (next === "REJECTED" && gallery.sellerProfileId) {
    await prisma.sellerProfile.update({
      where: { id: gallery.sellerProfileId },
      data: { approvalStatus: "REJECTED" },
    });
  }

  await prisma.galleryProfile.update({
    where: { id: gallery.id },
    data: {
      applicationStatus: next,
      reviewNote: input.note || gallery.reviewNote,
      sellerProfileId,
      stripeConnectAccountId,
    },
  });

  const firstName = gallery.user.firstName ?? "there";
  if (input.action === "approve" && gallery.applicationStatus !== "APPROVED") {
    await sendAudienceEmail({
      id: "seller-approved",
      to: gallery.user.email,
      firstName,
      shopName: gallery.galleryName,
      galleryName: gallery.galleryName,
      audience: "gallery",
    });
  } else if (input.action === "reject") {
    await sendAudienceEmail({
      id: "application-rejected",
      to: gallery.user.email,
      firstName,
      note: input.note,
      reachOutUrl: reachOutUrl(gallery.marketplaceApplication),
    });
  } else if (input.action === "needs-info") {
    await sendAudienceEmail({
      id: "application-needs-info",
      to: gallery.user.email,
      firstName,
      note: input.note,
    });
  }

  return { ok: true, approvalStatus: next };
}
