-- CreateTable
CREATE TABLE "Category" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "image" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
ALTER TABLE "Product" ADD COLUMN "categoryId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");

-- CreateIndex
CREATE INDEX "Product_categoryId_idx" ON "Product"("categoryId");

-- Seed the initial category taxonomy from the legacy free-text product values
-- so existing products keep their category linkage during the column migration.
INSERT INTO "Category" ("id", "slug", "title", "description", "image", "isActive", "sortOrder", "createdAt", "updatedAt") VALUES
    ('11111111-1111-1111-1111-111111110001', 'شلوار', 'شلوار', NULL, NULL, true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('11111111-1111-1111-1111-111111110002', 'تیشرت', 'تیشرت', NULL, NULL, true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('11111111-1111-1111-1111-111111110003', 'بلوز', 'بلوز', NULL, NULL, true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

UPDATE "Product" SET "categoryId" = (
    SELECT c."id" FROM "Category" c WHERE c."slug" = "Product"."category"
) WHERE "categoryId" IS NULL;

-- DropColumn
ALTER TABLE "Product" DROP COLUMN "category";
