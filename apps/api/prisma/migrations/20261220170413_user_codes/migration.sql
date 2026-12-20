/*
  Warnings:

  - You are about to drop the `user_tokens` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "UserCodeType" AS ENUM ('emailVerification', 'passwordReset');

-- DropForeignKey
ALTER TABLE "user_tokens" DROP CONSTRAINT "user_tokens_user_id_fkey";

-- DropTable
DROP TABLE "user_tokens";

-- DropEnum
DROP TYPE "UserTokenType";

-- CreateTable
CREATE TABLE "user_codes" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" "UserCodeType" NOT NULL,
    "code_hash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_codes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_codes_code_hash_key" ON "user_codes"("code_hash");

-- CreateIndex
CREATE UNIQUE INDEX "user_codes_user_id_type_key" ON "user_codes"("user_id", "type");

-- AddForeignKey
ALTER TABLE "user_codes" ADD CONSTRAINT "user_codes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
