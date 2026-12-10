-- Social landing: shop-the-feed posts, short links, first-party visits,
-- and first-touch / last-touch attribution on signups, applications, and orders.

ALTER TABLE "users" ADD COLUMN "attribution" JSONB;
ALTER TABLE "seller_profiles" ADD COLUMN "attribution" JSONB;
ALTER TABLE "orders" ADD COLUMN "attribution" JSONB;
ALTER TABLE "pending_checkouts" ADD COLUMN "attribution" JSONB;

CREATE TYPE "SocialPlatform" AS ENUM ('INSTAGRAM', 'TIKTOK', 'PINTEREST', 'FACEBOOK');
CREATE TYPE "SocialTargetType" AS ENUM ('LISTING', 'ARTIST', 'CATEGORY', 'URL', 'HOME');

CREATE TABLE "social_feed_posts" (
    "id" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "platform" "SocialPlatform" NOT NULL,
    "targetType" "SocialTargetType" NOT NULL,
    "productId" TEXT,
    "sellerProfileId" TEXT,
    "categorySlug" TEXT,
    "targetUrl" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_feed_posts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "social_links" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "targetType" "SocialTargetType" NOT NULL,
    "productId" TEXT,
    "sellerProfileId" TEXT,
    "categorySlug" TEXT,
    "targetPath" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "medium" TEXT NOT NULL DEFAULT 'social',
    "campaign" TEXT NOT NULL,
    "content" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "social_links_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "social_visits" (
    "id" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "source" TEXT,
    "medium" TEXT,
    "campaign" TEXT,
    "content" TEXT,
    "referrer" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "social_visits_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "social_links_code_key" ON "social_links"("code");
CREATE INDEX "social_feed_posts_hidden_pinned_sortOrder_createdAt_idx" ON "social_feed_posts"("hidden", "pinned", "sortOrder", "createdAt");
CREATE INDEX "social_links_targetPath_platform_campaign_idx" ON "social_links"("targetPath", "platform", "campaign");
CREATE INDEX "social_visits_source_campaign_idx" ON "social_visits"("source", "campaign");
CREATE INDEX "social_visits_createdAt_idx" ON "social_visits"("createdAt");

ALTER TABLE "social_feed_posts" ADD CONSTRAINT "social_feed_posts_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "social_feed_posts" ADD CONSTRAINT "social_feed_posts_sellerProfileId_fkey" FOREIGN KEY ("sellerProfileId") REFERENCES "seller_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "social_links" ADD CONSTRAINT "social_links_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "social_links" ADD CONSTRAINT "social_links_sellerProfileId_fkey" FOREIGN KEY ("sellerProfileId") REFERENCES "seller_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
