CREATE TYPE "TradeHoldStatus" AS ENUM ('HELD', 'CAPTURED', 'RELEASED');

CREATE TABLE "trade_approval_holds" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "tradeProfileId" TEXT NOT NULL,
    "stripePaymentIntentId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "shippingCents" INTEGER NOT NULL,
    "status" "TradeHoldStatus" NOT NULL DEFAULT 'HELD',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "capturedAt" TIMESTAMP(3),
    "releasedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trade_approval_holds_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "trade_approval_holds_orderId_key" ON "trade_approval_holds"("orderId");
CREATE UNIQUE INDEX "trade_approval_holds_stripePaymentIntentId_key" ON "trade_approval_holds"("stripePaymentIntentId");
CREATE INDEX "trade_approval_holds_status_expiresAt_idx" ON "trade_approval_holds"("status", "expiresAt");

ALTER TABLE "trade_approval_holds" ADD CONSTRAINT "trade_approval_holds_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "trade_approval_holds" ADD CONSTRAINT "trade_approval_holds_tradeProfileId_fkey" FOREIGN KEY ("tradeProfileId") REFERENCES "trade_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
