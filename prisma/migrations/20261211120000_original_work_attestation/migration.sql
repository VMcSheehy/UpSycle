-- Records the required original-work attestation on applications and listings.
-- Existing rows were submitted before the checkbox, so they stay false.

ALTER TABLE "marketplace_applications"
ADD COLUMN "originalWorkAttested" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "products"
ADD COLUMN "originalWorkAttested" BOOLEAN NOT NULL DEFAULT false;
