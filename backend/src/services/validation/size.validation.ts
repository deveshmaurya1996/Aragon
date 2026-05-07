import sharp from "sharp";

import { config } from "../../config";

export async function validateSizeAndResolution(buffer: Buffer): Promise<{
  ok: boolean;
  width?: number;
  height?: number;
  reason?: "FILE_TOO_SMALL" | "FILE_TOO_LARGE" | "RESOLUTION_TOO_SMALL";
}> {
  if (buffer.byteLength < config.MIN_FILE_BYTES) {
    return { ok: false, reason: "FILE_TOO_SMALL" };
  }
  if (buffer.byteLength > config.MAX_FILE_BYTES) {
    return { ok: false, reason: "FILE_TOO_LARGE" };
  }

  const metadata = await sharp(buffer).metadata();
  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;

  if (width < config.MIN_WIDTH || height < config.MIN_HEIGHT) {
    return { ok: false, reason: "RESOLUTION_TOO_SMALL", width, height };
  }

  return { ok: true, width, height };
}
