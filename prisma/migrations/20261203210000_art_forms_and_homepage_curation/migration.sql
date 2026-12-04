-- Five art forms for the public market, plus admin homepage curation.
INSERT INTO "categories" ("id", "name", "slug", "parentId")
SELECT gen_random_uuid()::text, 'Painting', 'painting', NULL
WHERE NOT EXISTS (SELECT 1 FROM "categories" WHERE "slug" = 'painting');

INSERT INTO "categories" ("id", "name", "slug", "parentId")
SELECT gen_random_uuid()::text, 'Photography', 'photography', NULL
WHERE NOT EXISTS (SELECT 1 FROM "categories" WHERE "slug" = 'photography');

INSERT INTO "categories" ("id", "name", "slug", "parentId")
SELECT gen_random_uuid()::text, 'Glass', 'glass', NULL
WHERE NOT EXISTS (SELECT 1 FROM "categories" WHERE "slug" = 'glass');

INSERT INTO "categories" ("id", "name", "slug", "parentId")
SELECT gen_random_uuid()::text, 'Woodworking', 'woodworking', NULL
WHERE NOT EXISTS (SELECT 1 FROM "categories" WHERE "slug" = 'woodworking');

CREATE TABLE "homepage_curations" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "sellerProfileId" TEXT,
    "productId" TEXT,
    "portraitUrl" TEXT,
    "studioPhotoUrl" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "homepage_curations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "homepage_curations_kind_active_idx" ON "homepage_curations"("kind", "active");
