import { apiClient } from "./axiosClient";
import type { ImageDetailsResponse, InitiateUploadRequest, InitiateUploadResponse, R2ImageListResponse } from "./types";

export async function initiateUploads(payload: InitiateUploadRequest): Promise<InitiateUploadResponse> {
  const { data } = await apiClient.post<InitiateUploadResponse>("/uploads/initiate", payload);
  return data;
}

export async function uploadFileToBackend(imageId: string, file: File): Promise<void> {
  const formData = new FormData();
  formData.append("file", file);
  await apiClient.post(`/uploads/${imageId}/upload`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
}

export async function completeUpload(imageId: string): Promise<void> {
  await apiClient.post(`/uploads/${imageId}/complete`);
}

export async function fetchImageDetails(imageId: string): Promise<ImageDetailsResponse> {
  const { data } = await apiClient.get<ImageDetailsResponse>(`/images/${imageId}`);
  return data;
}

export async function fetchR2Images(cursor?: string, limit = 20): Promise<R2ImageListResponse> {
  const { data } = await apiClient.get<R2ImageListResponse>("/images/r2", {
    params: { cursor, limit },
  });
  return data;
}

export async function deleteImage(imageId: string): Promise<void> {
  await apiClient.delete(`/images/${imageId}`);
}
