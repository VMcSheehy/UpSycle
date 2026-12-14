export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { rosterProfileErrors } from "@/lib/gallery-roster";
import { prisma } from "@/lib/prisma";
import { resolveSellerAuth, sellerAuthErrorResponse } from "@/lib/seller-auth";
import { isAllowedProductPhotoUrl } from "@/lib/validation/product";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await resolveSellerAuth();
  if (!auth.ok) return sellerAuthErrorResponse(auth.failure);

  const gallery = await prisma.galleryProfile.findFirst({
    where: { sellerProfileId: auth.seller.sellerProfileId },
    select: { id: true },
  });
  if (!gallery) {
    return NextResponse.json({ errors: ["Only a gallery can edit a roster profile."] }, { status: 403 });
  }

  const artist = await prisma.galleryArtist.findFirst({
    where: { id, galleryProfileId: gallery.id },
    select: { id: true },
  });
  if (!artist) {
    return NextResponse.json({ errors: ["Artist not found."] }, { status: 404 });
  }

  let body: { bio?: unknown; photoUrl?: unknown };
  try {
    body = (await request.json()) as { bio?: unknown; photoUrl?: unknown };
  } catch {
    return NextResponse.json({ errors: ["Request body must be valid JSON."] }, { status: 400 });
  }

  const bio = typeof body.bio === "string" ? body.bio : body.bio == null ? null : undefined;
  const photoUrl = typeof body.photoUrl === "string" ? body.photoUrl : body.photoUrl == null ? null : undefined;
  if (bio === undefined || photoUrl === undefined) {
    return NextResponse.json({ errors: ["Send a bio and a portrait URL."] }, { status: 400 });
  }

  const errors = rosterProfileErrors({ bio });
  const trimmedPhoto = (photoUrl ?? "").trim();
  if (trimmedPhoto && !isAllowedProductPhotoUrl(trimmedPhoto, auth.seller.userId)) {
    errors.push("The portrait must be uploaded to UpSycle.");
  }
  if (errors.length > 0) {
    return NextResponse.json({ errors }, { status: 400 });
  }

  const updated = await prisma.galleryArtist.update({
    where: { id: artist.id },
    data: {
      bio: bio?.trim() ? bio.trim() : null,
      photoUrl: trimmedPhoto || null,
    },
    select: { id: true, name: true, bio: true, photoUrl: true },
  });
  return NextResponse.json({ artist: updated });
}
