import { Queue } from "bullmq";
import Redis from "ioredis";

import { config } from "../config";

export const queueName = "image-validation";

if (!config.REDIS_URL) {
  throw new Error("REDIS_URL is required. Start Redis (docker compose up) and provide REDIS_URL.");
}

const redisConnection = new Redis(config.REDIS_URL, {
  maxRetriesPerRequest: null,
});

export const imageValidationQueue = new Queue(queueName, {
  connection: redisConnection,
});

export async function enqueueValidation(imageId: string): Promise<void> {
  await imageValidationQueue.add(
    "validate-image",
    { imageId },
    { removeOnComplete: 50, removeOnFail: 100 },
  );
}
