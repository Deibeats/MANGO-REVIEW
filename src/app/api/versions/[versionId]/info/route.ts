import { NextResponse } from 'next/server';
import { getVersionById, updateVersionMetadata } from '@/lib/db';
import { createR2PresignedDownloadUrl, resolveLocalMediaPath } from '@/lib/storage';
import { extractLocalMediaInfo, extractRemoteMediaInfo } from '@/lib/media-info';

export const runtime = 'nodejs';

export async function GET(_req: Request, ctx: { params: Promise<{ versionId: string }> }) {
  const { versionId } = await ctx.params;
  const version = await getVersionById(versionId);
  if (!version) {
    return NextResponse.json({ error: 'Versión no encontrada' }, { status: 404 });
  }

  if (version.storage_driver === 'local') {
    const fullPath = resolveLocalMediaPath(version.storage_key.split('/'));
    if (fullPath) {
      const info = extractLocalMediaInfo(fullPath, version.original_filename, version.mime_type);
      if (info.fps || info.durationSec) {
        await updateVersionMetadata(version.id, info.fps, info.durationSec);
      }
      return NextResponse.json({ info });
    }
  }

  if (version.storage_driver === 'r2') {
    try {
      const signedUrl = await createR2PresignedDownloadUrl(version.storage_key);
      const info = await extractRemoteMediaInfo(
        signedUrl,
        version.original_filename,
        version.mime_type,
        version.file_size
      );
      if (info.fps || info.durationSec) {
        await updateVersionMetadata(version.id, info.fps, info.durationSec);
      }
      return NextResponse.json({ info });
    } catch {
      // fall through cleanly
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
