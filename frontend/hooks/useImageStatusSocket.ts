"use client";

import { useEffect } from "react";

import type { ImageStatusSocketPayload } from "@/types/upload";
import { getSocketClient } from "@/lib/realtime/socketClient";

type UseImageStatusSocketParams = {
  imageIds: string[];
  onStatus: (payload: ImageStatusSocketPayload) => void | Promise<void>;
};

export function useImageStatusSocket({ imageIds, onStatus }: UseImageStatusSocketParams) {
  useEffect(() => {
    const socket = getSocketClient();
    const subscribeAll = () => {
      imageIds.forEach((imageId) => socket.emit("image:subscribe", imageId));
    };
    subscribeAll();

    const onStatusEvent = (payload: ImageStatusSocketPayload) => {
      void onStatus(payload);
    };
    const onConnect = () => {
      subscribeAll();
    };

    socket.on("connect", onConnect);
    socket.on("image:status", onStatusEvent);

    return () => {
      imageIds.forEach((imageId) => socket.emit("image:unsubscribe", imageId));
      socket.off("connect", onConnect);
      socket.off("image:status", onStatusEvent);
    };
  }, [imageIds, onStatus]);
}
