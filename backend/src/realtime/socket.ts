import { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { prisma } from "../lib/prisma";

import { config } from "../config";
import { bindSocketStatusEvents } from "./events";

export async function setupSocketServer(server: HttpServer): Promise<Server> {
  const io = new Server(server, {
    cors: {
      origin: config.APP_ORIGIN,
      methods: ["GET", "POST"],
    },
  });

  io.on("connection", (socket) => {
    socket.on("image:subscribe", async (imageId: string) => {
      socket.join(`image:${imageId}`);
      try {
        const image = await prisma.image.findUnique({
          where: { id: imageId },
          select: { status: true, rejectionReasons: true },
        });
        if (!image) return;

        socket.emit("image:status", {
          imageId,
          status: image.status,
          rejectionReasons: Array.isArray(image.rejectionReasons) ? (image.rejectionReasons as string[]) : [],
        });
      } catch {
        // Ignore snapshot send failures; live events still flow through Redis.
      }
    });
    socket.on("image:unsubscribe", (imageId: string) => {
      socket.leave(`image:${imageId}`);
    });
  });

  await bindSocketStatusEvents(io);
  return io;
}
