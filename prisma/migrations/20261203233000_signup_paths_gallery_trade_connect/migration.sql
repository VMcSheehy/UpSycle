-- Signup paths, gallery and trade accounts, terms records, and Connect payouts.
-- Existing approved shops were already public before Connect existed, so they
-- stay published. New applications stay unpublished until payouts are verified.

ALTER TYPE "Role" ADD VALUE 'GALLERY';
ALTER TYPE "Role" ADD VALUE 'DESIGNER';
ALTER TYPE "SellerApprovalStatus" ADD VALUE 'REJECTED';
ALTER TYPE "SellerApprovalStatus" ADD VALUE 'NEEDS_INFO';

CREATE TYPE "SignupPath" AS ENUM ('ARTIST', 'GALLERY', 'DESIGNER', 'COLLECTOR');
CREATE TYPE "GalleryPlan" AS ENUM ('STUDIO', 'COLLECTIVE', 'SHOWCASE', 'ENTERPRISE');
CREATE TYPE "GalleryBillingStatus" AS ENUM ('NONE', 'TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELED', 'COMPED');

ALTER TABLE "users" ADD COLUMN "signupPath" "SignupPath";
ALTER TABLE "users" ADD COLUMN "marketingOptIn" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "seller_profiles" ADD COLUMN "primaryArtForm" TEXT;
ALTER TABLE "seller_profiles" ADD COLUMN "exhibitions" TEXT;
ALTER TABLE "seller_profiles" ADD COLUMN "stripeConnectAccountId" TEXT;
ALTER TABLE "seller_profiles" ADD COLUMN "payoutsEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "seller_profiles" ADD COLUMN "chargesEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "seller_profiles" ADD COLUMN "connectDetailsSubmitted" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "seller_profiles" ADD COLUMN "reviewNote" TEXT;

CREATE UNIQUE INDEX "seller_profiles_stripeConnectAccountId_key" ON "seller_profiles"("stripeConnectAccountId");

UPDATE "seller_profiles" SET "payoutsEnabled" = true WHERE "approvalStatus" = 'APPROVED';

ALTER TABLE "products" ADD COLUMN "galleryArtistId" TEXT;

CREATE TABLE "terms_acceptances" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "document" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "signupPath" "SignupPath",
    CONSTRAINT "terms_acceptances_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "terms_acceptances_userId_document_idx" ON "terms_acceptances"("userId", "document");

ALTER TABLE "terms_acceptances" ADD CONSTRAINT "terms_acceptances_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "gallery_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "galleryName" TEXT NOT NULL,
    "legalEntity" TEXT NOT NULL,
    "line1" TEXT NOT NULL,
    "line2" TEXT,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "postalCode" TEXT NOT NULL,
    "country" TEXT NOT NULL DEFAULT 'US',
    "websiteUrl" TEXT NOT NULL,
    "instagramUrl" TEXT NOT NULL,
    "yearsOperating" INTEGER NOT NULL,
    "artistCount" INTEGER NOT NULL,
    "mediums" TEXT[],
    "consignmentConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "plan" "GalleryPlan" NOT NULL,
    "billingInterval" TEXT NOT NULL DEFAULT 'month',
    "foundingClaim" BOOLEAN NOT NULL DEFAULT false,
    "applicationStatus" "SellerApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "billingStatus" "GalleryBillingStatus" NOT NULL DEFAULT 'NONE',
    "trialEndsAt" TIMESTAMP(3),
    "story" TEXT,
    "stripeConnectAccountId" TEXT,
    "payoutsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "chargesEnabled" BOOLEAN NOT NULL DEFAULT false,
    "connectDetailsSubmitted" BOOLEAN NOT NULL DEFAULT false,
    "reviewNote" TEXT,
    "sellerProfileId" TEXT,
    "stripeCustomerId" TEXT,
    "stripeSubscriptionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "gallery_profiles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "gallery_profiles_userId_key" ON "gallery_profiles"("userId");
CREATE UNIQUE INDEX "gallery_profiles_slug_key" ON "gallery_profiles"("slug");
CREATE UNIQUE INDEX "gallery_profiles_stripeConnectAccountId_key" ON "gallery_profiles"("stripeConnectAccountId");
CREATE UNIQUE INDEX "gallery_profiles_sellerProfileId_key" ON "gallery_profiles"("sellerProfileId");
CREATE UNIQUE INDEX "gallery_profiles_stripeSubscriptionId_key" ON "gallery_profiles"("stripeSubscriptionId");

ALTER TABLE "gallery_profiles" ADD CONSTRAINT "gallery_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "gallery_profiles" ADD CONSTRAINT "gallery_profiles_sellerProfileId_fkey" FOREIGN KEY ("sellerProfileId") REFERENCES "seller_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "gallery_sample_photos" (
    "id" TEXT NOT NULL,
    "galleryProfileId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "gallery_sample_photos_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "gallery_sample_photos" ADD CONSTRAINT "gallery_sample_photos_galleryProfileId_fkey" FOREIGN KEY ("galleryProfileId") REFERENCES "gallery_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "gallery_artists" (
    "id" TEXT NOT NULL,
    "galleryProfileId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "links" TEXT[],
    "approvalStatus" "SellerApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "reviewNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "gallery_artists_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "gallery_artists_galleryProfileId_idx" ON "gallery_artists"("galleryProfileId");

ALTER TABLE "gallery_artists" ADD CONSTRAINT "gallery_artists_galleryProfileId_fkey" FOREIGN KEY ("galleryProfileId") REFERENCES "gallery_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "products" ADD CONSTRAINT "products_galleryArtistId_fkey" FOREIGN KEY ("galleryArtistId") REFERENCES "gallery_artists"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "gallery_addon_purchases" (
    "id" TEXT NOT NULL,
    "galleryProfileId" TEXT NOT NULL,
    "addonKey" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "amountCents" INTEGER NOT NULL,
    "billingInterval" TEXT,
    "stripeCheckoutSessionId" TEXT,
    "stripeSubscriptionId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "gallery_addon_purchases_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "gallery_addon_purchases_stripeCheckoutSessionId_key" ON "gallery_addon_purchases"("stripeCheckoutSessionId");
CREATE UNIQUE INDEX "gallery_addon_purchases_stripeSubscriptionId_key" ON "gallery_addon_purchases"("stripeSubscriptionId");
CREATE INDEX "gallery_addon_purchases_galleryProfileId_idx" ON "gallery_addon_purchases"("galleryProfileId");

ALTER TABLE "gallery_addon_purchases" ADD CONSTRAINT "gallery_addon_purchases_galleryProfileId_fkey" FOREIGN KEY ("galleryProfileId") REFERENCES "gallery_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "trade_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "firmName" TEXT NOT NULL,
    "websiteUrl" TEXT NOT NULL,
    "roleTitle" TEXT NOT NULL,
    "yearsInPractice" INTEGER NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "serviceArea" TEXT NOT NULL,
    "projectTypes" TEXT[],
    "typicalBudget" TEXT,
    "memberships" TEXT,
    "resaleCertificateUrl" TEXT,
    "approvalStatus" "SellerApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "foundingDesigner" BOOLEAN NOT NULL DEFAULT false,
    "tradeProFreeUntil" TIMESTAMP(3),
    "tradeProPaidUntil" TIMESTAMP(3),
    "conciergeName" TEXT,
    "reviewNote" TEXT,
    "stripeCustomerId" TEXT,
    "stripeSubscriptionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "trade_profiles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "trade_profiles_userId_key" ON "trade_profiles"("userId");
CREATE UNIQUE INDEX "trade_profiles_stripeSubscriptionId_key" ON "trade_profiles"("stripeSubscriptionId");

ALTER TABLE "trade_profiles" ADD CONSTRAINT "trade_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "connect_transfers" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "sellerProfileId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "stripeTransferId" TEXT,
    "status" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "connect_transfers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "connect_transfers_stripeTransferId_key" ON "connect_transfers"("stripeTransferId");
CREATE UNIQUE INDEX "connect_transfers_orderId_sellerProfileId_key" ON "connect_transfers"("orderId", "sellerProfileId");

ALTER TABLE "connect_transfers" ADD CONSTRAINT "connect_transfers_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "connect_transfers" ADD CONSTRAINT "connect_transfers_sellerProfileId_fkey" FOREIGN KEY ("sellerProfileId") REFERENCES "seller_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
