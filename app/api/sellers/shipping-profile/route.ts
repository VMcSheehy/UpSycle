// Optional shop defaults that pre-fill a new listing. Not a shipping price.
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { resolveSellerAuth, sellerAuthErrorResponse } from "@/lib/seller-auth";
import { inchesToTenths, isParcelCarrier, presetById, type ServiceLevel } from "@/lib/shipping";

interface PresetBody {
  name?: string;
  lengthIn?: number;
  widthIn?: number;
  heightIn?: number;
  weightOz?: number;
}

interface ProfileBody {
  handlingDays?: number;
  carriers?: string[];
  serviceLevel?: ServiceLevel;
  insuranceRequired?: boolean;
  signatureRequired?: boolean;
  defaultPresetId?: string | null;
  presets?: PresetBody[];
}

export async function PATCH(request: NextRequest) {
  const auth = await resolveSellerAuth();
  if (!auth.ok) return sellerAuthErrorResponse(auth.failure);

  let body: ProfileBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ errors: ["Request body must be valid JSON."] }, { status: 400 });
  }

  const handlingDays = body.handlingDays;
  if (!Number.isInteger(handlingDays) || (handlingDays ?? 0) < 1 || (handlingDays ?? 0) > 21) {
    return NextResponse.json({ errors: ["Handling time must be 1 to 21 business days."] }, { status: 400 });
  }
  const carriers = (body.carriers ?? []).filter(isParcelCarrier);
  if (carriers.length === 0) {
    return NextResponse.json({ errors: ["Choose at least one carrier: USPS, UPS, or FedEx."] }, { status: 400 });
  }
  if (body.serviceLevel !== "ground" && body.serviceLevel !== "expedited") {
    return NextResponse.json({ errors: ["Choose ground or expedited."] }, { status: 400 });
  }

  const presets = body.presets ?? [];
  if (presets.length > 12) {
    return NextResponse.json({ errors: ["Save up to 12 package presets."] }, { status: 400 });
  }
  for (const preset of presets) {
    const name = preset.name?.trim() ?? "";
    const numbers = [preset.lengthIn, preset.widthIn, preset.heightIn, preset.weightOz];
    if (!name || numbers.some((value) => typeof value !== "number" || !Number.isFinite(value) || value <= 0)) {
      return NextResponse.json({ errors: ["Each saved package needs a name, size, and weight."] }, { status: 400 });
    }
    if (numbers.slice(0, 3).some((value) => (value ?? 0) > 108) || (numbers[3] ?? 0) > 1120) {
      return NextResponse.json({ errors: [`${name} is too large for parcel shipping.`] }, { status: 400 });
    }
  }

  const sellerProfileId = auth.seller.sellerProfileId;
  const saved = await prisma.$transaction(async (tx) => {
    await tx.sellerPackagePreset.deleteMany({ where: { sellerProfileId } });
    const created = [];
    for (const preset of presets) {
      created.push(
        await tx.sellerPackagePreset.create({
          data: {
            sellerProfileId,
            name: preset.name!.trim(),
            lengthTenths: inchesToTenths(preset.lengthIn!),
            widthTenths: inchesToTenths(preset.widthIn!),
            heightTenths: inchesToTenths(preset.heightIn!),
            weightTenths: inchesToTenths(preset.weightOz!),
          },
        }),
      );
    }
    const requestedDefault = body.defaultPresetId?.trim() || null;
    const defaultPresetId = presetById(requestedDefault)
      ? requestedDefault
      : (created.find((preset) => preset.id === requestedDefault || preset.name === requestedDefault)?.id ?? null);
    const profile = await tx.sellerShippingProfile.upsert({
      where: { sellerProfileId },
      create: {
        sellerProfileId,
        handlingDays: handlingDays!,
        carriers,
        serviceLevel: body.serviceLevel === "expedited" ? "EXPEDITED" : "GROUND",
        insuranceRequired: body.insuranceRequired === true,
        signatureRequired: body.signatureRequired === true,
        defaultPresetId,
      },
      update: {
        handlingDays: handlingDays!,
        carriers,
        serviceLevel: body.serviceLevel === "expedited" ? "EXPEDITED" : "GROUND",
        insuranceRequired: body.insuranceRequired === true,
        signatureRequired: body.signatureRequired === true,
        defaultPresetId,
      },
    });
    return { profile, presets: created };
  });

  return NextResponse.json(saved);
}
