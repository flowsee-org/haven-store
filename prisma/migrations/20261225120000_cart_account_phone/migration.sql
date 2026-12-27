-- Persist each customer's cart by account phone; OTP accounts may not have a User row.
CREATE TABLE "AccountCart" (
    "accountPhone" TEXT NOT NULL,
    "items" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AccountCart_pkey" PRIMARY KEY ("accountPhone")
);
