// Edit an existing product (including inventory adjustment) belonging to the
// current (must be APPROVED) seller. Ownership is verified against
// sellerProfileId before any write — a product that exists but belongs to a
// different seller is treated the same as a product that doesn't exist
// (404), so this endpoint never confirms/denies existence of other sellers'
// listings.
//
// Cannot be statically rendered — it reads the session and writes to
// Postgres on every request.
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { reorderProductPriority } from "@/lib/product-priority";
import { resolveSellerAuth, sellerAuthErrorResponse } from "@/lib/seller-auth";
import { rosterArtistSelectionError } from "@/lib/gallery-roster";
import { LISTING_ORIGINAL_WORK_REQUIRED } from "@/lib/original-work";
import { inchesToTenths, isParcelCarrier, ouncesToGrams } from "@/lib/shipping";
import { TRADE_DISCOUNT_MAX_PERCENT, TRADE_DISCOUNT_MIN_PERCENT } from "@/lib/trade-program";
import { isValidTradeDiscountPercent } from "@/lib/trade-pricing";
import {
  MIN_PRODUCT_PHOTOS,
  maxListingPhotos,
  type ProductInput,
  isAllowedProductPhotoUrl,
  isAllowedProofUrl,
  validateInventoryAdjustment,
  validateListingShipping,
} from "@/lib/validation/product";

type EditProductInput = Partial<ProductInput> & {
  inventoryDelta?: number;
  marketingPriority?: number;
  galleryArtistId?: string | null;
};

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const auth = await resolveSellerAuth();
  if (!auth.ok) {
    return sellerAuthErrorResponse(auth.failure);
  }

  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing || existing.sellerProfileId !== auth.seller.sellerProfileId) {
    return NextResponse.json({ errors: ["Product not found."] }, { status: 404 });
  }

  let body: EditProductInput;
  try {
    body = (await request.json()) as EditProductInput;
  } catch {
    return NextResponse.json({ errors: ["Request body must be valid JSON."] }, { status: 400 });
  }

  // Two supported shapes on one endpoint: a full field edit (validated like
  // create, but every field optional/only-if-present) and/or an inventory
  // adjustment (absolute set via inventoryCount, or relative via
  // inventoryDelta — e.g. a dashboard +/- control debiting stock after a sale
  // without a read-modify-write race).
  const errors: string[] = [];

  if (body.title !== undefined && !body.title.trim()) errors.push("Title cannot be blank.");
  if (body.description !== undefined && !body.description.trim()) errors.push("Description cannot be blank.");
  if (body.priceCents !== undefined && (!Number.isInteger(body.priceCents) || body.priceCents <= 0)) {
    errors.push("Price must be a positive amount.");
  }
  if (body.tradeDiscountEnabled !== undefined && typeof body.tradeDiscountEnabled !== "boolean") {
    errors.push("Trade pricing must be on or off.");
  }
  if (body.tradeDiscountPercent !== undefined && !isValidTradeDiscountPercent(body.tradeDiscountPercent)) {
    errors.push(
      `Trade discount must be a whole number from ${TRADE_DISCOUNT_MIN_PERCENT} to ${TRADE_DISCOUNT_MAX_PERCENT}.`,
    );
  }
  if (body.offersLocalPickup !== undefined && typeof body.offersLocalPickup !== "boolean") {
    errors.push("Offers local pickup must be true or false.");
  }
  const shippingTouched =
    body.carriers !== undefined ||
    body.handlingDays !== undefined ||
    body.whiteGlove !== undefined ||
    body.parcelLengthIn !== undefined ||
    body.serviceLevel !== undefined;
  if (shippingTouched) {
    const savedPresets = await prisma.sellerPackagePreset.findMany({
      where: { sellerProfileId: auth.seller.sellerProfileId },
      select: { id: true },
    });
    errors.push(
      ...validateListingShipping(
        {
          ...body,
          whiteGlove: body.whiteGlove ?? existing.whiteGlove,
          handlingDays: body.handlingDays ?? existing.handlingDays,
          carriers: body.carriers ?? existing.allowedCarriers,
          serviceLevel:
            body.serviceLevel ?? (existing.serviceLevel === "EXPEDITED" ? "expedited" : "ground"),
        },
        { savedPresetIds: savedPresets.map((preset) => preset.id) },
      ),
    );
  }
  if (
    body.weightGrams !== undefined &&
    body.weightGrams !== null &&
    (!Number.isInteger(body.weightGrams) || body.weightGrams < 0)
  ) {
    errors.push("Weight must be a non-negative whole number of grams.");
  }
  if (body.photoUrls !== undefined) {
    const photoUrls = body.photoUrls.map((u) => u.trim()).filter(Boolean);
    const photoCap = maxListingPhotos(auth.seller.tier);
    if (photoUrls.length < MIN_PRODUCT_PHOTOS || photoUrls.length > photoCap) {
      errors.push(`A listing needs ${MIN_PRODUCT_PHOTOS} to ${photoCap} photos.`);
    } else if (photoUrls.some((url) => !isAllowedProductPhotoUrl(url, auth.seller.userId))) {
      errors.push("Product photos must be uploaded to UpSycle.");
    }
  }
  if (
    body.proofOfHandcraftedUrl !== undefined &&
    !isAllowedProofUrl(body.proofOfHandcraftedUrl, auth.seller.userId)
  ) {
    errors.push("The process photograph must be uploaded to UpSycle.");
  }
  errors.push(...validateInventoryAdjustment(body));
  if (body.marketingPriority !== undefined && !Number.isInteger(body.marketingPriority)) {
    errors.push("Marketing priority must be a whole number.");
  }
  const contentEdit =
    body.title !== undefined ||
    body.description !== undefined ||
    body.photoUrls !== undefined ||
    body.proofOfHandcraftedUrl !== undefined ||
    body.categoryId !== undefined;
  if (contentEdit && body.originalWorkAttested !== true) {
    errors.push(LISTING_ORIGINAL_WORK_REQUIRED);
  } else if (body.originalWorkAttested !== undefined && body.originalWorkAttested !== true) {
    errors.push(LISTING_ORIGINAL_WORK_REQUIRED);
  }

  let category: { id: string } | null = null;
  if (body.categoryId !== undefined) {
    category = await prisma.category.findUnique({ where: { id: body.categoryId } });
    if (!category) errors.push("Selected category does not exist.");
  }

  const gallery = await prisma.galleryProfile.findFirst({
    where: { sellerProfileId: auth.seller.sellerProfileId },
    select: { id: true },
  });
  let nextGalleryArtistId: string | undefined;
  if (gallery && (body.galleryArtistId !== undefined || (contentEdit && !existing.galleryArtistId))) {
    const artist = body.galleryArtistId
      ? await prisma.galleryArtist.findFirst({
          where: { id: body.galleryArtistId, galleryProfileId: gallery.id },
          select: { id: true, galleryProfileId: true, approvalStatus: true },
        })
      : null;
    const message = rosterArtistSelectionError({
      isGalleryShop: true,
      galleryArtistId: body.galleryArtistId,
      artist,
      galleryProfileId: gallery.id,
    });
    if (message) errors.push(message);
    else if (artist) nextGalleryArtistId = artist.id;
  }

  if (errors.length > 0) {
    return NextResponse.json({ errors }, { status: 400 });
  }

  try {
    const product = await prisma.$transaction(async (tx) => {
      if (body.inventoryDelta !== undefined) {
        // Guard against driving inventory negative from a stale client.
        const current = await tx.product.findUniqueOrThrow({ where: { id }, select: { inventoryCount: true } });
        const next = current.inventoryCount + body.inventoryDelta;
        if (next < 0) {
          throw new Error("INVENTORY_UNDERFLOW");
        }
        await tx.product.update({ where: { id }, data: { inventoryCount: next } });
      }

      if (body.photoUrls !== undefined) {
        const photoUrls = body.photoUrls.map((u) => u.trim()).filter(Boolean);
        await tx.productPhoto.deleteMany({ where: { productId: id } });
        await tx.productPhoto.createMany({
          data: photoUrls.map((url, index) => ({ productId: id, url, position: index })),
        });
      }

      if (body.marketingPriority !== undefined) {
        await reorderProductPriority(tx, existing.sellerProfileId, id, body.marketingPriority);
      }

      return tx.product.update({
        where: { id },
        data: {
          ...(body.title !== undefined && { title: body.title.trim() }),
          ...(body.description !== undefined && { description: body.description.trim() }),
          ...(body.priceCents !== undefined && { priceCents: body.priceCents }),
          ...(body.tradeDiscountEnabled !== undefined && { tradeDiscountEnabled: body.tradeDiscountEnabled }),
          ...(body.tradeDiscountPercent !== undefined && { tradeDiscountPercent: body.tradeDiscountPercent }),
          ...(body.offersLocalPickup !== undefined && { offersLocalPickup: body.offersLocalPickup }),
          ...(body.whiteGlove !== undefined && {
            whiteGlove: body.whiteGlove,
            needsFreightQuote: body.whiteGlove,
          }),
          ...(body.carriers !== undefined && { allowedCarriers: body.carriers.filter(isParcelCarrier) }),
          ...(body.serviceLevel !== undefined && {
            serviceLevel: body.serviceLevel === "expedited" ? "EXPEDITED" : "GROUND",
          }),
          ...(body.insuranceRequired !== undefined && { insuranceRequired: body.insuranceRequired }),
          ...(body.signatureRequired !== undefined && { signatureRequired: body.signatureRequired }),
          ...(body.handlingDays !== undefined && { handlingDays: body.handlingDays }),
          ...(body.packagePreset !== undefined && { packagePreset: body.packagePreset || null }),
          ...(body.parcelLengthIn !== undefined && {
            parcelLengthTenths: body.parcelLengthIn ? inchesToTenths(body.parcelLengthIn) : null,
          }),
          ...(body.parcelWidthIn !== undefined && {
            parcelWidthTenths: body.parcelWidthIn ? inchesToTenths(body.parcelWidthIn) : null,
          }),
          ...(body.parcelHeightIn !== undefined && {
            parcelHeightTenths: body.parcelHeightIn ? inchesToTenths(body.parcelHeightIn) : null,
          }),
          ...(body.parcelWeightOz !== undefined && {
            parcelWeightTenths: body.parcelWeightOz ? inchesToTenths(body.parcelWeightOz) : null,
            weightGrams: body.parcelWeightOz ? ouncesToGrams(body.parcelWeightOz) : null,
          }),
          ...(body.parcelLengthIn && body.parcelWidthIn && body.parcelHeightIn
            ? { dimensions: `${body.parcelLengthIn} x ${body.parcelWidthIn} x ${body.parcelHeightIn} in` }
            : body.dimensions !== undefined
              ? { dimensions: body.dimensions.trim() || null }
              : {}),
          ...(body.weightGrams !== undefined && body.parcelWeightOz === undefined && { weightGrams: body.weightGrams }),
          ...(body.categoryId !== undefined && { categoryId: body.categoryId }),
          ...(body.proofOfHandcraftedUrl !== undefined && {
            proofOfHandcraftedUrl: body.proofOfHandcraftedUrl.trim(),
          }),
          ...(body.originalWorkAttested === true && { originalWorkAttested: true }),
          ...(body.inventoryCount !== undefined && { inventoryCount: body.inventoryCount }),
          ...(nextGalleryArtistId !== undefined && { galleryArtistId: nextGalleryArtistId }),
        },
        include: { photos: { orderBy: { position: "asc" } } },
      });
    });

    return NextResponse.json({ product });
  } catch (err) {
    if (err instanceof Error && err.message === "INVENTORY_UNDERFLOW") {
      return NextResponse.json(
        { errors: ["That adjustment would make inventory negative."] },
        { status: 400 },
      );
    }
    console.error("Failed to update product:", err);
    return NextResponse.json(
      { errors: ["Failed to update the product. Please try again."] },
      { status: 500 },
    );
  }
}
