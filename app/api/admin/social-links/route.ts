import { NextResponse } from "next/server";
import { Prisma, type SocialTargetType } from "@prisma/client";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerAuth } from "@/lib/seller-auth";
import {
  SOCIAL_MEDIUM,
  contentLabel,
  normalizeCampaign,
  normalizePlatform,
  randomSocialCode,
  socialTargetPath,
  type SocialTargetKind,
} from "@/lib/social-links";

export const dynamic = "force-dynamic";

const TARGETS: Record<SocialTargetKind, SocialTargetType> = {
  listing: "LISTING",
  artist: "ARTIST",
  category: "CATEGORY",
  home: "HOME",
  url: "URL",
};

function isTargetKind(value: string): value is SocialTargetKind {
  return value === "listing" || value === "artist" || value === "category" || value === "home" || value === "url";
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const isAdmin = user.roles.includes("ADMIN");

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const targetTypeRaw = typeof body.targetType === "string" ? body.targetType : "";
  if (!isTargetKind(targetTypeRaw)) {
    return NextResponse.json({ error: "Choose a destination." }, { status: 400 });
  }
  const platform = normalizePlatform(typeof body.platform === "string" ? body.platform : "");
  if (!platform) return NextResponse.json({ error: "Choose a platform." }, { status: 400 });
  const campaign = normalizeCampaign(typeof body.campaign === "string" ? body.campaign : "");
  if (!campaign) return NextResponse.json({ error: "Enter a campaign name." }, { status: 400 });

  if (!isAdmin && targetTypeRaw !== "listing") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const productId = typeof body.productId === "string" ? body.productId : "";
  const sellerProfileId = typeof body.sellerProfileId === "string" ? body.sellerProfileId : "";
  const categorySlug = typeof body.categorySlug === "string" ? body.categorySlug : "";
  const url = typeof body.url === "string" ? body.url : "";

  if (!isAdmin) {
    const seller = await resolveSellerAuth();
    if (!seller.ok) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    const owned = await prisma.product.findUnique({
      where: { id: productId },
      select: { sellerProfileId: true },
    });
    if (!owned || owned.sellerProfileId !== seller.seller.sellerProfileId) {
      return NextResponse.json({ error: "That listing is not in your shop." }, { status: 403 });
    }
  }

  let targetPath = "";
  let content = "link";
  let linkProductId: string | null = null;
  let linkSellerId: string | null = null;
  let linkCategory: string | null = null;

  if (targetTypeRaw === "listing") {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, title: true },
    });
    if (!product) return NextResponse.json({ error: "Choose a listing." }, { status: 400 });
    const path = socialTargetPath({ targetType: "listing", productId: product.id });
    if ("error" in path) return NextResponse.json({ error: path.error }, { status: 400 });
    targetPath = path.targetPath;
    content = contentLabel(product.title);
    linkProductId = product.id;
  } else if (targetTypeRaw === "artist") {
    const artist = await prisma.sellerProfile.findUnique({
      where: { id: sellerProfileId },
      select: { id: true, slug: true },
    });
    if (!artist) return NextResponse.json({ error: "Choose an artist." }, { status: 400 });
    const path = socialTargetPath({ targetType: "artist", sellerSlug: artist.slug });
    if ("error" in path) return NextResponse.json({ error: path.error }, { status: 400 });
    targetPath = path.targetPath;
    content = artist.slug;
    linkSellerId = artist.id;
  } else if (targetTypeRaw === "category") {
    const category = await prisma.category.findUnique({
      where: { slug: categorySlug },
      select: { slug: true },
    });
    if (!category) return NextResponse.json({ error: "Choose a category." }, { status: 400 });
    const path = socialTargetPath({ targetType: "category", categorySlug: category.slug });
    if ("error" in path) return NextResponse.json({ error: path.error }, { status: 400 });
    targetPath = path.targetPath;
    content = category.slug;
    linkCategory = category.slug;
  } else if (targetTypeRaw === "home") {
    const path = socialTargetPath({ targetType: "home" });
    if ("error" in path) return NextResponse.json({ error: path.error }, { status: 400 });
    targetPath = path.targetPath;
    content = "home";
  } else {
    const path = socialTargetPath({ targetType: "url", url });
    if ("error" in path) return NextResponse.json({ error: path.error }, { status: 400 });
    targetPath = path.targetPath;
    content = "link";
  }

  const existing = await prisma.socialLink.findFirst({
    where: { targetPath, platform, campaign, medium: SOCIAL_MEDIUM },
    select: { code: true },
  });
  if (existing) return NextResponse.json({ path: `/l/${existing.code}` });

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const created = await prisma.socialLink.create({
        data: {
          code: randomSocialCode(),
          targetType: TARGETS[targetTypeRaw],
          productId: linkProductId,
          sellerProfileId: linkSellerId,
          categorySlug: linkCategory,
          targetPath,
          platform,
          medium: SOCIAL_MEDIUM,
          campaign,
          content,
        },
        select: { code: true },
      });
      return NextResponse.json({ path: `/l/${created.code}` });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") continue;
      throw err;
    }
  }

  return NextResponse.json({ error: "Could not create a short link. Try again." }, { status: 500 });
}
