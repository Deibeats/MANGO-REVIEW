import fs from 'node:fs';
import { Readable } from 'node:stream';
import { NextResponse } from 'next/server';
import { getAttachmentById } from '@/lib/db';
import {
  fetchGoogleDriveFileStream,
  getR2ObjectStream,
  resolveLocalMediaPath,
} from '@/lib/storage';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const att = await getAttachmentById(id);
  if (!att) {
    return NextResponse.json({ error: 'Adjunto no encontrado' }, { status: 404 });
  }
  const { searchParams } = new URL(req.url);
  const asDownload = searchParams.get('download') === '1';
  const safeName = (searchParams.get('name') || att.original_filename || 'archivo').replace(/[\r\n"]/g, '');
  const disposition = asDownload ? `attachment; filename="${safeName}"` : `inline; filename="${safeName}"`;

  if (att.storage_driver === 'r2') {
    try {
      const obj = await getR2ObjectStream(att.storage_key, req.headers.get('range'));
      const headers: Record<string, string> = {
        'Content-Type': att.mime_type || obj.contentType || 'application/octet-stream',
        'Content-Disposition': disposition,
        'Accept-Ranges': 'bytes',
        'Cache-Control': asDownload ? 'private, no-store' : 'private, max-age=3600',
      };
      if (obj.contentLength != null) headers['Content-Length'] = String(obj.contentLength);
      if (obj.contentRange) headers['Content-Range'] = obj.contentRange;
      if (obj.etag) headers['ETag'] = obj.etag;
      return new NextResponse(obj.body, { status: obj.status, headers });
    } catch (err) {
      console.error('[attachment R2 proxy]', err);
      return NextResponse.json({ error: 'No se pudo leer el adjunto' }, { status: 502 });
    }
  }

  if (att.storage_driver === 'gdrive') {
    try {
      const driveRes = await fetchGoogleDriveFileStream(att.storage_key);
      if (!driveRes.ok || !driveRes.body) {
        return NextResponse.json({ error: 'No se pudo leer desde Google Drive' }, { status: 502 });
      }
      return new NextResponse(driveRes.body, {
        status: 200,
        headers: {
          'Content-Type': att.mime_type || 'application/octet-stream',
          'Content-Disposition': disposition,
        },
      });
    } catch {
      return NextResponse.json({ error: 'Error conectando con Google Drive' }, { status: 502 });
    }
  }

  const fullPath = resolveLocalMediaPath(att.storage_key.split('/'));
  if (!fullPath) {
    return NextResponse.json({ error: 'Archivo local no encontrado' }, { status: 404 });
  }
  const stat = fs.statSync(fullPath);
  const stream = Readable.toWeb(fs.createReadStream(fullPath)) as ReadableStream;
  return new NextResponse(stream, {
    status: 200,
    headers: {
      'Content-Type': att.mime_type || 'application/octet-stream',
      'Content-Length': String(stat.size),
      'Content-Disposition': disposition,
    },
  });
}
