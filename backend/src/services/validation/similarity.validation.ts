import { imageHash } from "image-hash";

import { config } from "../../config";
import { prisma } from "../../lib/prisma";

function distance(a: string, b: string): number {
  let d = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    if (a[i] !== b[i]) d += 1;
  }
  return d + Math.abs(a.length - b.length);
}

function hashFromBuffer(buffer: Buffer): Promise<string> {
  return new Promise((resolve, reject) => {
    imageHash({ data: buffer }, 16, true, (error: Error | null, data: string | null) => {
      if (error || !data) {
        reject(error ?? new Error("Could not compute image hash"));
        return;
      }
      resolve(data);
    });
  });
}

export async function validateSimilarity(buffer: Buffer): Promise<{
  ok: boolean;
  hash: string;
  nearestDistance?: number;
}> {
  const hash = await hashFromBuffer(buffer);
  const candidates = await prisma.image.findMany({
    where: {
      // Include rejected images too, so already-known duplicates are still blocked.
      // Exclude hard failures and pending placeholders.
      status: { in: ["ACCEPTED", "REJECTED", "PROCESSING", "UPLOADED"] },
      hash: { not: null },
    },
    select: { hash: true },
    take: 5000,
    orderBy: { createdAt: "desc" },
  });

  let nearestDistance = Number.POSITIVE_INFINITY;
  for (const row of candidates) {
    if (!row.hash) continue;
    nearestDistance = Math.min(nearestDistance, distance(hash, row.hash));
  }

  if (nearestDistance === Number.POSITIVE_INFINITY) {
    return { ok: true, hash };
  }

  return {
    ok: nearestDistance > config.MAX_HASH_DISTANCE,
    hash,
    nearestDistance,
  };
}
