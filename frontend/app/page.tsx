"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { UploadDropzone } from "@/components/upload/UploadDropzone";
import { UploadStatusBadge } from "@/components/upload/UploadStatusBadge";
import { useImageStatusSocket } from "@/hooks/useImageStatusSocket";
import { useImageUpload } from "@/hooks/useImageUpload";

export default function Home() {
  const { items, processing, accepted, rejected, failed, activeRemoteIds, isUploading, addFiles, uploadQueued, handleSocketStatus, removeImage } =
    useImageUpload();
  const rejectedItems = [...rejected, ...failed];
  const duplicateItems = rejectedItems.filter((item) =>
    item.reasons.some((reason) => {
      const normalized = reason.toLowerCase();
      return normalized.includes("too similar") || normalized.includes("duplicate");
    }),
  );
  const blurryItems = rejectedItems.filter((item) =>
    item.reasons.some((reason) => reason.toLowerCase().includes("blurry")),
  );
  const farFaceItems = rejectedItems.filter((item) =>
    item.reasons.some((reason) => {
      const normalized = reason.toLowerCase();
      return normalized.includes("face too small") || normalized.includes("no face") || normalized.includes("multiple faces");
    }),
  );
  const categorizedRejectedIds = new Set([...duplicateItems, ...blurryItems, ...farFaceItems].map((item) => item.id));
  const otherRejectedItems = rejectedItems.filter((item) => !categorizedRejectedIds.has(item.id));
  const acceptedItems = accepted;
  const inProgressItems = items.filter(
    (item) => item.status === "uploading" || item.status === "queued" || item.status === "processing",
  );
  const [preview, setPreview] = useState<{ src: string; name: string } | null>(null);
  const duplicateSectionRef = useRef<HTMLElement | null>(null);
  const hasAutoScrolledToDuplicate = useRef(false);

  useImageStatusSocket({
    imageIds: activeRemoteIds,
    onStatus: handleSocketStatus,
  });

  const statusLabel: Record<string, string> = {
    uploading: "Uploading",
    queued: "Validating",
    processing: "Processing",
    accepted: "Completed",
    rejected: "Rejected",
    failed: "Failed",
    local_rejected: "Invalid format",
  };

  const statusClass: Record<string, string> = {
    uploading: "bg-indigo-100 text-indigo-700",
    queued: "bg-blue-100 text-blue-700",
    processing: "bg-blue-100 text-blue-700",
    accepted: "bg-green-100 text-green-700",
    rejected: "bg-red-100 text-red-700",
    failed: "bg-red-100 text-red-700",
    local_rejected: "bg-orange-100 text-orange-700",
  };

  const getStatusLabel = (status: string, hasRemoteId: boolean) => {
    if (status === "queued" && !hasRemoteId) return "Ready";
    return statusLabel[status] ?? status;
  };

  useEffect(() => {
    if (duplicateItems.length === 0 || hasAutoScrolledToDuplicate.current) return;
    duplicateSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    hasAutoScrolledToDuplicate.current = true;
  }, [duplicateItems.length]);

  return (
    <div className="min-h-screen bg-zinc-100 p-8 text-zinc-900">
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <header className="rounded-xl bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-semibold">Image Upload Validation Console</h1>
          <p className="mt-2 text-sm text-zinc-600">
            Supported formats: HEIC, PNG, JPEG. Track upload progress in real time.
          </p>
          <div className="mt-4 flex items-center gap-3">
            <UploadDropzone onPickFiles={addFiles} />
            <button
              onClick={uploadQueued}
              disabled={isUploading}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isUploading ? "Uploading..." : "Start upload"}
            </button>
          </div>
          <UploadStatusBadge
            processing={processing.length}
            accepted={accepted.length}
            rejected={rejected.length + failed.length}
          />
        </header>

        {items.length === 0 ? (
          <section className="rounded-xl bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-lg font-semibold">Uploads</h2>
            <p className="text-sm text-zinc-500">No images uploaded yet.</p>
          </section>
        ) : null}

        {inProgressItems.length > 0 ? (
          <section className="rounded-xl bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-lg font-semibold text-blue-700">In Progress</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {inProgressItems.map((item) => (
                <article key={item.id} className="rounded-lg border border-zinc-200 p-3">
                  <div className="relative mb-3">
                    <Image
                      src={item.previewUrl}
                      alt={item.name}
                      width={640}
                      height={360}
                      unoptimized
                      onClick={() => setPreview({ src: item.previewUrl, name: item.name })}
                      className={`h-24 w-full cursor-zoom-in rounded-md object-cover ${
                        item.status === "queued" || item.status === "processing" ? "opacity-70" : ""
                      }`}
                      onError={(event) => {
                        const target = event.currentTarget;
                        if (target.src !== item.localPreviewUrl) {
                          target.src = item.localPreviewUrl;
                        }
                      }}
                    />
                    {item.status === "queued" || item.status === "processing" ? (
                      <div className="absolute inset-0 animate-pulse rounded-md bg-zinc-200/35" />
                    ) : null}
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-1 text-sm font-medium">{item.name}</p>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusClass[item.status]}`}>
                      {getStatusLabel(item.status, Boolean(item.remoteId))}
                    </span>
                  </div>
                  {item.reasons.length > 0 && item.status !== "accepted" ? (
                    <p className="mt-2 line-clamp-2 text-xs text-zinc-600">{item.reasons[0]}</p>
                  ) : null}
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {acceptedItems.length > 0 ? (
          <section className="rounded-xl bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-lg font-semibold text-green-700">Accepted</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {acceptedItems.map((item) => (
                <article key={item.id} className="rounded-lg border border-green-200 p-3">
                  <Image
                    src={item.previewUrl}
                    alt={item.name}
                    width={640}
                    height={360}
                    unoptimized
                    onClick={() => setPreview({ src: item.previewUrl, name: item.name })}
                    className="mb-3 h-24 w-full cursor-zoom-in rounded-md object-cover"
                    onError={(event) => {
                      const target = event.currentTarget;
                      if (target.src !== item.localPreviewUrl) target.src = item.localPreviewUrl;
                    }}
                  />
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-1 text-sm font-medium">{item.name}</p>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusClass[item.status]}`}>
                      {statusLabel[item.status]}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {duplicateItems.length > 0 ? (
          <section ref={duplicateSectionRef} className="rounded-xl bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-lg font-semibold text-amber-700">Duplicate Images</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {duplicateItems.map((item) => (
                <article key={item.id} className="rounded-lg border border-amber-200 p-3">
                  <Image
                    src={item.previewUrl}
                    alt={item.name}
                    width={640}
                    height={360}
                    unoptimized
                    onClick={() => setPreview({ src: item.previewUrl, name: item.name })}
                    className="mb-3 h-24 w-full cursor-zoom-in rounded-md object-cover"
                    onError={(event) => {
                      const target = event.currentTarget;
                      if (target.src !== item.localPreviewUrl) target.src = item.localPreviewUrl;
                    }}
                  />
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-1 text-sm font-medium">{item.name}</p>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                      Duplicate
                    </span>
                  </div>
                  {item.reasons.length > 0 ? (
                    <ul className="mt-2 list-disc pl-4 text-xs text-zinc-600">
                      {item.reasons.map((reason) => (
                        <li key={`${item.id}-${reason}`}>{reason}</li>
                      ))}
                    </ul>
                  ) : null}
                  <button
                    className="mt-3 rounded-md bg-red-600 px-2 py-1 text-xs font-medium text-white hover:bg-red-500"
                    onClick={() => void removeImage(item.id)}
                  >
                    Delete
                  </button>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {blurryItems.length > 0 ? (
          <section className="rounded-xl bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-lg font-semibold text-orange-700">Blurry Images</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {blurryItems.map((item) => (
                <article key={item.id} className="rounded-lg border border-orange-200 p-3">
                  <Image
                    src={item.previewUrl}
                    alt={item.name}
                    width={640}
                    height={360}
                    unoptimized
                    onClick={() => setPreview({ src: item.previewUrl, name: item.name })}
                    className="mb-3 h-24 w-full cursor-zoom-in rounded-md object-cover"
                    onError={(event) => {
                      const target = event.currentTarget;
                      if (target.src !== item.localPreviewUrl) target.src = item.localPreviewUrl;
                    }}
                  />
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-1 text-sm font-medium">{item.name}</p>
                    <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-medium text-orange-700">
                      Blurry
                    </span>
                  </div>
                  <button
                    className="mt-3 rounded-md bg-red-600 px-2 py-1 text-xs font-medium text-white hover:bg-red-500"
                    onClick={() => void removeImage(item.id)}
                  >
                    Delete
                  </button>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {farFaceItems.length > 0 ? (
          <section className="rounded-xl bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-lg font-semibold text-purple-700">Face Issues</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {farFaceItems.map((item) => (
                <article key={item.id} className="rounded-lg border border-purple-200 p-3">
                  <Image
                    src={item.previewUrl}
                    alt={item.name}
                    width={640}
                    height={360}
                    unoptimized
                    onClick={() => setPreview({ src: item.previewUrl, name: item.name })}
                    className="mb-3 h-24 w-full cursor-zoom-in rounded-md object-cover"
                    onError={(event) => {
                      const target = event.currentTarget;
                      if (target.src !== item.localPreviewUrl) target.src = item.localPreviewUrl;
                    }}
                  />
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-1 text-sm font-medium">{item.name}</p>
                    <span className="rounded-full bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-700">
                      Face Issue
                    </span>
                  </div>
                  <button
                    className="mt-3 rounded-md bg-red-600 px-2 py-1 text-xs font-medium text-white hover:bg-red-500"
                    onClick={() => void removeImage(item.id)}
                  >
                    Delete
                  </button>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {otherRejectedItems.length > 0 ? (
          <section className="rounded-xl bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-lg font-semibold text-red-700">Rejected</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {otherRejectedItems.map((item) => (
                <article key={item.id} className="rounded-lg border border-red-200 p-3">
                  <Image
                    src={item.previewUrl}
                    alt={item.name}
                    width={640}
                    height={360}
                    unoptimized
                    onClick={() => setPreview({ src: item.previewUrl, name: item.name })}
                    className="mb-3 h-24 w-full cursor-zoom-in rounded-md object-cover"
                    onError={(event) => {
                      const target = event.currentTarget;
                      if (target.src !== item.localPreviewUrl) target.src = item.localPreviewUrl;
                    }}
                  />
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-1 text-sm font-medium">{item.name}</p>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusClass[item.status]}`}>
                      {statusLabel[item.status]}
                    </span>
                  </div>
                  {item.reasons.length > 0 ? (
                    <ul className="mt-2 list-disc pl-4 text-xs text-zinc-600">
                      {item.reasons.map((reason) => (
                        <li key={`${item.id}-${reason}`}>{reason}</li>
                      ))}
                    </ul>
                  ) : null}
                  <button
                    className="mt-3 rounded-md bg-red-600 px-2 py-1 text-xs font-medium text-white hover:bg-red-500"
                    onClick={() => void removeImage(item.id)}
                  >
                    Delete
                  </button>
                </article>
              ))}
            </div>
          </section>
        ) : null}
      </main>
      {preview ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setPreview(null)}
        >
          <div className="w-full max-w-4xl rounded-xl bg-white p-4" onClick={(event) => event.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between">
              <p className="line-clamp-1 text-sm font-medium">{preview.name}</p>
              <button
                className="rounded-md px-2 py-1 text-sm text-zinc-600 hover:bg-zinc-100"
                onClick={() => setPreview(null)}
              >
                Close
              </button>
            </div>
            <Image
              src={preview.src}
              alt={preview.name}
              width={1600}
              height={1000}
              unoptimized
              className="max-h-[75vh] w-full rounded-md object-contain"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
