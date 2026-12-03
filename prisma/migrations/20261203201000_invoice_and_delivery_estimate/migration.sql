-- Receipt fields and the delivery estimate shown with a tracking number.
ALTER TABLE "orders" ADD COLUMN "taxCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "orders" ADD COLUMN "cardLast4" TEXT;
ALTER TABLE "shipments" ADD COLUMN "estimatedDelivery" TEXT;
