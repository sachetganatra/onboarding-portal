-- AlterTable
ALTER TABLE "AdminUser" ADD COLUMN "role" TEXT NOT NULL DEFAULT 'admin';
ALTER TABLE "AdminUser" ADD COLUMN "superAdmin" BOOLEAN NOT NULL DEFAULT false;

-- Existing first account becomes a super admin.
UPDATE "AdminUser"
SET "role" = 'admin',
    "superAdmin" = true
WHERE "id" IN (
  SELECT "id" FROM "AdminUser" ORDER BY "createdAt" ASC LIMIT 1
);

-- Prefer Sachet's Interact Labs email and keep him as super admin.
UPDATE "AdminUser"
SET "email" = 'sachet@interactlabs.ai',
    "role" = 'admin',
    "superAdmin" = true
WHERE (
  lower("name") LIKE 'sachet%'
  OR "email" ILIKE 'sachet@%'
  OR "email" ILIKE '%sachet%interact%'
)
AND NOT EXISTS (
  SELECT 1 FROM "AdminUser" other
  WHERE other."email" = 'sachet@interactlabs.ai'
    AND other."id" <> "AdminUser"."id"
);

UPDATE "AdminUser"
SET "role" = 'admin',
    "superAdmin" = true
WHERE "email" = 'sachet@interactlabs.ai';
