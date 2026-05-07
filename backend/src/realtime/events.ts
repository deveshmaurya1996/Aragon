import Redis from "ioredis";
import { Server } from "socket.io";

import { config } from "../config";

type ImageStatusEvent = {
  imageId: string;
  status: "QUEUED" | "PROCESSING" | "ACCEPTED" | "REJECTED" | "FAILED";
  rejectionReasons?: string[];
};

const channel = "image-status-events";
const publisher = new Redis(config.REDIS_URL, { maxRetriesPerRequest: null });
const subscriber = new Redis(config.REDIS_URL, { maxRetriesPerRequest: null });

export async function publishImageStatusEvent(event: ImageStatusEvent): Promise<void> {
  await publisher.publish(channel, JSON.stringify(event));
}

export async function bindSocketStatusEvents(io: Server): Promise<void> {
  await subscriber.subscribe(channel);
  subscriber.on("message", (incomingChannel, payload) => {
    if (incomingChannel !== channel) return;
    try {
      const event = JSON.parse(payload) as ImageStatusEvent;
      io.to(`image:${event.imageId}`).emit("image:status", event);
    } catch {
      // Ignore malformed messages to keep listener resilient.
    }
  });
}
