-- One address in the settings becomes a list of branches. An order with a branch is a pickup.

-- CreateTable
CREATE TABLE "Branch" (
    "id" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "addressEn" TEXT NOT NULL,
    "addressAr" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL,

    CONSTRAINT "Branch_pkey" PRIMARY KEY ("id")
);

-- What Prisma cannot express, listed at the top of the schema. Written anew below for the new column
ALTER TABLE "Order"
    DROP CONSTRAINT "Order_delivery_has_address",
    DROP CONSTRAINT "Order_pickup_is_free";

-- AlterTable
ALTER TABLE "Order" DROP COLUMN "isPickup",
ADD COLUMN     "branchId" TEXT;

-- AlterTable
ALTER TABLE "StoreSettings" DROP COLUMN "offersPickup",
DROP COLUMN "pickupAddressAr",
DROP COLUMN "pickupAddressEn";

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Order"
    ADD CONSTRAINT "Order_delivery_has_address" CHECK ("branchId" IS NOT NULL OR ("emirate" IS NOT NULL AND "area" IS NOT NULL AND "addressLine" IS NOT NULL)),
    ADD CONSTRAINT "Order_pickup_is_free" CHECK ("branchId" IS NULL OR "deliveryFeeFils" = 0);
