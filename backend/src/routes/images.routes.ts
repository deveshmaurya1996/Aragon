import { Router } from "express";
import { z } from "zod";

import { prisma } from "../lib/prisma";
import { storageService } from "../lib/storage/storage.service";

export const imageRoutes = Router();

const listSchema = z.object({
  cursor: z.string().cuid().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

const r2ListSchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

function extractImageIdFromOriginalKey(key: string): string | null {
  const prefix = "images/original/";
  if (!key.startsWith(prefix)) return null;
  const id = key.slice(prefix.length);
  return id.length > 0 ? id : null;
}

imageRoutes.get("/", async (req, res) => {
  const parsed = listSchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid query parameters" });
  }

  const take = parsed.data.limit ?? 20;
  const rows = await prisma.image.findMany({
    take,
    ...(parsed.data.cursor
      ? {
          skip: 1,
          cursor: { id: parsed.data.cursor },
        }
      : {}),
    orderBy: { createdAt: "desc" },
  });

  const items = rows.map((row) => ({
    id: row.id,
    filename: row.originalFilename,
    status: row.status,
    contentType: row.contentType,
    fileSizeBytes: row.fileSizeBytes,
    width: row.width,
    height: row.height,
    rejectionReasons: row.rejectionReasons ?? [],
    createdAt: row.createdAt,
    originalUrl: row.originalKey ? storageService.toPublicUrl(row.originalKey) : null,
    processedUrl: row.processedKey ? storageService.toPublicUrl(row.processedKey) : null,
  }));

  return res.json({
    items,
    nextCursor: rows.length === take ? rows[rows.length - 1]?.id : null,
  });
});

imageRoutes.get("/r2", async (req, res) => {
  const parsed = r2ListSchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid query parameters" });
  }

  const take = parsed.data.limit ?? 20;
  const listResult = await storageService.listObjects({
    prefix: "images/original/",
    maxKeys: take,
    ...(parsed.data.cursor ? { continuationToken: parsed.data.cursor } : {}),
  });

  const imageIds = listResult.keys
    .map(extractImageIdFromOriginalKey)
    .filter((id): id is string => Boolean(id));

  const dbRows = imageIds.length
    ? await prisma.image.findMany({
        where: { id: { in: imageIds } },
        select: { id: true, originalFilename: true, status: true, rejectionReasons: true },
      })
    : [];
  const dbRowById = new Map(dbRows.map((row) => [row.id, row]));

  return res.json({
    items: listResult.keys.map((key) => {
      const imageId = extractImageIdFromOriginalKey(key);
      const dbRow = imageId ? dbRowById.get(imageId) : undefined;
      return {
        key,
        imageId,
        filename: dbRow?.originalFilename ?? key.split("/").pop() ?? key,
        status: dbRow?.status ?? null,
        rejectionReasons: (dbRow?.rejectionReasons as string[] | null) ?? [],
        contentUrl: imageId
          ? `/images/${imageId}/content?variant=original`
          : null,
      };
    }),
    nextCursor: listResult.nextContinuationToken,
  });
});

imageRoutes.get("/:id", async (req, res) => {
  const id = z.string().cuid().safeParse(req.params.id);
  if (!id.success) return res.status(400).json({ error: "Invalid image id" });

  const row = await prisma.image.findUnique({
    where: { id: id.data },
    include: { jobs: { orderBy: { createdAt: "desc" }, take: 5 } },
  });
  if (!row) return res.status(404).json({ error: "Image not found" });

  return res.json({
    id: row.id,
    filename: row.originalFilename,
    status: row.status,
    contentType: row.contentType,
    fileSizeBytes: row.fileSizeBytes,
    width: row.width,
    height: row.height,
    hash: row.hash,
    blurScore: row.blurScore,
    faceCount: row.faceCount,
    faceAreaRatio: row.faceAreaRatio,
    rejectionReasons: row.rejectionReasons ?? [],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    originalUrl: row.originalKey ? storageService.toPublicUrl(row.originalKey) : null,
    processedUrl: row.processedKey ? storageService.toPublicUrl(row.processedKey) : null,
    jobs: row.jobs,
  });
});

imageRoutes.get("/:id/content", async (req, res) => {
  const id = z.string().cuid().safeParse(req.params.id);
  if (!id.success) return res.status(400).json({ error: "Invalid image id" });

  const variant = req.query.variant === "original" ? "original" : "processed";
  const row = await prisma.image.findUnique({
    where: { id: id.data },
    select: { originalKey: true, processedKey: true },
  });
  if (!row) return res.status(404).json({ error: "Image not found" });

  const key = variant === "processed" ? row.processedKey ?? row.originalKey : row.originalKey;
  if (!key) return res.status(404).json({ error: "Image content not found" });

  const { buffer, contentType } = await storageService.getObjectWithMetadata(key);
  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", "no-store");
  return res.send(buffer);
});

imageRoutes.delete("/:id", async (req, res) => {
  const id = z.string().cuid().safeParse(req.params.id);
  if (!id.success) return res.status(400).json({ error: "Invalid image id" });

  const row = await prisma.image.findUnique({ where: { id: id.data } });
  if (!row) return res.status(404).json({ error: "Image not found" });

  if (row.originalKey) {
    await storageService.deleteObject(row.originalKey).catch(() => undefined);
  }
  if (row.processedKey) {
    await storageService.deleteObject(row.processedKey).catch(() => undefined);
  }

  await prisma.image.delete({ where: { id: row.id } });
  return res.json({ ok: true });
});
