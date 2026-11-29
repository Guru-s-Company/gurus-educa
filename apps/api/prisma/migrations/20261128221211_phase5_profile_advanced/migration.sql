/*
  Warnings:

  - Added the required column `updatedAt` to the `User` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "User" ADD COLUMN     "avatar" TEXT,
ADD COLUMN     "language" TEXT DEFAULT 'pt-BR',
ADD COLUMN     "notificationPreferences" JSONB,
ADD COLUMN     "privacySettings" JSONB,
ADD COLUMN     "timezone" TEXT DEFAULT 'America/Sao_Paulo',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;
