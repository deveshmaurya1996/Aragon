import { Router } from "express";
import multer from "multer";
import { z } from "zod";

import { config } from "../config";
import { prisma } from "../lib/prisma";
import { storageService } from "../lib/storage/storage.service";
import { enqueueValidation } from "../queue/queue";
import { publishImageStatusEvent } from "../realtime/events";
import { validateFormat } from "../services/validation/format.validation";

export const uploadRoutes = Router();
const allowedMimeTypes = new Set(["image/heic", "image/heif", "image/png", "image/jpeg", "image/jpg"]);
const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.MAX_FILE_BYTES,
  },
});

const initiateSchema = z.object({
  files: z
    .array(
      z.object({
        filename: z.string().min(1),
        contentType: z.string().min(1),
        fileSizeBytes: z.number().int().positive(),
      }),
    )
    .min(1)
    .max(25),
});

async function queueValidationIfNeeded(imageId: string): Promise<boolean> {
  const activeJob = await prisma.imageValidationJob.findFirst({
    where: {
      imageId,
      state: { in: ["QUEUED", "PROCESSING"] },
    },
    select: { id: true },
  });

  if (activeJob) {
    return false;
  }

  await prisma.imageValidationJob.create({
    data: {
      imageId,
      state: "QUEUED",
    },
  });
  await enqueueValidation(imageId);
  await publishImageStatusEvent({
    imageId,
    status: "QUEUED",
  });
  return true;
}

uploadRoutes.post("/initiate", async (req, res) => {
  const parsed = initiateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request body", details: parsed.error.flatten() });
  }

  const created = await Promise.all(
    parsed.data.files.map(async (file) => {
      const image = await prisma.image.create({
        data: {
          originalFilename: file.filename,
          contentType: file.contentType,
          fileSizeBytes: file.fileSizeBytes,
          isHeic: ["image/heic", "image/heif"].includes(file.contentType.toLowerCase()),
          status: "PENDING_UPLOAD",
        },
      });
      const key = `images/original/${image.id}`;
      const uploadUrl = await storageService.getSignedUploadUrl(key, file.contentType);
      await prisma.image.update({
        where: { id: image.id },
        data: { originalKey: key },
      });
      return {
        id: image.id,
        uploadUrl,
        key,
      };
    }),
  );

  return res.json({ uploads: created });
});

uploadRoutes.post("/:id/upload", uploadMiddleware.single("file"), async (req, res) => {
  const id = z.string().cuid().safeParse(req.params.id);
  if (!id.success) {
    return res.status(400).json({ error: "Invalid image id" });
  }

  const file = req.file;
  if (!file) {
    return res.status(400).json({ error: "File is required" });
  }
  if (!allowedMimeTypes.has(file.mimetype.toLowerCase())) {
    return res.status(415).json({ error: "Unsupported file format. Only HEIC, PNG, and JPEG are allowed." });
  }

  const image = await prisma.image.findUnique({ where: { id: id.data } });
  if (!image || !image.originalKey) {
    return res.status(404).json({ error: "Image not found or upload key missing" });
  }
  const formatResult = await validateFormat(file.buffer, file.mimetype);
  if (!formatResult.ok || !formatResult.normalizedMime) {
    await prisma.image.update({
      where: { id: image.id },
      data: {
        status: "REJECTED",
        rejectionReasons: ["INVALID_FORMAT"],
      },
    });
    await publishImageStatusEvent({
      imageId: image.id,
      status: "REJECTED",
      rejectionReasons: ["INVALID_FORMAT"],
    });
    return res.status(415).json({ error: "Invalid or unsupported image format" });
  }

  await storageService.putBuffer({
    Key: image.originalKey,
    Body: file.buffer,
    ContentType: formatResult.normalizedMime,
  });

  await prisma.image.update({
    where: { id: image.id },
    data: {
      status: "UPLOADED",
      contentType: formatResult.normalizedMime,
      fileSizeBytes: file.size,
    },
  });

  await queueValidationIfNeeded(image.id);

  return res.json({ ok: true, imageId: image.id });
});

uploadRoutes.post("/:id/complete", async (req, res) => {
  const id = z.string().cuid().safeParse(req.params.id);
  if (!id.success) {
    return res.status(400).json({ error: "Invalid image id" });
  }

  const image = await prisma.image.findUnique({ where: { id: id.data } });
  if (!image) {
    return res.status(404).json({ error: "Image not found" });
  }
  if (!image.originalKey) {
    return res.status(409).json({ error: "Upload key missing for image" });
  }

  await prisma.image.update({
    where: { id: image.id },
    data: { status: "UPLOADED" },
  });

  await queueValidationIfNeeded(image.id);

  return res.json({ ok: true, imageId: image.id, status: "QUEUED" });
});

uploadRoutes.post("/requeue-pending", async (_req, res) => {
  const pending = await prisma.image.findMany({
    where: {
      status: "PENDING_UPLOAD",
      originalKey: { not: null },
    },
    select: { id: true },
    take: 1000,
    orderBy: { createdAt: "asc" },
  });

  let requeued = 0;
  for (const image of pending) {
    await prisma.image.update({
      where: { id: image.id },
      data: { status: "UPLOADED" },
    });
    const queued = await queueValidationIfNeeded(image.id);
    if (queued) requeued += 1;
  }

  return res.json({
    ok: true,
    scanned: pending.length,
    requeued,
  });
});
