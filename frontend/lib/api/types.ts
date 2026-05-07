export type ApiImageStatus = "PENDING_UPLOAD" | "UPLOADED" | "QUEUED" | "PROCESSING" | "ACCEPTED" | "REJECTED" | "FAILED";

export type InitiateUploadRequest = {
  files: Array<{
    filename: string;
    contentType: string;
    fileSizeBytes: number;
  }>;
};

export type InitiateUploadResponse = {
  uploads: Array<{
    id: string;
    uploadUrl: string;
    key: string;
  }>;
};

export type ImageDetailsResponse = {
  id: string;
  status: ApiImageStatus;
  rejectionReasons: string[];
  processedUrl: string | null;
  originalUrl: string | null;
};

export type R2ImageListResponse = {
  items: Array<{
    key: string;
    imageId: string | null;
    filename: string;
    status: ApiImageStatus | null;
    rejectionReasons: string[];
    contentUrl: string | null;
  }>;
  nextCursor: string | null;
};
