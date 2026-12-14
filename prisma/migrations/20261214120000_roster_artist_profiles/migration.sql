-- Roster artists can carry a public portrait and a short bio.
-- Slugs are unique inside one gallery so each artist has a page.
ALTER TABLE "gallery_artists" ADD COLUMN "photoUrl" TEXT;
ALTER TABLE "gallery_artists" ADD COLUMN "bio" TEXT;
ALTER TABLE "gallery_artists" ADD COLUMN "slug" TEXT;

UPDATE "gallery_artists" SET "slug" = "id" WHERE "slug" IS NULL;

ALTER TABLE "gallery_artists" ALTER COLUMN "slug" SET NOT NULL;

CREATE UNIQUE INDEX "gallery_artists_galleryProfileId_slug_key" ON "gallery_artists"("galleryProfileId", "slug");

-- Receipt lines keep the artist and gallery names from the moment of purchase.
-- The order line's seller account stays the gallery shop.
ALTER TABLE "order_items" ADD COLUMN "artistCreditName" TEXT;
ALTER TABLE "order_items" ADD COLUMN "galleryCreditName" TEXT;
