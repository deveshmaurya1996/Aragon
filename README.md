# Aragon Image Upload Challenge

Production-style image upload pipeline with real-time status updates, frontend + backend validation, async processing, and cloud object storage.

- `frontend/`: Next.js 16 app with image picker, previews, accepted/rejected sections, and live status updates.
- `backend/`: Express + Prisma API with secure uploads, queue-backed validation worker, and image metadata persistence.

## Core Features

- Upload image files and classify into **Accepted** or **Rejected** after validation.
- Frontend pre-validation for **HEIC, PNG, JPEG** formats before upload.
- Realtime upload state feedback (queued, uploading, processing, accepted, rejected, failed).
- Image previews in all states, plus rejection reason display.
- Async backend processing through BullMQ worker + Redis.
- HEIC/HEIF conversion to JPEG for downstream processing and accepted-image output.

## Tech Stack

- Frontend: Next.js (App Router), React hooks, Zustand, TanStack Query, Axios, TypeScript.
- Backend: Node.js, Express, Prisma ORM, PostgreSQL.
- Storage: Cloudflare R2 (S3-compatible; can be swapped with S3-compatible providers).
- Queue/Async: BullMQ + Redis.
- Image/Validation: `sharp`, `file-type`, `image-hash`, `@vladmandic/human`.

## Validation Rules

The backend pipeline rejects when:

1. format is invalid (MIME allowlist + magic-byte verification),
2. file size violates min/max constraints,
3. resolution is below threshold,
4. image is too blurry,
5. no face / multiple faces / face area too small,
6. image is too similar to previously accepted images.

HEIC/HEIF uploads are normalized to JPEG for processing.

## Frontend Behavior

- Accepts `.heic`, `.png`, `.jpg`, `.jpeg` via file input.
- Validates selected files by MIME type and file extension before queuing.
- Unsupported formats are marked `local_rejected` immediately with user-facing reason.
- Uses hook/store state to render status buckets and per-image feedback.

## REST API Overview

### Uploads

- `POST /uploads/initiate`  
  Create image metadata records and return upload descriptors.
- `POST /uploads/:id/upload`  
  Multipart upload endpoint; validates MIME + magic bytes and writes to object storage.
- `POST /uploads/:id/complete`  
  Mark upload complete and enqueue validation job.
- `POST /uploads/requeue-pending`  
  Requeue pending uploaded records (operational endpoint).

### Images

- `GET /images`  
  Paginated metadata list from PostgreSQL.
- `GET /images/r2`  
  Paginated object listing from storage, joined with DB status metadata.
- `GET /images/:id`  
  Image details + validation metadata and job history.
- `GET /images/:id/content?variant=processed|original`  
  Stream image bytes for previews.
- `DELETE /images/:id`  
  Delete metadata and stored objects.

### Health

- `GET /health`

## Data Model (PostgreSQL + Prisma)

- `Image`: filename, status, dimensions, content type, size, storage keys, hash, blur/face metrics, rejection reasons.
- `ImageValidationJob`: queue/worker tracking (queued, processing, completed, failed), attempts, timestamps, error.

Indexed for status/time and hash lookups to support scalable retrieval and duplicate checks.

## Local Setup (No Docker)

### 1) Backend API + Worker

```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

`npm run dev` starts both API and worker via `concurrently`.

### 2) Frontend

```bash
cd frontend
cp .env.local.example .env.local
npm install
npm run dev
```

Set `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000` in `frontend/.env.local`.

## Docker Setup

```bash
cd backend
cp .env.example .env
# fill database/storage/redis values
docker compose up --build
```

This starts PostgreSQL, Redis, backend API, and worker.

Run frontend separately:

```bash
cd frontend
npm run dev
```

## Storage Setup (Cloudflare R2 or equivalent)

Configure backend environment values:

- `R2_ENDPOINT`
- `R2_REGION` (usually `auto`)
- `R2_BUCKET`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_PUBLIC_BASE_URL` (optional; for direct public URLs)

Any S3-compatible storage can be used by updating endpoint/credentials.

## Security Notes

- Uploads are memory-buffered and size-limited by Multer config.
- MIME allowlist enforced before persistence.
- File signature/magic-byte validation enforced server-side.
- Invalid files are rejected and status events are emitted for UI feedback.
- Metadata and file content are separated (Postgres + object storage).

## Useful Commands

Backend:

```bash
npm run dev
npm run lint
npm run test
npm run build
```

Frontend:

```bash
npm run dev
npm run lint
npm run build
```
