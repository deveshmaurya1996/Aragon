import { Worker } from "bullmq";
import Redis from "ioredis";

import { config } from "../config";
import { prisma } from "../lib/prisma";
import { publishImageStatusEvent } from "../realtime/events";
import { processImageValidation, markImageProcessing, getWorkerConcurrency } from "../services/validation/validation.pipeline";

const queueName = "image-validation";

export function createValidationWorker(): Worker {
  if (!config.REDIS_URL) {
    throw new Error("REDIS_URL is required for queue-backed worker");
  }

  const connection = new Redis(config.REDIS_URL, {
    maxRetriesPerRequest: null,
  });

  return new Worker(
    queueName,
    async (job) => {
      const imageId = String(job.data.imageId);
      const dbJob = await prisma.imageValidationJob.create({
        data: {
          imageId,
          state: "PROCESSING",
          startedAt: new Date(),
        },
      });

      try {
        await markImageProcessing(imageId);
        await publishImageStatusEvent({
          imageId,
          status: "PROCESSING",
        });
        await processImageValidation(imageId);
        const image = await prisma.image.findUnique({
          where: { id: imageId },
          select: { status: true, rejectionReasons: true },
        });
        await prisma.imageValidationJob.update({
          where: { id: dbJob.id },
          data: { state: "COMPLETED", finishedAt: new Date() },
        });
        if (image) {
          await publishImageStatusEvent({
            imageId,
            status: image.status as "ACCEPTED" | "REJECTED",
            rejectionReasons: Array.isArray(image.rejectionReasons)
              ? (image.rejectionReasons as string[])
              : [],
          });
        }
      } catch (error) {
        await prisma.imageValidationJob.update({
          where: { id: dbJob.id },
          data: {
            state: "FAILED",
            finishedAt: new Date(),
            error: error instanceof Error ? error.message : "Unknown worker error",
          },
        });
        await prisma.image.update({
          where: { id: imageId },
          data: {
            status: "FAILED",
            rejectionReasons: ["INVALID_MAGIC_BYTES"],
          },
        });
        await publishImageStatusEvent({
          imageId,
          status: "FAILED",
          rejectionReasons: ["INVALID_MAGIC_BYTES"],
        });
      }
    },
    { connection, concurrency: getWorkerConcurrency() },
  );
}
