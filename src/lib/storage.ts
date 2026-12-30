import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { MediaType, StorageDriver } from './types';

export const UPLOADS_ROOT = path.join(process.cwd(), '.data', 'uploads');

export function sanitizeFilename(name: string): string {
  const ext = path.extname(name).toLowerCase();
  const base = path
    .basename(name, ext)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${base || 'archivo'}${ext}`;
}

export function detectMediaType(filename: string, mimeType: string): MediaType {
  const lower = filename.toLowerCase();
  if (mimeType.startsWith('video/') || /\.(mp4|mov|webm|m4v|mkv)$/i.test(lower)) {
    return 'video';
  }
  if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) {
    return 'pdf';
  }
  return 'image';
}

export function guessMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const map: Record<string, string> = {
    '.mp4': 'video/mp4',
    '.m4v': 'video/mp4',
    '.mov': 'video/quicktime',
    '.webm': 'video/webm',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.pdf': 'application/pdf',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
  };
  return map[ext] || 'application/octet-stream';
}

export interface StoredFileResult {
  storage_driver: StorageDriver;
  storage_key: string;
  external_url?: string | null;
}

// ==================== CLOUDFLARE R2 (S3-COMPATIBLE) ====================

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME
  );
}

export function isR2Active(): boolean {
  const driver = (process.env.MEDIA_STORAGE_DRIVER || '').toLowerCase();
  if (driver === 'local') return false;
  if (driver === 'r2') return isR2Configured();
  // Auto-enable R2 if configured (especially on Vercel!)
  return isR2Configured();
}

let cachedR2Client: S3Client | null = null;

function getR2Client(): S3Client {
  if (cachedR2Client) return cachedR2Client;
  cachedR2Client = new S3Client({
    region: 'auto',
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  });
  return cachedR2Client;
}

const FIRST_PARTY_R2_MEDIA_URL = 'https://media.mangoamargo.mx';

export function buildR2PublicUrl(storageKey: string): string {
  const envBase = (process.env.R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  let isUnsafeR2Host = false;
  if (envBase) {
    try {
      const host = new URL(envBase).hostname;
      isUnsafeR2Host = /\.(r2\.dev|r2\.cloudflarestorage\.com)$/i.test(host);
    } catch {
      isUnsafeR2Host = true;
    }
  }
  const pubBase = envBase && !isUnsafeR2Host ? envBase : FIRST_PARTY_R2_MEDIA_URL;
  return `${pubBase}/${storageKey.split('/').map(encodeURIComponent).join('/')}`;
}

export function buildMediaUrl(storageDriver: string, storageKey: string): string {
  if (storageDriver === 'r2') {
    return buildR2PublicUrl(storageKey);
  }
  return `/api/media/${storageKey.split('/').map(encodeURIComponent).join('/')}`;
}

export function generateStorageKey(
  kind: 'media' | 'attachments',
  originalFilename: string,
  subdir = 'general'
): string {
  const safeSubdir = subdir.replace(/[^a-zA-Z0-9_-]/g, '') || 'general';
  const unique = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${sanitizeFilename(originalFilename)}`;
  return kind === 'media' ? `media/${safeSubdir}/${unique}` : `attachments/${safeSubdir}/${unique}`;
}

export async function createR2PresignedUploadUrl(input: {
  storageKey: string;
  contentType: string;
  expiresInSec?: number;
}): Promise<{ uploadUrl: string; storageKey: string; publicUrl: string }> {
  const client = getR2Client();
  const cmd = new PutObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME!,
    Key: input.storageKey,
    ContentType: input.contentType || 'application/octet-stream',
  });
  const uploadUrl = await getSignedUrl(client, cmd, {
    expiresIn: input.expiresInSec ?? 3600, // 1 hour for large 4K video uploads
  });
  return {
    uploadUrl,
    storageKey: input.storageKey,
    publicUrl: buildR2PublicUrl(input.storageKey),
  };
}

export async function createR2PresignedDownloadUrl(
  storageKey: string,
  downloadFilename?: string
): Promise<string> {
  const client = getR2Client();
  const cmd = new GetObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME!,
    Key: storageKey,
    ResponseContentDisposition: downloadFilename
      ? `attachment; filename="${downloadFilename.replace(/"/g, '')}"`
      : undefined,
  });
  return getSignedUrl(client, cmd, { expiresIn: 3600 });
}

export interface R2StreamResult {
  status: 200 | 206;
  body: ReadableStream;
  contentType?: string;
  contentLength?: number;
  contentRange?: string;
  etag?: string;
  lastModified?: string;
}

export async function getR2ObjectStream(
  storageKey: string,
  rangeHeader?: string | null
): Promise<R2StreamResult> {
  const client = getR2Client();
  const cmd = new GetObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME!,
    Key: storageKey,
    Range: rangeHeader || undefined,
  });
  const res = await client.send(cmd);
  if (!res.Body) {
    throw new Error('R2 object body is empty');
  }
  const webStream = res.Body.transformToWebStream() as ReadableStream;
  return {
    status: res.ContentRange ? 206 : 200,
    body: webStream,
    contentType: res.ContentType,
    contentLength: res.ContentLength,
    contentRange: res.ContentRange,
    etag: res.ETag,
    lastModified: res.LastModified?.toUTCString(),
  };
}

export async function headR2Object(storageKey: string): Promise<{
  contentType?: string;
  contentLength?: number;
  etag?: string;
  lastModified?: string;
}> {
  const client = getR2Client();
  const { HeadObjectCommand } = await import('@aws-sdk/client-s3');
  const res = await client.send(
    new HeadObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: storageKey,
    })
  );
  return {
    contentType: res.ContentType,
    contentLength: res.ContentLength,
    etag: res.ETag,
    lastModified: res.LastModified?.toUTCString(),
  };
}

export async function uploadBufferToR2(
  buffer: Buffer,
  storageKey: string,
  contentType: string
): Promise<StoredFileResult> {
  const client = getR2Client();
  await client.send(
    new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: storageKey,
      Body: buffer,
      ContentType: contentType || 'application/octet-stream',
    })
  );
  return {
    storage_driver: 'r2',
    storage_key: storageKey,
    external_url: null,
  };
}

// ==================== LOCAL DISK STORAGE ====================

export async function saveReviewMediaFile(
  buffer: Buffer,
  originalFilename: string,
  subdir: string,
  contentType = 'application/octet-stream'
): Promise<StoredFileResult> {
  const relKey = generateStorageKey('media', originalFilename, subdir);

  if (isR2Active()) {
    return uploadBufferToR2(buffer, relKey, contentType);
  }

  const fullPath = path.join(UPLOADS_ROOT, relKey);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, buffer);
  return {
    storage_driver: 'local',
    storage_key: relKey,
  };
}

export async function saveAttachmentFile(input: {
  buffer: Buffer;
  originalFilename: string;
  mimeType: string;
  clientName?: string;
  projectName?: string;
}): Promise<StoredFileResult> {
  const driver = (process.env.ATTACHMENTS_STORAGE_DRIVER || '').toLowerCase();

  if (driver === 'gdrive' && isGoogleDriveConfigured()) {
    try {
      return await uploadAttachmentToGoogleDrive(input);
    } catch (err) {
      console.error('[MANGO REVIEW] Google Drive upload failed, falling back:', err);
    }
  }

  const relKey = generateStorageKey('attachments', input.originalFilename, 'refs');

  if (isR2Active()) {
    return uploadBufferToR2(input.buffer, relKey, input.mimeType);
  }

  const fullPath = path.join(UPLOADS_ROOT, relKey);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, input.buffer);
  return {
    storage_driver: 'local',
    storage_key: relKey,
    external_url: null,
  };
}

export function resolveLocalMediaPath(keyParts: string[]): string | null {
  const joined = keyParts.join('/');
  const normalized = path.normalize(joined).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.resolve(UPLOADS_ROOT, normalized);
  if (!fullPath.startsWith(path.resolve(UPLOADS_ROOT))) {
    return null;
  }
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
    return null;
  }
  return fullPath;
}

// ==================== GOOGLE DRIVE ADAPTER (FOR COMMENT ATTACHMENTS) ====================

export function isGoogleDriveConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_DRIVE_CLIENT_ID &&
      process.env.GOOGLE_DRIVE_CLIENT_SECRET &&
      process.env.GOOGLE_DRIVE_REFRESH_TOKEN
  );
}

async function getGoogleDriveAccessToken(): Promise<string> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_DRIVE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_DRIVE_CLIENT_SECRET!,
      refresh_token: process.env.GOOGLE_DRIVE_REFRESH_TOKEN!,
      grant_type: 'refresh_token',
    }),
  });
  if (!res.ok) {
    throw new Error(`Google OAuth token error: ${res.status}`);
  }
  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

async function ensureDriveFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<string> {
  const safeName = folderName.replace(/'/g, "\\'");
  const qParts = [
    `name = '${safeName}'`,
    `mimeType = 'application/vnd.google-apps.folder'`,
    `trashed = false`,
  ];
  if (parentId) qParts.push(`'${parentId}' in parents`);

  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(qParts.join(' and '))}&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (searchRes.ok) {
    const json = (await searchRes.json()) as { files?: Array<{ id: string }> };
    if (json.files && json.files.length > 0) {
      return json.files[0].id;
    }
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
      parents: parentId ? [parentId] : undefined,
    }),
  });
  if (!createRes.ok) {
    throw new Error(`Drive create folder failed: ${createRes.status}`);
  }
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

async function uploadAttachmentToGoogleDrive(input: {
  buffer: Buffer;
  originalFilename: string;
  mimeType: string;
  clientName?: string;
  projectName?: string;
}): Promise<StoredFileResult> {
  const accessToken = await getGoogleDriveAccessToken();

  let parentId = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID || undefined;
  if (!parentId) {
    parentId = await ensureDriveFolder(accessToken, 'MANGO REVIEW - Adjuntos');
  }
  if (input.clientName) {
    parentId = await ensureDriveFolder(accessToken, input.clientName, parentId);
  }
  if (input.projectName) {
    parentId = await ensureDriveFolder(accessToken, input.projectName, parentId);
  }

  const boundary = `mango_boundary_${crypto.randomBytes(8).toString('hex')}`;
  const metadata = JSON.stringify({
    name: input.originalFilename,
    parents: [parentId],
  });

  const bodyStart = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: ${input.mimeType || 'application/octet-stream'}\r\n\r\n`
  );
  const bodyEnd = Buffer.from(`\r\n--${boundary}--`);
  const multipartBody = Buffer.concat([bodyStart, input.buffer, bodyEnd]);

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (!uploadRes.ok) {
    throw new Error(`Google Drive multipart upload failed: ${uploadRes.status}`);
  }

  const uploaded = (await uploadRes.json()) as { id: string; webViewLink?: string };
  return {
    storage_driver: 'gdrive',
    storage_key: uploaded.id,
    external_url: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
  };
}

export async function fetchGoogleDriveFileStream(fileId: string): Promise<Response> {
  const accessToken = await getGoogleDriveAccessToken();
  return fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}
