-- AlterTable
ALTER TABLE "Store" ADD COLUMN     "oldSlugs" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "setup" JSONB NOT NULL DEFAULT '{}';
