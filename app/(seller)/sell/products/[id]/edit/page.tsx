import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { prisma } from "@/lib/prisma";
import type { ParcelCarrier } from "@/lib/shipping";
import { maxListingPhotos } from "@/lib/validation/product";
import { requireSellerPageAuth, sellerAuthFailureMessage } from "@/lib/seller-auth";
import ProductForm, { type CategoryOption, type ShippingDefaults } from "@/components/seller/ProductForm";
import CopySocialLink from "@/components/admin/CopySocialLink";

export const metadata: Metadata = {
  title: "Edit Product — UpSycle Market",
};

// Always fetched live from the DB — no build-time prerender.
export const dynamic = "force-dynamic";

interface EditProductPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditProductPage({ params }: EditProductPageProps) {
  const { id } = await params;
  const auth = await requireSellerPageAuth(`/sell/products/${id}/edit`);

  if (!auth.ok) {
    return (
      <div className="border border-[var(--border)] bg-[var(--charcoal)] p-10 text-center md:p-14">
        <div className="eyebrow justify-center before:hidden">Edit Product</div>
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

  // Ownership check: a product that exists but belongs to a different
  // seller renders the same 404 as a product that doesn't exist at all —
  // this route never confirms/denies existence of other sellers' listings.
  const product = await prisma.product.findUnique({
    where: { id },
    include: { photos: { orderBy: { position: "asc" } } },
  });

  if (!product || product.sellerProfileId !== auth.seller.sellerProfileId) {
    notFound();
  }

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
  const presets = await prisma.sellerPackagePreset.findMany({
    where: { sellerProfileId: auth.seller.sellerProfileId },
    orderBy: { name: "asc" },
  });
  const shippingDefaults: ShippingDefaults = {
    handlingDays: product.handlingDays,
    carriers: product.allowedCarriers.filter((carrier): carrier is ParcelCarrier => carrier !== "DHL"),
    serviceLevel: product.serviceLevel === "EXPEDITED" ? "expedited" : "ground",
    insuranceRequired: product.insuranceRequired,
    signatureRequired: product.signatureRequired,
    packagePreset: product.packagePreset,
    parcelLengthIn: product.parcelLengthTenths != null ? product.parcelLengthTenths / 10 : null,
    parcelWidthIn: product.parcelWidthTenths != null ? product.parcelWidthTenths / 10 : null,
    parcelHeightIn: product.parcelHeightTenths != null ? product.parcelHeightTenths / 10 : null,
    parcelWeightOz: product.parcelWeightTenths != null ? product.parcelWeightTenths / 10 : null,
    savedPresets: presets.map((preset) => ({
      id: preset.id,
      name: preset.name,
      lengthIn: preset.lengthTenths / 10,
      widthIn: preset.widthTenths / 10,
      heightIn: preset.heightTenths / 10,
      weightOz: preset.weightTenths / 10,
    })),
  };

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
        <div className="eyebrow justify-center before:hidden">Edit Product</div>
        <h1 className="sec-title">
          Update <em>{product.title}</em>
        </h1>
      </div>
      <div className="mx-auto mb-10 max-w-md border border-[#C78A6E] p-4">
        <h2 className="mb-3 font-serif text-[1.3rem] text-[#FFEBE4]">Social link</h2>
        <CopySocialLink targetType="listing" productId={product.id} defaultCampaign="listing" />
      </div>
      <ProductForm
        categories={categories}
        product={product}
        shippingDefaults={shippingDefaults}
        maxPhotos={maxListingPhotos(auth.seller.tier)}
        rosterArtists={gallery ? gallery.artists : null}
      />
    </div>
  );
}
