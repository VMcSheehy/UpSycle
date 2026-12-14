// Create a new product listing for the current (must be APPROVED) seller.
// Writes Product + its ProductPhoto rows in a transaction, same convention as
// app/api/sellers/signup/route.ts.
//
// Cannot be statically rendered — it reads the session and writes to
// Postgres on every request.
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { resolveSellerAuth, sellerAuthErrorResponse } from "@/lib/seller-auth";
import { inchesToTenths, isParcelCarrier, ouncesToGrams } from "@/lib/shipping";
import { TRADE_LISTING_BLOCKED, tradeListingBlocked } from "@/lib/trade-disclosure";
import { TRADE_DISCOUNT_DEFAULT_PERCENT } from "@/lib/trade-program";
import { rosterArtistSelectionError } from "@/lib/gallery-roster";
import { maxListingPhotos, type ProductInput, validateProductInput } from "@/lib/validation/product";

export async function POST(request: NextRequest) {
  const auth = await resolveSellerAuth();
  if (!auth.ok) {
    return sellerAuthErrorResponse(auth.failure);
  }

  let body: Partial<ProductInput>;
  try {
    body = (await request.json()) as Partial<ProductInput>;
  } catch {
    return NextResponse.json({ errors: ["Request body must be valid JSON."] }, { status: 400 });
  }

  const savedPresets = await prisma.sellerPackagePreset.findMany({
    where: { sellerProfileId: auth.seller.sellerProfileId },
    select: { id: true },
  });
  const errors = validateProductInput(body, {
    ownerUserId: auth.seller.userId,
    maxPhotos: maxListingPhotos(auth.seller.tier),
    savedPresetIds: savedPresets.map((preset) => preset.id),
  });
  if (errors.length > 0) {
    return NextResponse.json({ errors }, { status: 400 });
  }

  const disclosure = await prisma.sellerProfile.findUnique({
    where: { id: auth.seller.sellerProfileId },
    select: { tradeDisclosureAcknowledgedAt: true },
  });
  if (tradeListingBlocked(disclosure?.tradeDisclosureAcknowledgedAt)) {
    return NextResponse.json({ errors: [TRADE_LISTING_BLOCKED] }, { status: 403 });
  }

  const input = body as ProductInput & { galleryArtistId?: string };

  const gallery = await prisma.galleryProfile.findFirst({
    where: { sellerProfileId: auth.seller.sellerProfileId },
    select: { id: true },
  });
  let galleryArtistId: string | null = null;
  if (gallery) {
    const artist = input.galleryArtistId
      ? await prisma.galleryArtist.findFirst({
          where: { id: input.galleryArtistId, galleryProfileId: gallery.id },
          select: { id: true, galleryProfileId: true, approvalStatus: true },
        })
      : null;
    const message = rosterArtistSelectionError({
      isGalleryShop: true,
      galleryArtistId: input.galleryArtistId,
      artist,
      galleryProfileId: gallery.id,
    });
    if (message) {
      return NextResponse.json({ errors: [message] }, { status: 400 });
    }
    galleryArtistId = artist!.id;
  }

  const category = await prisma.category.findUnique({ where: { id: input.categoryId } });
  if (!category) {
    return NextResponse.json({ errors: ["Selected category does not exist."] }, { status: 400 });
  }

  const photoUrls = input.photoUrls.map((u) => u.trim()).filter(Boolean);

  try {
    const product = await prisma.$transaction(async (tx) => {
      // New listings are appended to the end of this seller's priority
      // ranking — never defaults to 1, which would bump an existing product.
      const existingCount = await tx.product.count({
        where: { sellerProfileId: auth.seller.sellerProfileId },
      });

      return tx.product.create({
        data: {
          sellerProfileId: auth.seller.sellerProfileId,
          categoryId: input.categoryId,
          title: input.title.trim(),
          description: input.description.trim(),
          priceCents: input.priceCents,
          tradeDiscountEnabled: input.tradeDiscountEnabled ?? true,
          tradeDiscountPercent: input.tradeDiscountPercent ?? TRADE_DISCOUNT_DEFAULT_PERCENT,
          shippingCostCents: 0,
          offersLocalPickup: input.offersLocalPickup ?? false,
          needsFreightQuote: input.whiteGlove === true,
          whiteGlove: input.whiteGlove === true,
          allowedCarriers: (input.carriers ?? []).filter(isParcelCarrier),
          serviceLevel: input.serviceLevel === "expedited" ? "EXPEDITED" : "GROUND",
          insuranceRequired: input.insuranceRequired === true,
          signatureRequired: input.signatureRequired === true,
          handlingDays: input.handlingDays ?? 3,
          packagePreset: input.packagePreset || null,
          parcelLengthTenths: input.parcelLengthIn ? inchesToTenths(input.parcelLengthIn) : null,
          parcelWidthTenths: input.parcelWidthIn ? inchesToTenths(input.parcelWidthIn) : null,
          parcelHeightTenths: input.parcelHeightIn ? inchesToTenths(input.parcelHeightIn) : null,
          parcelWeightTenths: input.parcelWeightOz ? inchesToTenths(input.parcelWeightOz) : null,
          dimensions:
            input.parcelLengthIn && input.parcelWidthIn && input.parcelHeightIn
              ? `${input.parcelLengthIn} x ${input.parcelWidthIn} x ${input.parcelHeightIn} in`
              : input.dimensions?.trim() || null,
          weightGrams: input.parcelWeightOz ? ouncesToGrams(input.parcelWeightOz) : input.weightGrams ?? null,
          inventoryCount: input.inventoryCount,
          marketingPriority: existingCount + 1,
          proofOfHandcraftedUrl: input.proofOfHandcraftedUrl.trim(),
          originalWorkAttested: true,
          galleryArtistId,
          photos: {
            create: photoUrls.map((url, index) => ({ url, position: index })),
          },
        },
        include: { photos: { orderBy: { position: "asc" } } },
      });
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    console.error("Failed to create product:", err);
    return NextResponse.json(
      { errors: ["Failed to create the product. Please try again."] },
      { status: 500 },
    );
  }
}
