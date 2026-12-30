import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { NextResponse } from 'next/server';
import {
  getR2ObjectStream,
  guessMimeType,
  headR2Object,
  isR2Configured,
  resolveLocalMediaPath,
} from '@/lib/storage';

export const runtime = 'nodejs';
export const maxDuration = 60;

function safeContentDisposition(filename: string, asDownload: boolean): string {
  const cleaned = filename.replace(/[\r\n"]/g, '').trim() || 'archivo';
  return asDownload ? `attachment; filename="${cleaned}"` : `inline; filename="${cleaned}"`;
}

function isRangeError(err: unknown): boolean {
  const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
  return e?.name === 'InvalidRange' || e?.$metadata?.httpStatusCode === 416;
}

function isNotFoundError(err: unknown): boolean {
  const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
  return e?.name === 'NoSuchKey' || e?.name === 'NotFound' || e?.$metadata?.httpStatusCode === 404;
}

export async function HEAD(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: pathParts } = await ctx.params;
  const decoded = pathParts.map((p) => decodeURIComponent(p));
  const storageKey = decoded.join('/');

  const fullPath = resolveLocalMediaPath(decoded);
  if (fullPath) {
    const stat = fs.statSync(fullPath);
    return new NextResponse(null, {
      status: 200,
      headers: {
        'Content-Type': guessMimeType(fullPath),
        'Content-Length': String(stat.size),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'private, max-age=3600',
      },
    });
  }

  if (isR2Configured()) {
    try {
      const meta = await headR2Object(storageKey);
      const headers: Record<string, string> = {
        'Content-Type': meta.contentType || guessMimeType(storageKey),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'private, max-age=3600',
      };
      if (meta.contentLength != null) headers['Content-Length'] = String(meta.contentLength);
      if (meta.etag) headers['ETag'] = meta.etag;
      if (meta.lastModified) headers['Last-Modified'] = meta.lastModified;
      return new NextResponse(null, { status: 200, headers });
    } catch (err) {
      if (isNotFoundError(err)) {
        return new NextResponse(null, { status: 404 });
      }
      console.error('[media HEAD proxy]', err);
      return new NextResponse(null, { status: 502 });
    }
  }

  return new NextResponse(null, { status: 404 });
}

export async function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: pathParts } = await ctx.params;
  const decoded = pathParts.map((p) => decodeURIComponent(p));
  const storageKey = decoded.join('/');
  const { searchParams } = new URL(req.url);
  const asDownload = searchParams.get('download') === '1';
  const downloadName = searchParams.get('name') || path.basename(storageKey);
  const rangeHeader = req.headers.get('range');

  // Same-origin streaming proxy for R2 (never 302-redirects to *.r2.dev / *.r2.cloudflarestorage.com)
  const fullPath = resolveLocalMediaPath(decoded);
  if (!fullPath) {
    if (isR2Configured()) {
      try {
        const obj = await getR2ObjectStream(storageKey, rangeHeader);
        const headers: Record<string, string> = {
          'Content-Type': obj.contentType || guessMimeType(storageKey),
          'Accept-Ranges': 'bytes',
          'Cache-Control': asDownload ? 'private, no-store' : 'private, max-age=3600',
        };
        if (obj.contentLength != null) headers['Content-Length'] = String(obj.contentLength);
        if (obj.contentRange) headers['Content-Range'] = obj.contentRange;
        if (obj.etag) headers['ETag'] = obj.etag;
        if (obj.lastModified) headers['Last-Modified'] = obj.lastModified;
        if (asDownload) {
          headers['Content-Disposition'] = safeContentDisposition(downloadName, true);
        }
        return new NextResponse(obj.body, {
          status: obj.status,
          headers,
        });
      } catch (err) {
        if (isRangeError(err)) {
          return new NextResponse(null, { status: 416 });
        }
        if (isNotFoundError(err)) {
          return NextResponse.json({ error: 'Archivo no encontrado' }, { status: 404 });
        }
        console.error('[media GET proxy]', err);
        return NextResponse.json({ error: 'Error transmitiendo archivo' }, { status: 502 });
      }
    }
    return NextResponse.json({ error: 'Archivo no encontrado' }, { status: 404 });
  }

  const stat = fs.statSync(fullPath);
  const fileSize = stat.size;
  const mimeType = guessMimeType(fullPath);

  const baseHeaders: Record<string, string> = {
    'Content-Type': mimeType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': asDownload ? 'private, no-store' : 'private, max-age=3600',
  };

  if (asDownload) {
    baseHeaders['Content-Disposition'] = safeContentDisposition(downloadName, true);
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
