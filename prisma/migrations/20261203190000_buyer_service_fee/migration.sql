-- Buyer service fee, stored on the checkout and the order so the receipt,
-- a later full refund, and the webhook all use the amount charged.
ALTER TABLE "orders" ADD COLUMN "buyerServiceFeeCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "orders" ADD COLUMN "buyerFeeRefundedCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "pending_checkouts" ADD COLUMN "buyerServiceFeeCents" INTEGER NOT NULL DEFAULT 0;
