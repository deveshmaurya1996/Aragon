import { fileTypeFromBuffer } from "file-type";

const acceptedMimes = new Set(["image/heic", "image/heif", "image/png", "image/jpeg", "image/jpg"]);

export async function validateFormat(
  buffer: Buffer,
  clientContentType: string,
): Promise<{ ok: boolean; normalizedMime?: string }> {
  const detected = await fileTypeFromBuffer(buffer);
  const detectedMime = detected?.mime;

  const normalizedClientMime = clientContentType.toLowerCase();
  const mime = detectedMime ?? normalizedClientMime;

  const accepted = acceptedMimes.has(mime) || acceptedMimes.has(normalizedClientMime);

  if (!accepted) {
    return { ok: false };
  }

  if (detectedMime && normalizedClientMime && detectedMime !== normalizedClientMime) {
    const mismatchAllowed =
      (detectedMime === "image/jpeg" && normalizedClientMime === "image/jpg") ||
      (detectedMime === "image/heif" && normalizedClientMime === "image/heic");
    if (!mismatchAllowed) {
      return { ok: false };
    }
  }

  return { ok: true, normalizedMime: mime };
}
