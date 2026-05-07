import { config } from "../../config";
import { prisma } from "../../lib/prisma";
import { storageService } from "../../lib/storage/storage.service";
import type { ValidationOutcome } from "../../types/upload";
import { normalizeToProcessableFormat } from "../processing/heicConversion.service";
import { computeBlurScore, isBlurry } from "./blur.validation";
import { validateFaceRules } from "./face.validation";
import { validateFormat } from "./format.validation";
import { validateSimilarity } from "./similarity.validation";
import { validateSizeAndResolution } from "./size.validation";

export async function processImageValidation(imageId: string): Promise<ValidationOutcome> {
  const image = await prisma.image.findUnique({ where: { id: imageId } });
  if (!image || !image.originalKey) {
    return { accepted: false, reasons: ["INVALID_MAGIC_BYTES"] };
  }

  const originalBuffer = await storageService.getObjectBuffer(image.originalKey);
  const reasons: ValidationOutcome["reasons"] = [];

  const formatResult = await validateFormat(originalBuffer, image.contentType);
  if (!formatResult.ok || !formatResult.normalizedMime) {
    reasons.push("INVALID_FORMAT");
    return { accepted: false, reasons };
  }

  const normalized = await normalizeToProcessableFormat(originalBuffer, formatResult.normalizedMime);

  const sizeResult = await validateSizeAndResolution(normalized.buffer);
  if (!sizeResult.ok && sizeResult.reason) {
    reasons.push(sizeResult.reason);
  }

  const blurScore = await computeBlurScore(normalized.buffer);
  if (isBlurry(blurScore)) {
    reasons.push("BLURRY_IMAGE");
  }

  const face = await validateFaceRules(normalized.buffer);
  if (!face.ok && face.reason) {
    reasons.push(face.reason);
  }

  const similarity = await validateSimilarity(normalized.buffer);
  if (!similarity.ok) {
    reasons.push("TOO_SIMILAR");
  }

  const accepted = reasons.length === 0;
  const outputKey = `images/processed/${image.id}.${normalized.contentType === "image/png" ? "png" : "jpg"}`;

  if (accepted) {
    await storageService.putBuffer({
      Key: outputKey,
      Body: normalized.buffer,
      ContentType: normalized.contentType,
    });
  }

  const updateData: Record<string, unknown> = {
    status: accepted ? "ACCEPTED" : "REJECTED",
    hash: similarity.hash,
    blurScore,
    faceCount: face.faceCount,
    faceAreaRatio: face.faceAreaRatio,
    rejectionReasons: accepted ? [] : reasons,
    processedKey: accepted ? outputKey : null,
    contentType: normalized.contentType,
    fileSizeBytes: normalized.buffer.byteLength,
    updatedAt: new Date(),
  };

  if (typeof sizeResult.width === "number") updateData.width = sizeResult.width;
  if (typeof sizeResult.height === "number") updateData.height = sizeResult.height;

  await prisma.image.update({
    where: { id: imageId },
    data: updateData,
  });

  const outcome: ValidationOutcome = {
    accepted,
    reasons,
    hash: similarity.hash,
    blurScore,
    faceCount: face.faceCount,
    faceAreaRatio: face.faceAreaRatio,
  };
  if (typeof sizeResult.width === "number") outcome.width = sizeResult.width;
  if (typeof sizeResult.height === "number") outcome.height = sizeResult.height;
  outcome.processedContentType = normalized.contentType;
  if (accepted) outcome.processedBuffer = normalized.buffer;

  return outcome;
}

export async function markImageProcessing(imageId: string): Promise<void> {
  await prisma.image.update({
    where: { id: imageId },
    data: {
      status: "PROCESSING",
      updatedAt: new Date(),
    },
  });
}

export function getWorkerConcurrency(): number {
  return config.VALIDATION_WORKER_CONCURRENCY;
}
