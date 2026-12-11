// Shared validation for seller product create/edit — imported by both the
// client-side form (for immediate feedback) and the API routes (as the
// authoritative check), same pattern as lib/validation/sellerSignup.ts.

import { LISTING_ORIGINAL_WORK_REQUIRED } from "@/lib/original-work";
import { isParcelCarrier, presetById, type ServiceLevel } from "@/lib/shipping";
import { TRADE_DISCOUNT_DEFAULT_PERCENT, TRADE_DISCOUNT_MAX_PERCENT, TRADE_DISCOUNT_MIN_PERCENT } from "@/lib/trade-program";
import { isValidTradeDiscountPercent } from "@/lib/trade-pricing";

export const MIN_PRODUCT_PHOTOS = 5;
/** Highest listing photo cap (Top Artist). Lower tiers use maxListingPhotos. */
export const MAX_PRODUCT_PHOTOS = 15;

export function maxListingPhotos(tier: "TIER_1" | "TIER_2" | "TIER_3" | null | undefined): number {
  if (tier === "TIER_1") return 15;
  if (tier === "TIER_2") return 10;
  return 5;
}

export interface ProductInput {
  title: string;
  description: string;
  priceCents: number;
  tradeDiscountEnabled?: boolean;
  tradeDiscountPercent?: number;
  shippingCostCents?: number;
  offersLocalPickup?: boolean;
  dimensions?: string;
  weightGrams?: number;
  packagePreset?: string | null;
  parcelLengthIn?: number | null;
  parcelWidthIn?: number | null;
  parcelHeightIn?: number | null;
  parcelWeightOz?: number | null;
  needsFreightQuote?: boolean;
  whiteGlove?: boolean;
  carriers?: string[];
  serviceLevel?: ServiceLevel;
  insuranceRequired?: boolean;
  signatureRequired?: boolean;
  handlingDays?: number;
  inventoryCount: number;
  categoryId: string;
  proofOfHandcraftedUrl: string;
  photoUrls: string[];
  originalWorkAttested?: boolean;
}

function assetHosts(): { cdnHost: string | null; vettingHost: string | null } {
  const cdn = process.env.PHOTOS_CDN_DOMAIN?.trim().replace(/\/$/, "") || null;
  const bucket = process.env.SELLER_VETTING_BUCKET_NAME?.trim();
  const region = (process.env.AWS_REGION || process.env.COGNITO_REGION || "").trim();
  const vettingHost = bucket && region ? `${bucket}.s3.${region}.amazonaws.com` : null;
  return { cdnHost: cdn ? cdn.replace(/^https?:\/\//, "") : null, vettingHost };
}

function hostAndPrefix(value: string, host: string | null, keyPrefix: string): boolean {
  if (!host) return false;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:") return false;
    if (url.hostname !== host) return false;
    const path = decodeURIComponent(url.pathname).replace(/^\/+/, "");
    return path.startsWith(`${keyPrefix}/`);
  } catch {
    return false;
  }
}

function pathIncludesUser(value: string, userId: string): boolean {
  try {
    const path = decodeURIComponent(new URL(value.trim()).pathname);
    return path.includes(`/${userId}/`);
  } catch {
    return false;
  }
}

export function isAllowedProductPhotoUrl(value: string, ownerUserId?: string): boolean {
  const ok = hostAndPrefix(value, assetHosts().cdnHost, "product-photos");
  if (!ok) return false;
  if (ownerUserId && !pathIncludesUser(value, ownerUserId)) return false;
  return true;
}

export function isAllowedProofUrl(value: string, ownerUserId?: string): boolean {
  const ok = hostAndPrefix(value, assetHosts().vettingHost, "proof-of-handcrafted");
  if (!ok) return false;
  if (ownerUserId && !pathIncludesUser(value, ownerUserId)) return false;
  return true;
}

// The browser bundle does not receive the bucket env vars, so the form's
// instant check stays a shape check. The API always enforces the host list.
function enforceAssetHosts(): boolean {
  if (typeof window === "undefined") return true;
  const hosts = assetHosts();
  return Boolean(hosts.cdnHost || hosts.vettingHost);
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && Number.isInteger(value) && value >= 0;
}

/**
 * Validates a (possibly partial/untrusted) product create payload. Returns a
 * list of human-readable error messages; empty means valid.
 */
export function validateListingShipping(
  input: Partial<ProductInput>,
  options?: { savedPresetIds?: string[] },
): string[] {
  const errors: string[] = [];
  const whiteGlove = input.whiteGlove === true || input.needsFreightQuote === true;
  if (input.whiteGlove !== undefined && typeof input.whiteGlove !== "boolean") {
    errors.push("White-glove delivery must be true or false.");
  }
  if (input.insuranceRequired !== undefined && typeof input.insuranceRequired !== "boolean") {
    errors.push("Insurance must be true or false.");
  }
  if (input.signatureRequired !== undefined && typeof input.signatureRequired !== "boolean") {
    errors.push("Signature required must be true or false.");
  }
  if (input.needsFreightQuote !== undefined && typeof input.needsFreightQuote !== "boolean") {
    errors.push("White-glove delivery must be true or false.");
  }
  if (!whiteGlove) {
    if (!Array.isArray(input.carriers) || input.carriers.length === 0 || input.carriers.some((carrier) => !isParcelCarrier(carrier))) {
      errors.push("Choose at least one carrier: USPS, UPS, or FedEx.");
    }
    if (input.serviceLevel !== "ground" && input.serviceLevel !== "expedited") {
      errors.push("Choose ground or expedited.");
    }
  } else if (input.serviceLevel !== undefined && input.serviceLevel !== "ground" && input.serviceLevel !== "expedited") {
    errors.push("Choose ground or expedited.");
  }
  if (!Number.isInteger(input.handlingDays) || (input.handlingDays ?? 0) < 1 || (input.handlingDays ?? 0) > 21) {
    errors.push("Handling time must be 1 to 21 business days.");
  }
  const knownPreset =
    !input.packagePreset ||
    Boolean(presetById(input.packagePreset)) ||
    Boolean(options?.savedPresetIds?.includes(input.packagePreset));
  if (!knownPreset) {
    errors.push("Choose a package preset from the list.");
  }
  const parcelValues = [input.parcelLengthIn, input.parcelWidthIn, input.parcelHeightIn, input.parcelWeightOz];
  if (!whiteGlove) {
    const numbers = parcelValues.map((value) => (typeof value === "number" ? value : Number.NaN));
    if (numbers.some((value) => !Number.isFinite(value) || value <= 0)) {
      errors.push("Enter length, width, height, and weight, or pick a package preset.");
    } else if (numbers.slice(0, 3).some((value) => value > 108) || (numbers[3] ?? 0) > 1120) {
      errors.push("That package is too large for parcel shipping. Use white-glove delivery instead.");
    }
  }
  return errors;
}

export function validateProductInput(
  input: Partial<ProductInput>,
  options?: { ownerUserId?: string; maxPhotos?: number; savedPresetIds?: string[] },
): string[] {
  const errors: string[] = [];

  if (!input.title || !input.title.trim()) {
    errors.push("Title is required.");
  }

  if (!input.description || !input.description.trim()) {
    errors.push("Description is required.");
  }

  if (!isNonNegativeInt(input.priceCents) || input.priceCents <= 0) {
    errors.push("Price must be a positive amount.");
  }

  if (input.tradeDiscountEnabled !== undefined && typeof input.tradeDiscountEnabled !== "boolean") {
    errors.push("Trade pricing must be on or off.");
  }
  const tradePercent = input.tradeDiscountPercent ?? TRADE_DISCOUNT_DEFAULT_PERCENT;
  if (input.tradeDiscountPercent !== undefined && !isValidTradeDiscountPercent(input.tradeDiscountPercent)) {
    errors.push(
      `Trade discount must be a whole number from ${TRADE_DISCOUNT_MIN_PERCENT} to ${TRADE_DISCOUNT_MAX_PERCENT}.`,
    );
  }
  if (input.tradeDiscountPercent === undefined && !isValidTradeDiscountPercent(tradePercent)) {
    errors.push(
      `Trade discount must be a whole number from ${TRADE_DISCOUNT_MIN_PERCENT} to ${TRADE_DISCOUNT_MAX_PERCENT}.`,
    );
  }

  if (input.shippingCostCents !== undefined && !isNonNegativeInt(input.shippingCostCents)) {
    errors.push("Shipping cost must be a non-negative amount.");
  }

  if (input.offersLocalPickup !== undefined && typeof input.offersLocalPickup !== "boolean") {
    errors.push("Offers local pickup must be true or false.");
  }

  errors.push(...validateListingShipping(input, { savedPresetIds: options?.savedPresetIds }));

  if (input.weightGrams !== undefined && input.weightGrams !== null && !isNonNegativeInt(input.weightGrams)) {
    errors.push("Weight must be a non-negative whole number of grams.");
  }

  if (!isNonNegativeInt(input.inventoryCount)) {
    errors.push("Inventory count must be a non-negative whole number.");
  }

  if (!input.categoryId || !input.categoryId.trim()) {
    errors.push("Category is required.");
  }

  if (input.originalWorkAttested !== true) {
    errors.push(LISTING_ORIGINAL_WORK_REQUIRED);
  }

  const checkHosts = enforceAssetHosts();
  if (!input.proofOfHandcraftedUrl || !input.proofOfHandcraftedUrl.trim()) {
    errors.push("A proof-of-handcrafted photo is required.");
  } else if (checkHosts && !isAllowedProofUrl(input.proofOfHandcraftedUrl, options?.ownerUserId)) {
    errors.push("The proof-of-handcrafted file must be uploaded to UpSycle.");
  }

  const photoUrls = (input.photoUrls ?? []).filter((u) => u.trim());
  const maxPhotos = options?.maxPhotos ?? MAX_PRODUCT_PHOTOS;
  if (photoUrls.length < MIN_PRODUCT_PHOTOS || photoUrls.length > maxPhotos) {
    errors.push(`A listing needs ${MIN_PRODUCT_PHOTOS} to ${maxPhotos} photos.`);
  } else if (checkHosts && photoUrls.some((u) => !isAllowedProductPhotoUrl(u, options?.ownerUserId))) {
    errors.push("Product photos must be uploaded to UpSycle.");
  }

  return errors;
}

/**
 * Validates an inventory-only PATCH payload: exactly one of an absolute
 * `inventoryCount` (set-to-value) or a relative `inventoryDelta`
 * (increment/decrement) must be present.
 */
export function validateInventoryAdjustment(input: {
  inventoryCount?: unknown;
  inventoryDelta?: unknown;
}): string[] {
  const errors: string[] = [];
  const hasCount = input.inventoryCount !== undefined;
  const hasDelta = input.inventoryDelta !== undefined;

  if (hasCount && hasDelta) {
    errors.push("Provide either inventoryCount or inventoryDelta, not both.");
    return errors;
  }

  if (hasCount && !isNonNegativeInt(input.inventoryCount)) {
    errors.push("Inventory count must be a non-negative whole number.");
  }

  if (hasDelta && (typeof input.inventoryDelta !== "number" || !Number.isInteger(input.inventoryDelta))) {
    errors.push("Inventory adjustment must be a whole number.");
  }

  return errors;
}
