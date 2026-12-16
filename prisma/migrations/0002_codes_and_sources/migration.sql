-- CreateEnum
CREATE TYPE "Delivery" AS ENUM ('FILE', 'CODE');

-- AlterTable
ALTER TABLE "StoreVisit" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'direct';

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "delivery" "Delivery" NOT NULL DEFAULT 'FILE';

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'direct';

-- CreateTable
CREATE TABLE "ProductCode" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "valueEncrypted" TEXT NOT NULL,
    "valueHash" TEXT NOT NULL,
    "reservedOrderId" TEXT,
    "reservedUntil" TIMESTAMP(3),
    "orderItemId" TEXT,
    "userId" TEXT,
    "assignedAt" TIMESTAMP(3),
    "revealedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductCode_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProductCode_orderItemId_key" ON "ProductCode"("orderItemId");

-- CreateIndex
CREATE INDEX "ProductCode_productId_orderItemId_idx" ON "ProductCode"("productId", "orderItemId");

-- CreateIndex
CREATE INDEX "ProductCode_userId_idx" ON "ProductCode"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductCode_productId_valueHash_key" ON "ProductCode"("productId", "valueHash");

-- AddForeignKey
ALTER TABLE "ProductCode" ADD CONSTRAINT "ProductCode_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductCode" ADD CONSTRAINT "ProductCode_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
