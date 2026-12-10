/*
  Warnings:

  - The values [FOUND,APPLIED,INTERVIEW,OFFER,REJECTED] on the enum `application_status` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "application_status_new" AS ENUM ('found', 'applied', 'interview', 'offer', 'rejected');
ALTER TABLE "public"."applications" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "applications" ALTER COLUMN "status" TYPE "application_status_new" USING ("status"::text::"application_status_new");
ALTER TABLE "status_history" ALTER COLUMN "from_status" TYPE "application_status_new" USING ("from_status"::text::"application_status_new");
ALTER TABLE "status_history" ALTER COLUMN "to_status" TYPE "application_status_new" USING ("to_status"::text::"application_status_new");
ALTER TYPE "application_status" RENAME TO "application_status_old";
ALTER TYPE "application_status_new" RENAME TO "application_status";
DROP TYPE "public"."application_status_old";
ALTER TABLE "applications" ALTER COLUMN "status" SET DEFAULT 'found';
COMMIT;

-- AlterTable
ALTER TABLE "applications" ALTER COLUMN "status" SET DEFAULT 'found';
