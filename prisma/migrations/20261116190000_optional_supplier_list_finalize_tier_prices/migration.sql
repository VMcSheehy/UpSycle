-- Seller applications no longer collect a supplier list. Keep the column so
-- existing answers are not deleted. The original migration created this
-- column without NOT NULL, so it is already nullable. This only adds an
-- empty-array default for new rows that omit the field.
ALTER TABLE "seller_profiles" ALTER COLUMN "supplierList" SET DEFAULT ARRAY[]::TEXT[];

-- Mark any remaining draft tier prices as finalized. The amounts themselves
-- live in later billing migrations and lib/tiers.ts. Benefit columns stay as they are.
UPDATE "tier_plans"
SET "isPricingFinalized" = true,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "isPricingFinalized" = false;
