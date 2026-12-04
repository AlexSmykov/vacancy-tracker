/*
  Warnings:

  - The `status` column on the `applications` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `from_status` column on the `status_history` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Changed the type of `to_status` on the `status_history` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "application_status" AS ENUM ('FOUND', 'APPLIED', 'INTERVIEW', 'OFFER', 'REJECTED');

-- AlterTable
ALTER TABLE "applications" DROP COLUMN "status",
ADD COLUMN     "status" "application_status" NOT NULL DEFAULT 'FOUND';

-- AlterTable
ALTER TABLE "status_history" DROP COLUMN "from_status",
ADD COLUMN     "from_status" "application_status",
DROP COLUMN "to_status",
ADD COLUMN     "to_status" "application_status" NOT NULL;

-- DropEnum
DROP TYPE "ApplicationStatus";
