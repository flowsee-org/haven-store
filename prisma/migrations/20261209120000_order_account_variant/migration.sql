-- Link orders to the signed-in customer account so order history follows the user.
ALTER TABLE "Order" ADD COLUMN "accountPhone" TEXT;

-- Remember the exact variant bought so cancel/refund restores the correct stock row.
ALTER TABLE "OrderItem" ADD COLUMN "variantId" TEXT;

CREATE INDEX "Order_accountPhone_idx" ON "Order"("accountPhone");
