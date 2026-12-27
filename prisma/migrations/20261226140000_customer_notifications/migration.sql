-- Customer account notifications for order status updates, postal tracking
-- codes and "notify me" stock-alert responses.
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "accountPhone" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "href" TEXT,
    "orderNumber" TEXT,
    "productSlug" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Notification_accountPhone_createdAt_idx" ON "Notification"("accountPhone", "createdAt");

-- CreateIndex
CREATE INDEX "Notification_accountPhone_readAt_idx" ON "Notification"("accountPhone", "readAt");
