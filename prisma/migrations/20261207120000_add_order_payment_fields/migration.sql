-- Persist how and when an order was paid so the admin payments report can be
-- driven by real data instead of an inferred placeholder.
ALTER TABLE "Order" ADD COLUMN "paymentMethod" TEXT;
ALTER TABLE "Order" ADD COLUMN "paidAt" TIMESTAMP(3);
