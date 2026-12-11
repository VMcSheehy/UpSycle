-- Per-listing carrier choices, seller shipping defaults, and white-glove quotes.
-- Buyers pay a live carrier rate. This migration does not add a flat rate.

-- CreateEnum
CREATE TYPE "ShippingServiceLevel" AS ENUM ('GROUND', 'EXPEDITED');

-- CreateEnum
CREATE TYPE "ShippingQuoteStatus" AS ENUM ('REQUESTED', 'QUOTED', 'PAID', 'DECLINED');

-- AlterTable
ALTER TABLE "products" ADD COLUMN "allowedCarriers" "ShippingCarrier"[] NOT NULL DEFAULT ARRAY['USPS', 'UPS', 'FEDEX']::"ShippingCarrier"[];
ALTER TABLE "products" ADD COLUMN "serviceLevel" "ShippingServiceLevel" NOT NULL DEFAULT 'GROUND';
ALTER TABLE "products" ADD COLUMN "insuranceRequired" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "products" ADD COLUMN "signatureRequired" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "products" ADD COLUMN "handlingDays" INTEGER NOT NULL DEFAULT 3;
ALTER TABLE "products" ADD COLUMN "whiteGlove" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "seller_shipping_profiles" (
    "id" TEXT NOT NULL,
    "sellerProfileId" TEXT NOT NULL,
    "handlingDays" INTEGER NOT NULL DEFAULT 3,
    "carriers" "ShippingCarrier"[] NOT NULL DEFAULT ARRAY['USPS', 'UPS', 'FEDEX']::"ShippingCarrier"[],
    "serviceLevel" "ShippingServiceLevel" NOT NULL DEFAULT 'GROUND',
    "insuranceRequired" BOOLEAN NOT NULL DEFAULT false,
    "signatureRequired" BOOLEAN NOT NULL DEFAULT false,
    "defaultPresetId" TEXT,

    CONSTRAINT "seller_shipping_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seller_package_presets" (
    "id" TEXT NOT NULL,
    "sellerProfileId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "lengthTenths" INTEGER NOT NULL,
    "widthTenths" INTEGER NOT NULL,
    "heightTenths" INTEGER NOT NULL,
    "weightTenths" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seller_package_presets_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "shipping_quotes" ADD COLUMN "productId" TEXT;

-- AlterTable
ALTER TABLE "shipping_quote_requests" ADD COLUMN "status" "ShippingQuoteStatus" NOT NULL DEFAULT 'REQUESTED';
ALTER TABLE "shipping_quote_requests" ADD COLUMN "quotedAmountCents" INTEGER;
ALTER TABLE "shipping_quote_requests" ADD COLUMN "quotedAt" TIMESTAMP(3);
ALTER TABLE "shipping_quote_requests" ADD COLUMN "quotedByUserId" TEXT;
ALTER TABLE "shipping_quote_requests" ADD COLUMN "buyerId" TEXT;
ALTER TABLE "shipping_quote_requests" ADD COLUMN "orderId" TEXT;
ALTER TABLE "shipping_quote_requests" ADD COLUMN "sellerNote" TEXT;
ALTER TABLE "shipping_quote_requests" ADD COLUMN "paidAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "seller_shipping_profiles_sellerProfileId_key" ON "seller_shipping_profiles"("sellerProfileId");

-- CreateIndex
CREATE INDEX "seller_package_presets_sellerProfileId_idx" ON "seller_package_presets"("sellerProfileId");

-- CreateIndex
CREATE INDEX "shipping_quotes_buyerId_productId_idx" ON "shipping_quotes"("buyerId", "productId");

-- CreateIndex
CREATE INDEX "shipping_quote_requests_buyerId_productId_idx" ON "shipping_quote_requests"("buyerId", "productId");

-- AddForeignKey
ALTER TABLE "seller_shipping_profiles" ADD CONSTRAINT "seller_shipping_profiles_sellerProfileId_fkey" FOREIGN KEY ("sellerProfileId") REFERENCES "seller_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_package_presets" ADD CONSTRAINT "seller_package_presets_sellerProfileId_fkey" FOREIGN KEY ("sellerProfileId") REFERENCES "seller_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipping_quotes" ADD CONSTRAINT "shipping_quotes_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipping_quote_requests" ADD CONSTRAINT "shipping_quote_requests_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipping_quote_requests" ADD CONSTRAINT "shipping_quote_requests_quotedByUserId_fkey" FOREIGN KEY ("quotedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipping_quote_requests" ADD CONSTRAINT "shipping_quote_requests_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
