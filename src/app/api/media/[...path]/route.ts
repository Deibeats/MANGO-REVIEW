import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { NextResponse } from 'next/server';
import {
  createR2PresignedDownloadUrl,
  guessMimeType,
  isR2Configured,
  resolveLocalMediaPath,
} from '@/lib/storage';

export const runtime = 'nodejs';

export async function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: pathParts } = await ctx.params;
  const decoded = pathParts.map((p) => decodeURIComponent(p));
  const { searchParams } = new URL(req.url);
  const asDownload = searchParams.get('download') === '1';
  const downloadName = searchParams.get('name') || path.basename(decoded.join('/'));

  // If file is stored on R2 and accessed via /api/media/..., redirect to a signed R2 URL
  const fullPath = resolveLocalMediaPath(decoded);
  if (!fullPath) {
    if (isR2Configured()) {
      try {
        const signed = await createR2PresignedDownloadUrl(
          decoded.join('/'),
          asDownload ? downloadName : undefined
        );
        return NextResponse.redirect(signed, 302);
      } catch {
        // fall through to 404
      }
    }
    return NextResponse.json({ error: 'Archivo no encontrado' }, { status: 404 });
  }

  const stat = fs.statSync(fullPath);
  const fileSize = stat.size;
  const mimeType = guessMimeType(fullPath);
  const rangeHeader = req.headers.get('range');

  const baseHeaders: Record<string, string> = {
    'Content-Type': mimeType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=3600',
  };

  if (asDownload) {
    baseHeaders['Content-Disposition'] = `attachment; filename="${downloadName.replace(/"/g, '')}"`;
  }

  if (rangeHeader) {
    const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
    if (match) {
      const start = match[1] ? parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(parseInt(match[2], 10), fileSize - 1) : fileSize - 1;

      if (start >= fileSize || start > end) {
        return new NextResponse(null, {
          status: 416,
          headers: { 'Content-Range': `bytes */${fileSize}` },
        });
      }

      const chunkSize = end - start + 1;
      const nodeStream = fs.createReadStream(fullPath, { start, end });
      const webStream = Readable.toWeb(nodeStream) as ReadableStream;

      return new NextResponse(webStream, {
        status: 206,
        headers: {
          ...baseHeaders,
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Content-Length': String(chunkSize),
        },
      });
    }
  }

  const nodeStream = fs.createReadStream(fullPath);
  const webStream = Readable.toWeb(nodeStream) as ReadableStream;
  return new NextResponse(webStream, {
    status: 200,
    headers: {
      ...baseHeaders,
      'Content-Length': String(fileSize),
    },
  });
}
