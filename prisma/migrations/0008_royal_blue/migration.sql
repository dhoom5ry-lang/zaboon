-- الرجوع إلى هوية زبون الأصلية: أزرق ملكي وكحلي
ALTER TABLE "Store" ALTER COLUMN "accent" SET DEFAULT '#2457E6';
UPDATE "Store" SET "accent" = '#2457E6' WHERE upper("accent") IN ('#B85C38', '#EA580C');
UPDATE "Setting" SET "value" = '"#2457E6"'::jsonb WHERE "key" = 'primary' AND upper("value" #>> '{}') IN ('#B85C38', '#EA580C');
UPDATE "Setting" SET "value" = '"#172B59"'::jsonb WHERE "key" = 'ink' AND upper("value" #>> '{}') IN ('#292421', '#1A1A1F');
