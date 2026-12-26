-- Store favorites against the signed-in customer's phone number so they follow
-- the account across devices. OTP session accounts do not always have a User row.
ALTER TABLE "Favorite" ADD COLUMN "accountPhone" TEXT;

-- Backfill existing favorites from the user they belong to.
UPDATE "Favorite" AS f
SET "accountPhone" = u."phoneNumber"
FROM "User" AS u
WHERE f."userId" = u."id";

ALTER TABLE "Favorite" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "Favorite" ALTER COLUMN "accountPhone" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Favorite_accountPhone_productId_key" ON "Favorite"("accountPhone", "productId");
