"use client";

import { create } from "zustand";

import type { UploadItem } from "@/types/upload";

type UploadStore = {
  items: UploadItem[];
  setItems: (updater: UploadItem[] | ((prev: UploadItem[]) => UploadItem[])) => void;
  clearItems: () => void;
};

export const useUploadStore = create<UploadStore>((set) => ({
  items: [],
  setItems: (updater) =>
    set((state) => ({
      items: typeof updater === "function" ? updater(state.items) : updater,
    })),
  clearItems: () => set({ items: [] }),
}));
