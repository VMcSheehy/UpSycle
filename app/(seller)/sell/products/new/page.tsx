import Link from "next/link";
import type { Metadata } from "next";

import { prisma } from "@/lib/prisma";
import { PACKAGE_PRESETS, type ParcelCarrier } from "@/lib/shipping";
import { maxListingPhotos } from "@/lib/validation/product";
import { requireSellerPageAuth, sellerAuthFailureMessage } from "@/lib/seller-auth";
import ProductForm, { type CategoryOption, type ShippingDefaults } from "@/components/seller/ProductForm";
import TradeDisclosurePanel from "@/components/seller/TradeDisclosurePanel";

export const metadata: Metadata = {
  title: "Add a Product — UpSycle Market",
};

// Always fetched live from the DB — no build-time prerender.
export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const auth = await requireSellerPageAuth("/sell/products/new");

  if (!auth.ok) {
    return (
      <div className="border border-[var(--border)] bg-[var(--charcoal)] p-10 text-center md:p-14">
        <div className="eyebrow justify-center before:hidden">Add a Product</div>
        <h1 className="sec-title">
          Not quite <em>ready yet</em>
        </h1>
        <p className="mx-auto mb-8 max-w-xl text-[0.95rem] font-light leading-loose text-[var(--muted2)]">
          {sellerAuthFailureMessage(auth.failure)}
        </p>
        <div className="flex flex-wrap justify-center gap-4">
          {auth.failure.kind === "no-seller-profile" && (
            <Link href="/sell/signup" className="btn-primary">
              Apply to Sell
            </Link>
          )}
          <Link href="/" className="btn-secondary">
            Back to UpSycle Market
          </Link>
        </div>
      </div>
    );
  }

  // Products are always categorized under a leaf/subcategory (see
  // prisma/seed.ts) — only those are offered here, grouped by their
  // top-level parent for the <optgroup> select.
  const subcategories = await prisma.category.findMany({
    where: { parentId: { not: null } },
    include: { parent: true },
    orderBy: [{ name: "asc" }],
  });

  const categories: CategoryOption[] = subcategories.map((c) => ({
    id: c.id,
    name: c.name,
    parentName: c.parent?.name ?? "Other",
  }));
  const disclosure = await prisma.sellerProfile.findUnique({
    where: { id: auth.seller.sellerProfileId },
    select: { tradeDisclosureAcknowledgedAt: true },
  });

  const [profile, presets] = await Promise.all([
    prisma.sellerShippingProfile.findUnique({ where: { sellerProfileId: auth.seller.sellerProfileId } }),
    prisma.sellerPackagePreset.findMany({
      where: { sellerProfileId: auth.seller.sellerProfileId },
      orderBy: { name: "asc" },
    }),
  ]);
  const savedPresets = presets.map((preset) => ({
    id: preset.id,
    name: preset.name,
    lengthIn: preset.lengthTenths / 10,
    widthIn: preset.widthTenths / 10,
    heightIn: preset.heightTenths / 10,
    weightOz: preset.weightTenths / 10,
  }));
  const builtin = PACKAGE_PRESETS.find((preset) => preset.id === profile?.defaultPresetId);
  const savedDefault = savedPresets.find((preset) => preset.id === profile?.defaultPresetId);
  const shippingDefaults: ShippingDefaults | undefined = profile
    ? {
        handlingDays: profile.handlingDays,
        carriers: profile.carriers.filter((carrier): carrier is ParcelCarrier => carrier !== "DHL"),
        serviceLevel: profile.serviceLevel === "EXPEDITED" ? "expedited" : "ground",
        insuranceRequired: profile.insuranceRequired,
        signatureRequired: profile.signatureRequired,
        packagePreset: profile.defaultPresetId,
        parcelLengthIn: builtin?.parcel.lengthIn ?? savedDefault?.lengthIn ?? null,
        parcelWidthIn: builtin?.parcel.widthIn ?? savedDefault?.widthIn ?? null,
        parcelHeightIn: builtin?.parcel.heightIn ?? savedDefault?.heightIn ?? null,
        parcelWeightOz: builtin?.parcel.weightOz ?? savedDefault?.weightOz ?? null,
        savedPresets,
      }
    : savedPresets.length > 0
      ? {
          handlingDays: 3,
          carriers: ["USPS", "UPS", "FEDEX"],
          serviceLevel: "ground",
          insuranceRequired: false,
          signatureRequired: false,
          packagePreset: null,
          parcelLengthIn: null,
          parcelWidthIn: null,
          parcelHeightIn: null,
          parcelWeightOz: null,
          savedPresets,
        }
      : undefined;

  const gallery = await prisma.galleryProfile.findFirst({
    where: { sellerProfileId: auth.seller.sellerProfileId },
    select: {
      artists: {
        where: { approvalStatus: "APPROVED" },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      },
    },
  });

  return (
    <div>
      <div className="mb-10 text-center">
        <div className="eyebrow justify-center before:hidden">Add a Product</div>
        <h1 className="sec-title">
          List a <em>new piece</em>
        </h1>
        <p className="mx-auto max-w-xl text-[0.95rem] font-light leading-loose text-[var(--muted2)]">
          Every listing needs at least 5 photos of the piece. The plan sets the maximum:
          15, 10, or 5. UpSycle Market accepts only original work created by the artist.
          AI-generated work is not permitted. Listings found to be AI-generated will be removed
          and may lead to account removal.
        </p>
      </div>
      <TradeDisclosurePanel acknowledged={Boolean(disclosure?.tradeDisclosureAcknowledgedAt)} />
      <ProductForm
        categories={categories}
        maxPhotos={auth.ok ? maxListingPhotos(auth.seller.tier) : undefined}
        shippingDefaults={shippingDefaults}
        rosterArtists={gallery ? gallery.artists : null}
      />
    </div>
  );
}
