-- CreateEnum
CREATE TYPE "PackageType" AS ENUM ('DOCUMENT', 'PARCEL', 'FRAGILE', 'PERISHABLE', 'OTHER');

-- CreateEnum
CREATE TYPE "ServiceType" AS ENUM ('STANDARD', 'EXPRESS', 'SAME_DAY');

-- Rename the old ambiguous customer columns to the receiver party.
ALTER TABLE "orders" RENAME COLUMN "customerName" TO "receiverName";
ALTER TABLE "orders" RENAME COLUMN "customerPhone" TO "receiverPhone";
ALTER TABLE "orders" ALTER COLUMN "receiverPhone" DROP NOT NULL;

-- Sender columns (backfilled from the old customer data).
ALTER TABLE "orders" ADD COLUMN "senderName" TEXT;
ALTER TABLE "orders" ADD COLUMN "senderPhone" TEXT;
UPDATE "orders" SET "senderName" = "receiverName", "senderPhone" = "receiverPhone";
ALTER TABLE "orders" ALTER COLUMN "senderName" SET NOT NULL;
ALTER TABLE "orders" ADD COLUMN "senderEmail" TEXT;
ALTER TABLE "orders" ADD COLUMN "pickupNote" TEXT;

-- Receiver extras.
ALTER TABLE "orders" ADD COLUMN "receiverEmail" TEXT;
ALTER TABLE "orders" ADD COLUMN "deliveryNote" TEXT;

-- Package columns (existing rows are backfilled with a generic description).
ALTER TABLE "orders" ADD COLUMN "packageDescription" TEXT;
ALTER TABLE "orders" ADD COLUMN "packageType" "PackageType";
ALTER TABLE "orders" ADD COLUMN "quantity" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "orders" ADD COLUMN "weightKg" DOUBLE PRECISION;
ALTER TABLE "orders" ADD COLUMN "declaredValue" DOUBLE PRECISION;
ALTER TABLE "orders" ADD COLUMN "packageNote" TEXT;
UPDATE "orders" SET "packageDescription" = 'Package';
ALTER TABLE "orders" ALTER COLUMN "packageDescription" SET NOT NULL;

-- Shipment metadata.
ALTER TABLE "orders" ADD COLUMN "referenceNumber" TEXT;
ALTER TABLE "orders" ADD COLUMN "serviceType" "ServiceType";
