import sharp from "sharp";

import { config } from "../../config";

function variance(values: Uint8Array): number {
  let sum = 0;
  let sqSum = 0;
  for (const v of values) {
    sum += v;
    sqSum += v * v;
  }
  const n = values.length || 1;
  const mean = sum / n;
  return sqSum / n - mean * mean;
}

export async function computeBlurScore(buffer: Buffer): Promise<number> {
  const { data } = await sharp(buffer)
    .resize({ width: 256, withoutEnlargement: true })
    .grayscale()
    .convolve({
      width: 3,
      height: 3,
      kernel: [0, 1, 0, 1, -4, 1, 0, 1, 0],
    })
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Laplacian variance is a standard blur focus metric:
  // lower score => fewer edges/details => blurrier image.
  return variance(data);
}

export function isBlurry(score: number): boolean {
  return score < config.BLUR_THRESHOLD;
}
