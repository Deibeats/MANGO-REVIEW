import { NextResponse } from 'next/server';
import { isStudioAuthenticated } from '@/lib/auth';
import { addAssetVersion, getAssetWithVersions } from '@/lib/db';
import { resolveLocalMediaPath, saveReviewMediaFile } from '@/lib/storage';
import { extractLocalMediaInfo } from '@/lib/media-info';

export const runtime = 'nodejs';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  const { id } = await ctx.params;
  const asset = getAssetWithVersions({ id });
  if (!asset) {
    return NextResponse.json({ error: 'Archivo no encontrado' }, { status: 404 });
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
  const stored = await saveReviewMediaFile(buffer, file.name, asset.project_id);

  let detectedFps = Number.isFinite(fpsRaw) && fpsRaw > 0 ? fpsRaw : 24;
  if (stored.storage_driver === 'local' && asset.media_type === 'video') {
    const fullPath = resolveLocalMediaPath(stored.storage_key.split('/'));
    if (fullPath) {
      const tech = extractLocalMediaInfo(fullPath, file.name, file.type || 'video/mp4');
      if (tech.fps && tech.fps > 0) detectedFps = tech.fps;
    }
  }

  const version = addAssetVersion({
    asset_id: asset.id,
    original_filename: file.name,
    mime_type: file.type || 'application/octet-stream',
    file_size: buffer.length,
    storage_driver: stored.storage_driver,
    storage_key: stored.storage_key,
    fps: detectedFps,
    notes: notes || undefined,
  });

  return NextResponse.json({ version }, { status: 201 });
}
