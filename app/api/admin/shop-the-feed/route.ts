import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";
import type { SocialPlatform, SocialTargetType } from "@prisma/client";

import { requireAdminApiUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { randomSocialCode, safePublicUrl, normalizePlatform } from "@/lib/social-links";
import { feedImageLimit, imageExtensionForBytes, safeImageUrl } from "@/lib/social-feed";

export const dynamic = "force-dynamic";

const PLATFORM: Record<string, SocialPlatform> = {
  instagram: "INSTAGRAM",
  tiktok: "TIKTOK",
  pinterest: "PINTEREST",
  facebook: "FACEBOOK",
};

function back(request: Request, error?: string) {
  const url = new URL("/admin/shop-the-feed", request.url);
  if (error) url.searchParams.set("error", error);
  return NextResponse.redirect(url, 303);
}

function flag(form: FormData, name: string): boolean {
  const value = form.get(name);
  return value === "on" || value === "true" || value === "1";
}

function sortOrderOf(form: FormData): number {
  const parsed = Number.parseInt(String(form.get("sortOrder") ?? "0"), 10);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(-1000, Math.min(1000, parsed));
}

async function resolveTarget(form: FormData): Promise<
  | { error: string }
  | {
      targetType: SocialTargetType;
      productId: string | null;
      sellerProfileId: string | null;
      categorySlug: string | null;
      targetUrl: string | null;
    }
> {
  const targetType = String(form.get("targetType") ?? "");
  if (targetType === "LISTING") {
    const productId = String(form.get("productId") ?? "");
    const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
    if (!product) return { error: "Choose a listing." };
    return { targetType, productId: product.id, sellerProfileId: null, categorySlug: null, targetUrl: null };
  }
  if (targetType === "ARTIST") {
    const sellerProfileId = String(form.get("sellerProfileId") ?? "");
    const artist = await prisma.sellerProfile.findUnique({
      where: { id: sellerProfileId },
      select: { id: true },
    });
    if (!artist) return { error: "Choose an artist." };
    return { targetType, productId: null, sellerProfileId: artist.id, categorySlug: null, targetUrl: null };
  }
  if (targetType === "CATEGORY") {
    const categorySlug = String(form.get("categorySlug") ?? "");
    const category = await prisma.category.findUnique({ where: { slug: categorySlug }, select: { slug: true } });
    if (!category) return { error: "Choose a category." };
    return { targetType, productId: null, sellerProfileId: null, categorySlug: category.slug, targetUrl: null };
  }
  if (targetType === "HOME") {
    return { targetType, productId: null, sellerProfileId: null, categorySlug: null, targetUrl: null };
  }
  if (targetType === "URL") {
    const targetUrl = safePublicUrl(String(form.get("targetUrl") ?? ""));
    if (!targetUrl) return { error: "Enter a valid link." };
    return { targetType, productId: null, sellerProfileId: null, categorySlug: null, targetUrl };
  }
  return { error: "Choose a destination." };
}

async function storedImage(form: FormData): Promise<{ url: string } | { error: string }> {
  const file = form.get("image");
  const pasted = safeImageUrl(String(form.get("imageUrl") ?? ""));
  if (file instanceof File && file.size > 0) {
    if (file.size > feedImageLimit()) return { error: "Image must be 5 MB or smaller." };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const extension = imageExtensionForBytes(bytes);
    if (!extension) return { error: "Use a JPEG, PNG, or WebP image." };
    const filename = `${randomSocialCode()}${randomSocialCode()}.${extension}`;
    const directory = path.join(process.cwd(), "public", "uploads", "social-feed");
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, filename), bytes);
    return { url: `/uploads/social-feed/${filename}` };
  }
  if (!pasted) return { error: "Add an image file or an image URL." };
  return { url: pasted };
}

export async function POST(request: Request) {
  const admin = await requireAdminApiUser();
  if (admin instanceof NextResponse) return admin;

  const form = await request.formData();
  const intent = String(form.get("intent") ?? "create");

  if (intent === "delete") {
    const id = String(form.get("id") ?? "");
    await prisma.socialFeedPost.deleteMany({ where: { id } });
    return back(request);
  }

  if (intent === "update") {
    const id = String(form.get("id") ?? "");
    const post = await prisma.socialFeedPost.findUnique({ where: { id }, select: { id: true } });
    if (!post) return back(request, "That post is no longer on the feed.");
    await prisma.socialFeedPost.update({
      where: { id },
      data: {
        sortOrder: sortOrderOf(form),
        pinned: flag(form, "pinned"),
        hidden: flag(form, "hidden"),
      },
    });
    return back(request);
  }

  const platformId = normalizePlatform(String(form.get("platform") ?? ""));
  if (!platformId) return back(request, "Choose a platform.");
  const target = await resolveTarget(form);
  if ("error" in target) return back(request, target.error);
  const image = await storedImage(form);
  if ("error" in image) return back(request, image.error);

  await prisma.socialFeedPost.create({
    data: {
      imageUrl: image.url,
      platform: PLATFORM[platformId],
      targetType: target.targetType,
      productId: target.productId,
      sellerProfileId: target.sellerProfileId,
      categorySlug: target.categorySlug,
      targetUrl: target.targetUrl,
      sortOrder: sortOrderOf(form),
      pinned: flag(form, "pinned"),
      hidden: flag(form, "hidden"),
    },
  });
  return back(request);
}
