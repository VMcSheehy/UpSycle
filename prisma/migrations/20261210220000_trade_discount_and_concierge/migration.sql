-- Per-listing trade discount, trade-order commission snapshots, and concierge projects.

ALTER TABLE "products" ADD COLUMN "tradeDiscountEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "products" ADD COLUMN "tradeDiscountPercent" INTEGER NOT NULL DEFAULT 15;

ALTER TABLE "products" ADD CONSTRAINT "products_trade_discount_percent_range"
  CHECK ("tradeDiscountPercent" >= 10 AND "tradeDiscountPercent" <= 25);

ALTER TABLE "order_items" ADD COLUMN "listUnitPriceCents" INTEGER;
UPDATE "order_items" SET "listUnitPriceCents" = "unitPriceCents" WHERE "listUnitPriceCents" IS NULL;
ALTER TABLE "order_items" ALTER COLUMN "listUnitPriceCents" SET NOT NULL;
ALTER TABLE "order_items" ADD COLUMN "commissionCents" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "orders" ADD COLUMN "tradeOrder" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "orders" ADD COLUMN "conciergeFeeCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "orders" ADD COLUMN "conciergeProjectId" TEXT;

ALTER TABLE "pending_checkouts" ADD COLUMN "tradeOrder" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "pending_checkouts" ADD COLUMN "conciergeProjectId" TEXT;
ALTER TABLE "pending_checkouts" ADD COLUMN "conciergeFeeCents" INTEGER NOT NULL DEFAULT 0;

CREATE TYPE "ConciergeProjectStatus" AS ENUM ('OPEN', 'CLOSED');

CREATE TABLE "concierge_projects" (
    "id" TEXT NOT NULL,
    "tradeProfileId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "projectType" TEXT NOT NULL,
    "status" "ConciergeProjectStatus" NOT NULL DEFAULT 'OPEN',
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "concierge_projects_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "concierge_projects_tradeProfileId_idx" ON "concierge_projects"("tradeProfileId");
CREATE INDEX "orders_conciergeProjectId_idx" ON "orders"("conciergeProjectId");

ALTER TABLE "concierge_projects" ADD CONSTRAINT "concierge_projects_tradeProfileId_fkey"
  FOREIGN KEY ("tradeProfileId") REFERENCES "trade_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "orders" ADD CONSTRAINT "orders_conciergeProjectId_fkey"
  FOREIGN KEY ("conciergeProjectId") REFERENCES "concierge_projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
