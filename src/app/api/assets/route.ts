import { NextResponse } from 'next/server';
import { isStudioAuthenticated } from '@/lib/auth';
import { createAssetWithInitialVersion, getProjectById } from '@/lib/db';
import { detectMediaType, resolveLocalMediaPath, saveReviewMediaFile } from '@/lib/storage';
import { extractLocalMediaInfo } from '@/lib/media-info';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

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
  if (!projectId || !getProjectById(projectId)) {
    return NextResponse.json({ error: 'Proyecto inválido' }, { status: 400 });
  }

  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);
  const mediaType = detectMediaType(file.name, file.type || '');
  const title = titleRaw || file.name.replace(/\.[^.]+$/, '');
  const stored = await saveReviewMediaFile(buffer, file.name, projectId);

  let detectedFps = Number.isFinite(fpsRaw) && fpsRaw > 0 ? fpsRaw : 24;
  if (stored.storage_driver === 'local' && mediaType === 'video') {
    const fullPath = resolveLocalMediaPath(stored.storage_key.split('/'));
    if (fullPath) {
      const tech = extractLocalMediaInfo(fullPath, file.name, file.type || 'video/mp4');
      if (tech.fps && tech.fps > 0) detectedFps = tech.fps;
    }
  }

  const asset = createAssetWithInitialVersion({
    project_id: projectId,
    title,
    media_type: mediaType,
    original_filename: file.name,
    mime_type: file.type || 'application/octet-stream',
    file_size: buffer.length,
    storage_driver: stored.storage_driver,
    storage_key: stored.storage_key,
    fps: detectedFps,
    notes: notes || undefined,
    password: password || undefined,
    allow_download:
      allowDownloadStr !== null ? String(allowDownloadStr) === 'true' : undefined,
  });

  return NextResponse.json({ asset }, { status: 201 });
}
