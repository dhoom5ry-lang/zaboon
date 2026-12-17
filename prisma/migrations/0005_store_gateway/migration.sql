-- AlterTable
ALTER TABLE "Store" ADD COLUMN     "bank" TEXT,
ADD COLUMN     "payEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "payLive" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "payPublic" TEXT,
ADD COLUMN     "paySecretEncrypted" TEXT;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "direct" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "payeeStoreId" TEXT;

-- AlterTable
ALTER TABLE "Withdrawal" ADD COLUMN     "bank" TEXT,
ADD COLUMN     "ibanEncrypted" TEXT,
ADD COLUMN     "ibanName" TEXT;
