import { NextResponse } from 'next/server';
import { isStudioAuthenticated } from '@/lib/auth';
import { createAssetWithInitialVersion, getProjectById } from '@/lib/db';
import {
  createR2PresignedDownloadUrl,
  detectMediaType,
  resolveLocalMediaPath,
  saveReviewMediaFile,
} from '@/lib/storage';
import { extractLocalMediaInfo, extractRemoteMediaInfo } from '@/lib/media-info';
import type { StorageDriver } from '@/lib/types';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  const contentType = req.headers.get('content-type') || '';

  // Mode A: Direct-to-R2 upload completed by browser -> register metadata in DB
  if (contentType.includes('application/json')) {
    const body = (await req.json().catch(() => ({}))) as {
      project_id?: string;
      title?: string;
      original_filename?: string;
      mime_type?: string;
      file_size?: number;
      storage_driver?: StorageDriver;
      storage_key?: string;
      notes?: string;
      password?: string;
      allow_download?: boolean;
    };

    if (!body.project_id || !(await getProjectById(body.project_id))) {
      return NextResponse.json({ error: 'Proyecto inválido' }, { status: 400 });
    }
    if (!body.storage_key || !body.original_filename) {
      return NextResponse.json({ error: 'Metadatos del archivo incompletos' }, { status: 400 });
    }

    const mimeType = body.mime_type || 'application/octet-stream';
    const fileSize = Number(body.file_size || 0);
    const mediaType = detectMediaType(body.original_filename, mimeType);
    const title = (body.title || '').trim() || body.original_filename.replace(/\.[^.]+$/, '');

    let detectedFps = 24;
    let detectedDuration: number | null = null;
    if (mediaType === 'video' && (body.storage_driver || 'r2') === 'r2' && fileSize > 0) {
      try {
        const signedReadUrl = await createR2PresignedDownloadUrl(body.storage_key);
        const tech = await extractRemoteMediaInfo(signedReadUrl, body.original_filename, mimeType, fileSize);
        if (tech.fps && tech.fps > 0) detectedFps = tech.fps;
        if (tech.durationSec && tech.durationSec > 0) detectedDuration = tech.durationSec;
      } catch {
        // fallback cleanly
      }
    }

    const asset = await createAssetWithInitialVersion({
      project_id: body.project_id,
      title,
      media_type: mediaType,
      original_filename: body.original_filename,
      mime_type: mimeType,
      file_size: fileSize,
      storage_driver: body.storage_driver || 'r2',
      storage_key: body.storage_key,
      duration_seconds: detectedDuration,
      fps: detectedFps,
      notes: body.notes,
      password: body.password,
      allow_download: body.allow_download,
    });

    return NextResponse.json({ asset }, { status: 201 });
  }

  // Mode B: Multipart upload (local mode)
  const form = await req.formData();
  const file = form.get('file');
  const projectId = String(form.get('project_id') || '');
  const titleRaw = String(form.get('title') || '').trim();
  const notes = String(form.get('notes') || '').trim();
  const password = String(form.get('password') || '').trim();
  const allowDownloadStr = form.get('allow_download');
  const fpsRaw = Number(form.get('fps') || 24);

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Archivo faltante' }, { status: 400 });
  }
  if (!projectId || !(await getProjectById(projectId))) {
    return NextResponse.json({ error: 'Proyecto inválido' }, { status: 400 });
  }

  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);
  const mediaType = detectMediaType(file.name, file.type || '');
  const title = titleRaw || file.name.replace(/\.[^.]+$/, '');
  const stored = await saveReviewMediaFile(buffer, file.name, projectId, file.type || 'application/octet-stream');

  let detectedFps = Number.isFinite(fpsRaw) && fpsRaw > 0 ? fpsRaw : 24;
  let detectedDuration: number | null = null;
  if (stored.storage_driver === 'local' && mediaType === 'video') {
    const fullPath = resolveLocalMediaPath(stored.storage_key.split('/'));
    if (fullPath) {
      const tech = extractLocalMediaInfo(fullPath, file.name, file.type || 'video/mp4');
      if (tech.fps && tech.fps > 0) detectedFps = tech.fps;
      if (tech.durationSec && tech.durationSec > 0) detectedDuration = tech.durationSec;
    }
  }

  const asset = await createAssetWithInitialVersion({
    project_id: projectId,
    title,
    media_type: mediaType,
    original_filename: file.name,
    mime_type: file.type || 'application/octet-stream',
    file_size: buffer.length,
    storage_driver: stored.storage_driver,
    storage_key: stored.storage_key,
    duration_seconds: detectedDuration,
    fps: detectedFps,
    notes: notes || undefined,
    password: password || undefined,
    allow_download:
      allowDownloadStr !== null ? String(allowDownloadStr) === 'true' : undefined,
  });

  return NextResponse.json({ asset }, { status: 201 });
}
