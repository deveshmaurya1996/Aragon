"use client";

import { useMutation } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo } from "react";

import { completeUpload, deleteImage, fetchImageDetails, fetchR2Images, initiateUploads, uploadFileToBackend } from "@/lib/api/uploadApi";
import { apiClient } from "@/lib/api/axiosClient";
import { useUploadStore } from "@/stores/uploadStore";
import type { ImageStatusSocketPayload, UploadStatus, UploadItem } from "@/types/upload";
import type { ApiImageStatus } from "@/lib/api/types";

const acceptedMimeTypes = new Set(["image/heic", "image/png", "image/jpeg", "image/jpg"]);
const acceptedExtensions = new Set(["heic", "png", "jpeg", "jpg"]);

function isAcceptedFileFormat(file: File): boolean {
  const mime = file.type.toLowerCase();
  const extension = file.name.split(".").pop()?.toLowerCase();
  return acceptedMimeTypes.has(mime) || (extension ? acceptedExtensions.has(extension) : false);
}

const statusMap: Record<ApiImageStatus, UploadStatus> = {
  PENDING_UPLOAD: "queued",
  UPLOADED: "accepted",
  QUEUED: "queued",
  PROCESSING: "processing",
  ACCEPTED: "accepted",
  REJECTED: "rejected",
  FAILED: "failed",
};

function humanReason(reason: string): string {
  return reason
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}

function buildImageContentUrl(imageId: string, variant: "processed" | "original" = "processed"): string {
  const origin = apiClient.defaults.baseURL ?? "http://localhost:4000";
  return `${origin}/images/${imageId}/content?variant=${variant}&_ts=${Date.now()}`;
}

export function useImageUpload() {
  const items = useUploadStore((state) => state.items);
  const setItems = useUploadStore((state) => state.setItems);

  const processing = useMemo(
    () => items.filter((i) => i.status === "uploading" || i.status === "queued" || i.status === "processing"),
    [items],
  );
  const accepted = useMemo(() => items.filter((i) => i.status === "accepted"), [items]);
  const rejected = useMemo(
    () => items.filter((i) => i.status === "rejected" || i.status === "local_rejected"),
    [items],
  );
  const failed = useMemo(() => items.filter((i) => i.status === "failed"), [items]);
  const activeRemoteIds = useMemo(
    () =>
      items
        .filter((item) => item.status === "queued" || item.status === "processing")
        .filter((item) => item.remoteId)
        .map((item) => item.remoteId as string),
    [items],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        let cursor: string | undefined;
        const loaded: UploadItem[] = [];
        let guard = 0;

        while (!cancelled && guard < 100) {
          const page = await fetchR2Images(cursor, 25);
          page.items.forEach((item) => {
            if (!item.contentUrl) return;
            const status = item.status ? (statusMap[item.status] ?? "processing") : "accepted";
            const contentUrl = item.contentUrl.startsWith("http")
              ? item.contentUrl
              : `${apiClient.defaults.baseURL ?? "http://localhost:4000"}${item.contentUrl}`;
            loaded.push({
              id: `remote-${item.key}`,
              name: item.filename,
              status,
              reasons: item.rejectionReasons.map(humanReason),
              remoteId: item.imageId ?? undefined,
              localPreviewUrl: contentUrl,
              previewUrl: contentUrl,
            });
          });

          if (!page.nextCursor) break;
          cursor = page.nextCursor;
          guard += 1;
        }

        if (cancelled || loaded.length === 0) return;
        setItems((prev) => {
          const existingRemote = new Set(prev.map((item) => item.remoteId).filter((id): id is string => Boolean(id)));
          const deduped = loaded.filter((item) => !item.remoteId || !existingRemote.has(item.remoteId));
          return [...deduped, ...prev];
        });
      } catch {
        // Keep UI functional even if initial history fetch fails.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setItems]);

  const uploadMutation = useMutation({
    mutationKey: ["upload-files"],
    mutationFn: async () => {
      const queued = items.filter((i) => i.status === "queued" && i.file);
      if (queued.length === 0) return;

      const initiated = await initiateUploads({
        files: queued.map((item) => ({
          filename: item.name,
          contentType: item.file?.type ?? "",
          fileSizeBytes: item.file?.size ?? 0,
        })),
      });

      await Promise.allSettled(
        queued.map(async (local, i) => {
          const remote = initiated.uploads[i];
          if (!local?.file || !remote) return;

          try {
            setItems((prev) =>
              prev.map((item) =>
                item.id === local.id
                  ? {
                      ...item,
                      status: "uploading",
                      reasons: ["Uploading file..."],
                    }
                  : item,
              ),
            );
            await uploadFileToBackend(remote.id, local.file);
            await completeUpload(remote.id);
            setItems((prev) =>
              prev.map((item) =>
                item.id === local.id
                  ? {
                      ...item,
                      status: "queued",
                      remoteId: remote.id,
                      reasons: ["Queued for validation..."],
                    }
                  : item,
              ),
            );
          } catch {
            setItems((prev) =>
              prev.map((item) =>
                item.id === local.id ? { ...item, status: "failed", reasons: ["Upload failed"] } : item,
              ),
            );
          }
        }),
      );
    },
    onError: () => {
      setItems((prev) =>
        prev.map((item) => (item.status === "queued" ? { ...item, status: "failed", reasons: ["Upload failed"] } : item)),
      );
    },
  });

  useEffect(() => {
    const hasReadyItems = items.some((item) => item.status === "queued" && !item.remoteId && Boolean(item.file));
    if (hasReadyItems && !uploadMutation.isPending) {
      uploadMutation.mutate();
    }
  }, [items, uploadMutation]);

  const addFiles = useCallback((fileList: FileList | null) => {
    if (!fileList) return;
    const next: UploadItem[] = [];

    Array.from(fileList).forEach((file) => {
      const id = crypto.randomUUID();
      const validFormat = isAcceptedFileFormat(file);
      const objectUrl = URL.createObjectURL(file);
      next.push({
        id,
        file,
        localPreviewUrl: objectUrl,
        previewUrl: objectUrl,
        name: file.name,
        status: validFormat ? "queued" : "local_rejected",
        reasons: validFormat ? [] : ["Invalid format (only HEIC, PNG, JPEG are allowed)."],
      });
    });

    setItems((prev) => [...next, ...prev]);
  }, [setItems]);

  const handleSocketStatus = useCallback(async (payload: ImageStatusSocketPayload) => {
    const isTerminal = payload.status === "ACCEPTED" || payload.status === "REJECTED" || payload.status === "FAILED";
    if (isTerminal) {
      try {
        const details = await fetchImageDetails(payload.imageId);
        const variant = payload.status === "ACCEPTED" ? "processed" : "original";
        setItems((prev) =>
          prev.map((item) => {
            if (item.remoteId !== payload.imageId) return item;
            return {
              ...item,
              status: statusMap[payload.status] ?? item.status,
          
              previewUrl: buildImageContentUrl(payload.imageId, variant),
              reasons:
                details.rejectionReasons.length > 0
                  ? details.rejectionReasons.map(humanReason)
                  : payload.status === "ACCEPTED"
                    ? ["Validated successfully"]
                    : item.reasons,
            };
          }),
        );
      } catch {
        const variant = payload.status === "ACCEPTED" ? "processed" : "original";
        setItems((prev) =>
          prev.map((item) => {
            if (item.remoteId !== payload.imageId) return item;
            return {
              ...item,
              status: statusMap[payload.status] ?? item.status,
              previewUrl: buildImageContentUrl(payload.imageId, variant),
              reasons:
                payload.rejectionReasons && payload.rejectionReasons.length > 0
                  ? payload.rejectionReasons.map(humanReason)
                  : payload.status === "ACCEPTED"
                    ? ["Validated successfully"]
                    : item.reasons,
            };
          }),
        );
      }
      return;
    }

    setItems((prev) =>
      prev.map((item) => {
        if (item.remoteId !== payload.imageId) return item;
        return {
          ...item,
          status: statusMap[payload.status] ?? item.status,
          reasons:
            payload.rejectionReasons && payload.rejectionReasons.length > 0
              ? payload.rejectionReasons.map(humanReason)
              : item.reasons,
        };
      }),
    );
  }, [setItems]);

  const removeImage = useCallback(async (itemId: string) => {
    const target = items.find((item) => item.id === itemId);
    if (!target) return;

    if (target.remoteId) {
      await deleteImage(target.remoteId);
    }

    setItems((prev) => prev.filter((item) => item.id !== itemId));
  }, [items, setItems]);

  return {
    items,
    processing,
    accepted,
    rejected,
    failed,
    activeRemoteIds,
    isUploading: uploadMutation.isPending,
    addFiles,
    uploadQueued: () => uploadMutation.mutate(),
    handleSocketStatus,
    removeImage,
  };
}
