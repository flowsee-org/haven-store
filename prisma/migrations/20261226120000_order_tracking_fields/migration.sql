-- Postal tracking code and carrier recorded by the admin for a fulfilled order.
ALTER TABLE "Order" ADD COLUMN "trackingNumber" TEXT;
ALTER TABLE "Order" ADD COLUMN "shippingCarrier" TEXT;
