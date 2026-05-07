export type RejectionCode =
  | "INVALID_FORMAT"
  | "INVALID_MAGIC_BYTES"
  | "FILE_TOO_SMALL"
  | "FILE_TOO_LARGE"
  | "RESOLUTION_TOO_SMALL"
  | "BLURRY_IMAGE"
  | "FACE_TOO_SMALL"
  | "MULTIPLE_FACES"
  | "NO_FACE_DETECTED"
  | "TOO_SIMILAR";

export type ValidationOutcome = {
  accepted: boolean;
  reasons: RejectionCode[];
  width?: number;
  height?: number;
  hash?: string;
  blurScore?: number;
  faceCount?: number;
  faceAreaRatio?: number;
  processedContentType?: string;
  processedBuffer?: Buffer;
};
