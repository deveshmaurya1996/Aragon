import { S3Client } from "@aws-sdk/client-s3";
import { config } from "../../config";

export const r2Client = new S3Client({
  endpoint: config.R2_ENDPOINT,
  region: config.R2_REGION,
  credentials: {
    accessKeyId: config.R2_ACCESS_KEY_ID,
    secretAccessKey: config.R2_SECRET_ACCESS_KEY,
  },
});
