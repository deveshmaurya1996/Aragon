-- CreateEnum
CREATE TYPE "ImageStatus" AS ENUM ('PENDING_UPLOAD', 'UPLOADED', 'PROCESSING', 'ACCEPTED', 'REJECTED', 'FAILED');

-- CreateEnum
CREATE TYPE "JobState" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "Image" (
    "id" TEXT NOT NULL,
    "originalFilename" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "fileSizeBytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "status" "ImageStatus" NOT NULL DEFAULT 'PENDING_UPLOAD',
    "isHeic" BOOLEAN NOT NULL DEFAULT false,
    "originalKey" TEXT,
    "processedKey" TEXT,
    "hash" TEXT,
    "blurScore" DOUBLE PRECISION,
    "faceCount" INTEGER,
    "faceAreaRatio" DOUBLE PRECISION,
    "rejectionReasons" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Image_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImageValidationJob" (
    "id" TEXT NOT NULL,
    "imageId" TEXT NOT NULL,
    "state" "JobState" NOT NULL DEFAULT 'QUEUED',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ImageValidationJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Image_status_createdAt_idx" ON "Image"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Image_hash_idx" ON "Image"("hash");

-- CreateIndex
CREATE INDEX "ImageValidationJob_state_createdAt_idx" ON "ImageValidationJob"("state", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "ImageValidationJob_imageId_state_idx" ON "ImageValidationJob"("imageId", "state");

-- AddForeignKey
ALTER TABLE "ImageValidationJob"
ADD CONSTRAINT "ImageValidationJob_imageId_fkey"
FOREIGN KEY ("imageId") REFERENCES "Image"("id") ON DELETE CASCADE ON UPDATE CASCADE;
