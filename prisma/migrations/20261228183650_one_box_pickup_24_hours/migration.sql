-- DropForeignKey
ALTER TABLE "Order" DROP CONSTRAINT "Order_deliveryWindowId_fkey";

-- DropForeignKey
ALTER TABLE "OrderItem" DROP CONSTRAINT "OrderItem_sizeId_fkey";

-- DropForeignKey
ALTER TABLE "ProductSize" DROP CONSTRAINT "ProductSize_productId_fkey";

-- DropIndex
DROP INDEX "Order_deliveryDate_deliveryWindowId_idx";

-- DropIndex
DROP INDEX "Order_dueAt_idx";

-- DropIndex
DROP INDEX "Order_status_dueAt_idx";

-- AlterTable
ALTER TABLE "Order" DROP COLUMN "deliveryDate",
DROP COLUMN "deliveryType",
DROP COLUMN "deliveryWindowId",
DROP COLUMN "dueAt",
DROP COLUMN "windowEnd",
DROP COLUMN "windowStart",
ADD COLUMN     "dueFrom" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "dueUntil" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "isPickup" BOOLEAN NOT NULL,
ADD COLUMN     "windowId" TEXT,
ALTER COLUMN "emirate" DROP NOT NULL,
ALTER COLUMN "area" DROP NOT NULL,
ALTER COLUMN "addressLine" DROP NOT NULL;

-- AlterTable
ALTER TABLE "OrderItem" DROP COLUMN "sizeId",
DROP COLUMN "sizeNameAr",
DROP COLUMN "sizeNameEn";

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "compareAtFils" INTEGER,
ADD COLUMN     "lowStockAt" INTEGER NOT NULL DEFAULT 5,
ADD COLUMN     "priceFils" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "stock" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "StoreSettings" DROP COLUMN "asapMinutes",
DROP COLUMN "closedDates",
ADD COLUMN     "closedDays" DATE[] DEFAULT ARRAY[]::DATE[],
ADD COLUMN     "deliveryHoursAhead" INTEGER NOT NULL DEFAULT 24,
ADD COLUMN     "offersPickup" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pickupAddressAr" TEXT,
ADD COLUMN     "pickupAddressEn" TEXT,
ADD COLUMN     "pickupHoursAhead" INTEGER NOT NULL DEFAULT 24;

-- DropTable
DROP TABLE "DeliveryWindow";

-- DropTable
DROP TABLE "ProductSize";

-- DropEnum
DROP TYPE "DeliveryType";

-- CreateTable
CREATE TABLE "TimeWindow" (
    "id" TEXT NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    "maxOrders" INTEGER,

    CONSTRAINT "TimeWindow_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Order_status_dueFrom_idx" ON "Order"("status", "dueFrom");

-- CreateIndex
CREATE INDEX "Order_dueFrom_idx" ON "Order"("dueFrom");

-- CreateIndex
CREATE INDEX "Order_windowId_dueFrom_idx" ON "Order"("windowId", "dueFrom");

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_windowId_fkey" FOREIGN KEY ("windowId") REFERENCES "TimeWindow"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- What Prisma cannot express, listed at the top of the schema
ALTER TABLE "Product"
    ADD CONSTRAINT "Product_stock_not_negative" CHECK ("stock" >= 0),
    ADD CONSTRAINT "Product_visible_with_price" CHECK (NOT "isVisible" OR "priceFils" > 0);
ALTER TABLE "Order"
    ADD CONSTRAINT "Order_delivery_has_address" CHECK ("isPickup" OR ("emirate" IS NOT NULL AND "area" IS NOT NULL AND "addressLine" IS NOT NULL)),
    ADD CONSTRAINT "Order_pickup_is_free" CHECK (NOT "isPickup" OR "deliveryFeeFils" = 0);
