import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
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

/**
 * Saves primary review media (Video, Image, PDF).
 * Currently uses local disk (.data/uploads/media/...) for instant local testing.
 * Ready to swap to Cloudflare R2 when deploying to Vercel.
 */
export async function saveReviewMediaFile(
  buffer: Buffer,
  originalFilename: string,
  subdir: string
): Promise<StoredFileResult> {
  const safeSubdir = subdir.replace(/[^a-zA-Z0-9_-]/g, '');
  const unique = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${sanitizeFilename(originalFilename)}`;
  const relKey = `media/${safeSubdir}/${unique}`;
  const fullPath = path.join(UPLOADS_ROOT, relKey);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, buffer);
  return {
    storage_driver: 'local',
    storage_key: relKey,
  };
}

/**
 * Saves comment reference attachments (photos, videos, logos, PDFs).
 * Supports saving directly to Google Drive when ATTACHMENTS_STORAGE_DRIVER=gdrive
 * and Drive OAuth credentials are configured; otherwise saves locally.
 */
export async function saveAttachmentFile(input: {
  buffer: Buffer;
  originalFilename: string;
  mimeType: string;
  clientName?: string;
  projectName?: string;
}): Promise<StoredFileResult> {
  const driver = process.env.ATTACHMENTS_STORAGE_DRIVER || 'local';

  if (driver === 'gdrive' && isGoogleDriveConfigured()) {
    try {
      return await uploadAttachmentToGoogleDrive(input);
    } catch (err) {
      console.error('[MANGO REVIEW] Google Drive upload failed, falling back to local:', err);
    }
  }

  const unique = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${sanitizeFilename(input.originalFilename)}`;
  const relKey = `attachments/${unique}`;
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
