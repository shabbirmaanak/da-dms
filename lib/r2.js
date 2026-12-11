import 'server-only';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

// Files go to the app's own R2 bucket, never to disk or the database (FLEET-APP Part C).
// Private files are served only through short-lived signed links, after a rights check.

let client;
function r2() {
  if (!process.env.R2_ACCOUNT_ID || !process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY || !process.env.R2_BUCKET) return null;
  client ||= new S3Client({
    region: 'auto',
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY },
  });
  return client;
}

export const MAX_UPLOAD = 15 * 1024 * 1024;
export const UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'];

export async function signedUpload(key, contentType) {
  const c = r2();
  if (!c) return null;
  return getSignedUrl(c, new PutObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key, ContentType: contentType }), { expiresIn: 300 });
}

export async function signedDownload(key) {
  const c = r2();
  if (!c) return null;
  return getSignedUrl(c, new GetObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key }), { expiresIn: 120 });
}
