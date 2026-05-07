import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  type PutObjectCommandInput,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { config } from "../../config";
import { r2Client } from "./r2Client";

const signedUploadTtlSeconds = 900;

export const storageService = {
  async getSignedUploadUrl(key: string, contentType: string): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: config.R2_BUCKET,
      Key: key,
      ContentType: contentType,
    });
    return getSignedUrl(r2Client, command, { expiresIn: signedUploadTtlSeconds });
  },

  async putBuffer(input: Omit<PutObjectCommandInput, "Bucket">): Promise<void> {
    await r2Client.send(
      new PutObjectCommand({
        Bucket: config.R2_BUCKET,
        ...input,
      }),
    );
  },

  async getObjectBuffer(key: string): Promise<Buffer> {
    const result = await r2Client.send(
      new GetObjectCommand({
        Bucket: config.R2_BUCKET,
        Key: key,
      }),
    );
    const chunks: Uint8Array[] = [];
    for await (const chunk of result.Body as AsyncIterable<Uint8Array>) {
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  },

  async getObjectWithMetadata(key: string): Promise<{ buffer: Buffer; contentType: string }> {
    const result = await r2Client.send(
      new GetObjectCommand({
        Bucket: config.R2_BUCKET,
        Key: key,
      }),
    );
    const chunks: Uint8Array[] = [];
    for await (const chunk of result.Body as AsyncIterable<Uint8Array>) {
      chunks.push(chunk);
    }
    return {
      buffer: Buffer.concat(chunks),
      contentType: result.ContentType ?? "application/octet-stream",
    };
  },

  async listObjects(options?: {
    prefix?: string;
    maxKeys?: number;
    continuationToken?: string;
  }): Promise<{ keys: string[]; nextContinuationToken: string | null }> {
    const result = await r2Client.send(
      new ListObjectsV2Command({
        Bucket: config.R2_BUCKET,
        Prefix: options?.prefix,
        MaxKeys: options?.maxKeys,
        ContinuationToken: options?.continuationToken,
      }),
    );
    return {
      keys: (result.Contents ?? []).map((item) => item.Key).filter((key): key is string => Boolean(key)),
      nextContinuationToken: result.NextContinuationToken ?? null,
    };
  },

  async deleteObject(key: string): Promise<void> {
    await r2Client.send(
      new DeleteObjectCommand({
        Bucket: config.R2_BUCKET,
        Key: key,
      }),
    );
  },

  toPublicUrl(key: string): string | null {
    if (!config.R2_PUBLIC_BASE_URL) return null;
    const prefix = config.R2_PUBLIC_BASE_URL.replace(/\/$/, "");
    return `${prefix}/${key}`;
  },
};
