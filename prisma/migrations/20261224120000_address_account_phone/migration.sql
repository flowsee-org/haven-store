-- Store delivery addresses against the signed-in customer's phone number so they
-- follow the account across devices. OTP session accounts do not always have a User row.
ALTER TABLE "Address" ADD COLUMN "accountPhone" TEXT;

-- Backfill existing addresses from the user they belong to.
UPDATE "Address" AS a
SET "accountPhone" = u."phoneNumber"
FROM "User" AS u
WHERE a."userId" = u."id";

ALTER TABLE "Address" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "Address" ALTER COLUMN "accountPhone" SET NOT NULL;

-- CreateIndex
CREATE INDEX "Address_accountPhone_idx" ON "Address"("accountPhone");
