-- CreateEnum
CREATE TYPE "editor_type" AS ENUM ('user', 'api_token');

-- AlterTable
ALTER TABLE "applications" ADD COLUMN     "edited_by" "editor_type" NOT NULL DEFAULT 'user',
ADD COLUMN     "edited_by_token_name" TEXT;

-- AlterTable
ALTER TABLE "companies" ADD COLUMN     "edited_by" "editor_type" NOT NULL DEFAULT 'user',
ADD COLUMN     "edited_by_token_name" TEXT;

-- AlterTable
ALTER TABLE "status_history" ADD COLUMN     "edited_by" "editor_type" NOT NULL DEFAULT 'user',
ADD COLUMN     "edited_by_token_name" TEXT;
