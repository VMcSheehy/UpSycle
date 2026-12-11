-- Refund and dispute notes on an order, and Trade Pro billing status.
ALTER TABLE "orders" ADD COLUMN "refundedAt" TIMESTAMP(3),
ADD COLUMN "chargeRefundedCents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "stripeDisputeId" TEXT,
ADD COLUMN "disputedAt" TIMESTAMP(3),
ADD COLUMN "disputeStatus" TEXT;

CREATE TYPE "TradeBillingStatus" AS ENUM ('NONE', 'TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELED');

ALTER TABLE "trade_profiles" ADD COLUMN "billingStatus" "TradeBillingStatus" NOT NULL DEFAULT 'NONE';
