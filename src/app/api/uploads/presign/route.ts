import { NextResponse } from 'next/server';
import { isStudioAuthenticated } from '@/lib/auth';
import {
  createR2PresignedUploadUrl,
  generateStorageKey,
  isGoogleDriveConfigured,
  isR2Active,
} from '@/lib/storage';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    kind?: 'media' | 'attachments';
    filename?: string;
    contentType?: string;
    subdir?: string;
  };

  const kind = body.kind === 'attachments' ? 'attachments' : 'media';

  if (kind === 'media' && !(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  // If attachments are configured to go to Google Drive, keep server-side multipart path
  if (
    kind === 'attachments' &&
    (process.env.ATTACHMENTS_STORAGE_DRIVER || '').toLowerCase() === 'gdrive' &&
    isGoogleDriveConfigured()
  ) {
    return NextResponse.json({ direct: false });
  }

  if (!isR2Active()) {
    return NextResponse.json({ direct: false });
  }

  if (!body.filename) {
    return NextResponse.json({ error: 'Nombre de archivo requerido' }, { status: 400 });
  }

  const storageKey = generateStorageKey(kind, body.filename, body.subdir || 'general');
  const presigned = await createR2PresignedUploadUrl({
    storageKey,
    contentType: body.contentType || 'application/octet-stream',
  });

  return NextResponse.json({
    direct: true,
    storageDriver: 'r2',
    ...presigned,
  });
}
