-- Four-week purchases and the included monthly highlight week.
CREATE TYPE "PlacementTerm" AS ENUM ('WEEK', 'CYCLE', 'INCLUDED');

CREATE TABLE "placement_bookings" (
    "id" TEXT NOT NULL,
    "sellerProfileId" TEXT NOT NULL,
    "pageType" "PlacementPageType" NOT NULL,
    "categoryId" TEXT,
    "term" "PlacementTerm" NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "weekCount" INTEGER NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "stripePaymentId" TEXT,
    "monthKey" TEXT,
    "weekIndex" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "placement_bookings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "placement_bookings_stripePaymentId_key" ON "placement_bookings"("stripePaymentId");
CREATE INDEX "placement_bookings_sellerProfileId_monthKey_idx" ON "placement_bookings"("sellerProfileId", "monthKey");
CREATE INDEX "placement_bookings_pageType_categoryId_startsAt_idx" ON "placement_bookings"("pageType", "categoryId", "startsAt");
CREATE UNIQUE INDEX "placement_bookings_one_included_month" ON "placement_bookings"("sellerProfileId", "monthKey") WHERE "term" = 'INCLUDED' AND "monthKey" IS NOT NULL;

ALTER TABLE "placement_bookings" ADD CONSTRAINT "placement_bookings_sellerProfileId_fkey" FOREIGN KEY ("sellerProfileId") REFERENCES "seller_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "placement_bookings" ADD CONSTRAINT "placement_bookings_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "featured_slot_purchases" ADD COLUMN "term" "PlacementTerm" NOT NULL DEFAULT 'WEEK';
ALTER TABLE "featured_slot_purchases" ADD COLUMN "bookingId" TEXT;

CREATE INDEX "featured_slot_purchases_bookingId_idx" ON "featured_slot_purchases"("bookingId");

ALTER TABLE "featured_slot_purchases" ADD CONSTRAINT "featured_slot_purchases_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "placement_bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
