-- أنشطة المتجر من معالج الإنشاء، واللون الجديد للمنصة
ALTER TABLE "Store" ADD COLUMN "activities" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Store" ALTER COLUMN "accent" SET DEFAULT '#EA580C';
UPDATE "Setting" SET "value" = '"#EA580C"'::jsonb WHERE "key" = 'primary' AND "value" #>> '{}' IN ('#2457E6', '#2457e6');
UPDATE "Setting" SET "value" = '"#1A1A1F"'::jsonb WHERE "key" = 'ink' AND "value" #>> '{}' IN ('#172B59', '#172b59');
