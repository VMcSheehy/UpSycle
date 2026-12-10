-- Application queue shared by artists, galleries, Vivian, and the owner.

CREATE TYPE "ApplicationKind" AS ENUM ('ARTIST', 'GALLERY');

CREATE TYPE "ApplicationPipelineStatus" AS ENUM (
    'SUBMITTED',
    'VETTING',
    'AUTO_APPROVED',
    'NEEDS_REVIEW',
    'AUTO_DECLINED',
    'APPEALED',
    'APPROVED',
    'DECLINED'
);

CREATE TYPE "VettingVerdict" AS ENUM ('PASS', 'REVIEW', 'FAIL');

CREATE TYPE "VettingConfidence" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

CREATE TABLE "marketplace_applications" (
    "id" TEXT NOT NULL,
    "kind" "ApplicationKind" NOT NULL,
    "sellerProfileId" TEXT,
    "galleryProfileId" TEXT,
    "status" "ApplicationPipelineStatus" NOT NULL DEFAULT 'SUBMITTED',
    "appealToken" TEXT NOT NULL,
    "applicantName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "discipline" TEXT,
    "websiteUrl" TEXT,
    "instagramUrl" TEXT,
    "portfolioUrl" TEXT,
    "verdict" "VettingVerdict",
    "confidence" "VettingConfidence",
    "summary" TEXT,
    "findings" JSONB,
    "rulesFailed" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "checkedAt" TIMESTAMP(3),
    "checkedBy" TEXT,
    "appealMessage" TEXT,
    "appealLinks" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "appealedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "marketplace_applications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "application_audit_events" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_audit_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "marketplace_applications_sellerProfileId_key" ON "marketplace_applications"("sellerProfileId");
CREATE UNIQUE INDEX "marketplace_applications_galleryProfileId_key" ON "marketplace_applications"("galleryProfileId");
CREATE UNIQUE INDEX "marketplace_applications_appealToken_key" ON "marketplace_applications"("appealToken");
CREATE INDEX "marketplace_applications_status_createdAt_idx" ON "marketplace_applications"("status", "createdAt");
CREATE INDEX "application_audit_events_applicationId_createdAt_idx" ON "application_audit_events"("applicationId", "createdAt");

ALTER TABLE "marketplace_applications"
ADD CONSTRAINT "marketplace_applications_sellerProfileId_fkey"
FOREIGN KEY ("sellerProfileId") REFERENCES "seller_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "marketplace_applications"
ADD CONSTRAINT "marketplace_applications_galleryProfileId_fkey"
FOREIGN KEY ("galleryProfileId") REFERENCES "gallery_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "application_audit_events"
ADD CONSTRAINT "application_audit_events_applicationId_fkey"
FOREIGN KEY ("applicationId") REFERENCES "marketplace_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "marketplace_applications"
ADD CONSTRAINT "marketplace_applications_subject_check"
CHECK (
    ("sellerProfileId" IS NOT NULL AND "galleryProfileId" IS NULL)
    OR ("sellerProfileId" IS NULL AND "galleryProfileId" IS NOT NULL)
);
