-- هوية زبون الجديدة: طوبي وكريمي
ALTER TABLE "Store" ALTER COLUMN "accent" SET DEFAULT '#B85C38';
UPDATE "Store" SET "accent" = '#B85C38' WHERE "accent" IN ('#EA580C', '#ea580c');
UPDATE "Setting" SET "value" = '"#B85C38"'::jsonb WHERE "key" = 'primary' AND "value" #>> '{}' IN ('#EA580C', '#ea580c', '#2457E6', '#2457e6');
UPDATE "Setting" SET "value" = '"#292421"'::jsonb WHERE "key" = 'ink' AND "value" #>> '{}' IN ('#1A1A1F', '#1a1a1f', '#172B59', '#172b59');
