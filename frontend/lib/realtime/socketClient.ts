"use client";

import { io, type Socket } from "socket.io-client";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

let socketSingleton: Socket | null = null;

export function getSocketClient(): Socket {
  if (socketSingleton) return socketSingleton;
  socketSingleton = io(apiBaseUrl, {
    transports: ["websocket", "polling"],
  });
  return socketSingleton;
}
