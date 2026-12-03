-- Top Artist week overrides, and the timestamp a piece sold out.
ALTER TABLE "homepage_curations" ADD COLUMN "monthKey" TEXT;
ALTER TABLE "homepage_curations" ADD COLUMN "weekIndex" INTEGER;
ALTER TABLE "products" ADD COLUMN "soldAt" TIMESTAMP(3);

CREATE INDEX "homepage_curations_monthKey_weekIndex_idx" ON "homepage_curations"("monthKey", "weekIndex");
CREATE INDEX "products_soldAt_idx" ON "products"("soldAt");
