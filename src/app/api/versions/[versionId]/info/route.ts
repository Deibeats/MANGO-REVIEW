import { NextResponse } from 'next/server';
import { getVersionById, updateVersionMetadata } from '@/lib/db';
import { resolveLocalMediaPath } from '@/lib/storage';
import { extractLocalMediaInfo } from '@/lib/media-info';

export const runtime = 'nodejs';

export async function GET(_req: Request, ctx: { params: Promise<{ versionId: string }> }) {
  const { versionId } = await ctx.params;
  const version = getVersionById(versionId);
  if (!version) {
    return NextResponse.json({ error: 'Versión no encontrada' }, { status: 404 });
  }

  if (version.storage_driver === 'local') {
    const fullPath = resolveLocalMediaPath(version.storage_key.split('/'));
    if (fullPath) {
      const info = extractLocalMediaInfo(fullPath, version.original_filename, version.mime_type);
      if (info.fps || info.durationSec) {
        updateVersionMetadata(version.id, info.fps, info.durationSec);
      }
      return NextResponse.json({ info });
    }
  }

  return NextResponse.json({
    info: {
      filename: version.original_filename,
      mimeType: version.mime_type,
      fileSize: version.file_size,
      container: version.original_filename.split('.').pop()?.toUpperCase() || 'ARCHIVO',
      width: null,
      height: null,
      resolutionLabel: null,
      aspectRatio: null,
      fps: version.fps || null,
      fpsExact: version.fps ? `${version.fps} fps` : null,
      durationSec: version.duration_seconds,
      totalFrames: null,
      totalBitrateBps: null,
      videoBitrateBps: null,
      audioBitrateBps: null,
      videoCodec: null,
      audioCodec: null,
      audioSampleRate: null,
      audioChannels: null,
    },
  });
}
