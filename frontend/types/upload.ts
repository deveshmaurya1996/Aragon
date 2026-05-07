import type { ApiImageStatus } from "@/lib/api/types";

export type UploadStatus = "local_rejected" | "uploading" | "queued" | "processing" | "accepted" | "rejected" | "failed";

export type UploadItem = {
  id: string;
  file?: File;
  localPreviewUrl: string;
  previewUrl: string;
  name: string;
  status: UploadStatus;
  reasons: string[];
  remoteId?: string;
};

export type ImageStatusSocketPayload = {
  imageId: string;
  status: ApiImageStatus;
  rejectionReasons?: string[];
};
