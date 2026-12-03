-- Preferred billing interval on the application, seller opt-out for the
-- add-on selection letter, and the buyer newsletter list. Does not change
-- Stripe prices or existing subscriptions.

ALTER TABLE "seller_profiles" ADD COLUMN "preferredBillingInterval" TEXT;
ALTER TABLE "seller_profiles" ADD COLUMN "campaignOptOut" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "seller_profiles" ADD COLUMN "campaignUnsubscribeToken" TEXT;

CREATE UNIQUE INDEX "seller_profiles_campaignUnsubscribeToken_key" ON "seller_profiles"("campaignUnsubscribeToken");

CREATE TABLE "newsletter_subscribers" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "userId" TEXT,
    "optedIn" BOOLEAN NOT NULL DEFAULT false,
    "source" TEXT NOT NULL,
    "unsubscribeToken" TEXT NOT NULL,
    "optedInAt" TIMESTAMP(3),
    "unsubscribedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "newsletter_subscribers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "newsletter_subscribers_email_key" ON "newsletter_subscribers"("email");
CREATE UNIQUE INDEX "newsletter_subscribers_userId_key" ON "newsletter_subscribers"("userId");
CREATE UNIQUE INDEX "newsletter_subscribers_unsubscribeToken_key" ON "newsletter_subscribers"("unsubscribeToken");

ALTER TABLE "newsletter_subscribers" ADD CONSTRAINT "newsletter_subscribers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "campaign_deliveries" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "cycleKey" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "campaign_deliveries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "campaign_deliveries_kind_cycleKey_recipient_key" ON "campaign_deliveries"("kind", "cycleKey", "recipient");
CREATE INDEX "campaign_deliveries_kind_cycleKey_idx" ON "campaign_deliveries"("kind", "cycleKey");
