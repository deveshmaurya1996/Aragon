import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const configSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  APP_ORIGIN: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1),
  R2_ENDPOINT: z.string().url().default("https://example.r2.cloudflarestorage.com"),
  R2_REGION: z.string().default("auto"),
  R2_BUCKET: z.string().min(1).default("dev-bucket"),
  R2_ACCESS_KEY_ID: z.string().min(1).default("dev-access-key"),
  R2_SECRET_ACCESS_KEY: z.string().min(1).default("dev-secret-key"),
  R2_PUBLIC_BASE_URL: z.string().optional(),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  VALIDATION_WORKER_CONCURRENCY: z.coerce.number().int().positive().default(2),
  MIN_FILE_BYTES: z.coerce.number().int().positive().default(10_240),
  MAX_FILE_BYTES: z.coerce.number().int().positive().default(12 * 1024 * 1024),
  MIN_WIDTH: z.coerce.number().int().positive().default(512),
  MIN_HEIGHT: z.coerce.number().int().positive().default(512),
  BLUR_THRESHOLD: z.coerce.number().positive().default(120),
  MIN_FACE_AREA_RATIO: z.coerce.number().positive().max(1).default(0.08),
  MAX_HASH_DISTANCE: z.coerce.number().int().positive().default(6),
});

const parsed = configSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid backend environment configuration");
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const config = parsed.data;
