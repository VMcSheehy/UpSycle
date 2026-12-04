-- One Stripe customer per user, reused by seller and gallery checkout.
ALTER TABLE "users" ADD COLUMN "stripeCustomerId" TEXT;

CREATE UNIQUE INDEX "users_stripeCustomerId_key" ON "users"("stripeCustomerId");
