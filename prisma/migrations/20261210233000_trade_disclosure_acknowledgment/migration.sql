-- Seller acknowledgment that trade members buy at the trade discount,
-- and a snapshot of the discount percent on each order line.

ALTER TABLE "seller_profiles" ADD COLUMN "tradeDisclosureAcknowledgedAt" TIMESTAMP(3);
ALTER TABLE "gallery_profiles" ADD COLUMN "tradeDisclosureAcknowledgedAt" TIMESTAMP(3);
ALTER TABLE "order_items" ADD COLUMN "tradeDiscountPercent" INTEGER NOT NULL DEFAULT 0;
