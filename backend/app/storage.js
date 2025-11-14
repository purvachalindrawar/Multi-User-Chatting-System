import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { S3_ENDPOINT, S3_REGION, S3_ACCESS_KEY, S3_SECRET_KEY, S3_BUCKET, S3_PRESIGN_EXPIRE, S3_PUBLIC_BASE_URL } from './config.js';
import { randomUUID } from 'crypto';

const s3 = new S3Client({
  region: S3_REGION || 'auto',
  endpoint: S3_ENDPOINT || undefined,
  credentials: (S3_ACCESS_KEY && S3_SECRET_KEY) ? { accessKeyId: S3_ACCESS_KEY, secretAccessKey: S3_SECRET_KEY } : undefined,
  forcePathStyle: Boolean(S3_ENDPOINT),
});

export function make_key(room_id, filename) {
  const safe = filename.replace(/\\/g, '_').replace(/\//g, '_');
  return `rooms/${room_id}/${randomUUID()}_${safe}`;
}

export async function presign_put(key, content_type) {
  const cmd = new PutObjectCommand({ Bucket: S3_BUCKET, Key: key, ContentType: content_type });
  return getSignedUrl(s3, cmd, { expiresIn: S3_PRESIGN_EXPIRE });
}

export async function presign_get(key) {
  const cmd = new GetObjectCommand({ Bucket: S3_BUCKET, Key: key });
  return getSignedUrl(s3, cmd, { expiresIn: S3_PRESIGN_EXPIRE });
}

export function public_url(key) {
  if (S3_PUBLIC_BASE_URL) return `${S3_PUBLIC_BASE_URL.replace(/\/$/, '')}/${key}`;
  return '';
}
