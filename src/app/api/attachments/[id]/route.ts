import fs from 'node:fs';
import { Readable } from 'node:stream';
import { NextResponse } from 'next/server';
import { getAttachmentById } from '@/lib/db';
import {
  createR2PresignedDownloadUrl,
  fetchGoogleDriveFileStream,
  resolveLocalMediaPath,
} from '@/lib/storage';

export const runtime = 'nodejs';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const att = await getAttachmentById(id);
  if (!att) {
    return NextResponse.json({ error: 'Adjunto no encontrado' }, { status: 404 });
  }

  if (att.storage_driver === 'r2') {
    const signed = await createR2PresignedDownloadUrl(att.storage_key);
    return NextResponse.redirect(signed, 302);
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
          'Content-Disposition': `inline; filename="${att.original_filename.replace(/"/g, '')}"`,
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
      'Content-Disposition': `inline; filename="${att.original_filename.replace(/"/g, '')}"`,
    },
  });
}
