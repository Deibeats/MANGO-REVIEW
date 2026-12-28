import { NextResponse } from 'next/server';
import { isStudioAuthenticated } from '@/lib/auth';
import { addAssetVersion, getAssetWithVersions } from '@/lib/db';
import {
  createR2PresignedDownloadUrl,
  resolveLocalMediaPath,
  saveReviewMediaFile,
} from '@/lib/storage';
import { extractLocalMediaInfo, extractRemoteMediaInfo } from '@/lib/media-info';
import type { StorageDriver } from '@/lib/types';

export const runtime = 'nodejs';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  const { id } = await ctx.params;
  const asset = await getAssetWithVersions({ id });
  if (!asset) {
    return NextResponse.json({ error: 'Archivo no encontrado' }, { status: 404 });
  }

  const contentType = req.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    const body = (await req.json().catch(() => ({}))) as {
      original_filename?: string;
      mime_type?: string;
      file_size?: number;
      storage_driver?: StorageDriver;
      storage_key?: string;
      notes?: string;
    };
    if (!body.storage_key || !body.original_filename) {
      return NextResponse.json({ error: 'Metadatos de archivo faltantes' }, { status: 400 });
    }
    const mimeType = body.mime_type || 'application/octet-stream';
    const fileSize = Number(body.file_size || 0);
    let detectedFps = 24;
    let detectedDuration: number | null = null;
    if (asset.media_type === 'video' && (body.storage_driver || 'r2') === 'r2' && fileSize > 0) {
      try {
        const signedReadUrl = await createR2PresignedDownloadUrl(body.storage_key);
        const tech = await extractRemoteMediaInfo(signedReadUrl, body.original_filename, mimeType, fileSize);
        if (tech.fps && tech.fps > 0) detectedFps = tech.fps;
        if (tech.durationSec && tech.durationSec > 0) detectedDuration = tech.durationSec;
      } catch {
        // ignore
      }
    }

    const version = await addAssetVersion({
      asset_id: asset.id,
      original_filename: body.original_filename,
      mime_type: mimeType,
      file_size: fileSize,
      storage_driver: body.storage_driver || 'r2',
      storage_key: body.storage_key,
      duration_seconds: detectedDuration,
      fps: detectedFps,
      notes: body.notes,
    });
    return NextResponse.json({ version }, { status: 201 });
  }

  const form = await req.formData();
  const file = form.get('file');
  const notes = String(form.get('notes') || '').trim();
  const fpsRaw = Number(form.get('fps') || 24);

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Archivo faltante' }, { status: 400 });
  }

  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);
  const stored = await saveReviewMediaFile(
    buffer,
    file.name,
    asset.project_id,
    file.type || 'application/octet-stream'
  );

  let detectedFps = Number.isFinite(fpsRaw) && fpsRaw > 0 ? fpsRaw : 24;
  let detectedDuration: number | null = null;
  if (stored.storage_driver === 'local' && asset.media_type === 'video') {
    const fullPath = resolveLocalMediaPath(stored.storage_key.split('/'));
    if (fullPath) {
      const tech = extractLocalMediaInfo(fullPath, file.name, file.type || 'video/mp4');
      if (tech.fps && tech.fps > 0) detectedFps = tech.fps;
      if (tech.durationSec && tech.durationSec > 0) detectedDuration = tech.durationSec;
    }
  }

  const version = await addAssetVersion({
    asset_id: asset.id,
    original_filename: file.name,
    mime_type: file.type || 'application/octet-stream',
    file_size: buffer.length,
    storage_driver: stored.storage_driver,
    storage_key: stored.storage_key,
    duration_seconds: detectedDuration,
    fps: detectedFps,
    notes: notes || undefined,
  });

  return NextResponse.json({ version }, { status: 201 });
}
