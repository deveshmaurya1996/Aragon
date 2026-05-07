import sharp from "sharp";

export async function normalizeToProcessableFormat(
  buffer: Buffer,
  contentType: string,
): Promise<{ buffer: Buffer; contentType: "image/jpeg" | "image/png" }> {
  const mime = contentType.toLowerCase();
  if (mime === "image/heic" || mime === "image/heif") {
    const converted = await sharp(buffer).jpeg({ quality: 92 }).toBuffer();
    return { buffer: converted, contentType: "image/jpeg" };
  }
  if (mime === "image/png") {
    return { buffer, contentType: "image/png" };
  }
  return { buffer, contentType: "image/jpeg" };
}
