import { NextResponse } from 'next/server';
import { isShareUnlocked, isStudioAuthenticated } from '@/lib/auth';
import {
  createComment,
  getAssetWithVersions,
  getVersionById,
  listCommentsByVersion,
} from '@/lib/db';
import { saveAttachmentFile } from '@/lib/storage';
import { notifyDavidOfExternalChange } from '@/lib/notify-email';
import type { AnnotationShape, StorageDriver } from '@/lib/types';

export const runtime = 'nodejs';

async function checkAccess(versionId: string) {
  const version = await getVersionById(versionId);
  if (!version) return { error: 'Versión no encontrada', status: 404 as const };
  const asset = await getAssetWithVersions({ id: version.asset_id });
  if (!asset) return { error: 'Archivo no encontrado', status: 404 as const };

  const isStudio = await isStudioAuthenticated();
  if (!isStudio && asset.has_password) {
    const unlocked = await isShareUnlocked(asset.share_token);
    if (!unlocked) {
      return { error: 'Bloqueado por contraseña', status: 403 as const };
    }
  }
  return { version, asset, isStudio };
}

export async function GET(_req: Request, ctx: { params: Promise<{ versionId: string }> }) {
  const { versionId } = await ctx.params;
  const access = await checkAccess(versionId);
  if ('error' in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const comments = await listCommentsByVersion(versionId, { includeAiDrafts: access.isStudio });
  return NextResponse.json({ comments });
}

export async function POST(req: Request, ctx: { params: Promise<{ versionId: string }> }) {
  const { versionId } = await ctx.params;
  const access = await checkAccess(versionId);
  if ('error' in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const contentType = req.headers.get('content-type') || '';

  let authorName = '';
  let bodyText = '';
  let parentId: string | null = null;
  let timestampSec: number | null = null;
  let pageNumber: number | null = null;
  let pinX: number | null = null;
  let pinY: number | null = null;
  let isAiDraft = false;
  let aiCategory: string | null = null;
  let annotations: AnnotationShape[] = [];
  const uploadedAttachments: Array<{
    original_filename: string;
    mime_type: string;
    file_size: number;
    storage_driver: StorageDriver;
    storage_key: string;
    external_url?: string | null;
  }> = [];

  if (contentType.includes('multipart/form-data')) {
    const form = await req.formData();
    authorName = String(form.get('author_name') || '').trim();
    bodyText = String(form.get('body') || '').trim();
    parentId = form.get('parent_id') ? String(form.get('parent_id')) : null;
    const tsRaw = form.get('timestamp_sec');
    if (tsRaw !== null && tsRaw !== '') timestampSec = Number(tsRaw);
    const pgRaw = form.get('page_number');
    if (pgRaw !== null && pgRaw !== '') pageNumber = Number(pgRaw);
    const pxRaw = form.get('pin_x');
    if (pxRaw !== null && pxRaw !== '') pinX = Number(pxRaw);
    const pyRaw = form.get('pin_y');
    if (pyRaw !== null && pyRaw !== '') pinY = Number(pyRaw);
    const annRaw = form.get('annotations');
    if (annRaw && typeof annRaw === 'string') {
      try {
        annotations = JSON.parse(annRaw);
      } catch {
        annotations = [];
      }
    }

    const files = form.getAll('attachments');
    for (const item of files) {
      if (item instanceof File && item.size > 0) {
        const buf = Buffer.from(await item.arrayBuffer());
        const saved = await saveAttachmentFile({
          buffer: buf,
          originalFilename: item.name,
          mimeType: item.type || 'application/octet-stream',
          clientName: access.asset.client_name,
          projectName: access.asset.project_name,
        });
        uploadedAttachments.push({
          original_filename: item.name,
          mime_type: item.type || 'application/octet-stream',
          file_size: buf.length,
          storage_driver: saved.storage_driver,
          storage_key: saved.storage_key,
          external_url: saved.external_url,
        });
      }
    }
  } else {
    const json = (await req.json().catch(() => ({}))) as {
      author_name?: string;
      body?: string;
      parent_id?: string | null;
      timestamp_sec?: number | null;
      page_number?: number | null;
      pin_x?: number | null;
      pin_y?: number | null;
      is_ai_draft?: boolean;
      ai_category?: string | null;
      annotations?: AnnotationShape[];
      attachments?: Array<{
        original_filename: string;
        mime_type: string;
        file_size: number;
        storage_driver: StorageDriver;
        storage_key: string;
        external_url?: string | null;
      }>;
    };
    authorName = (json.author_name || '').trim();
    bodyText = (json.body || '').trim();
    parentId = json.parent_id || null;
    timestampSec = json.timestamp_sec ?? null;
    pageNumber = json.page_number ?? null;
    pinX = json.pin_x ?? null;
    pinY = json.pin_y ?? null;
    isAiDraft = access.isStudio && Boolean(json.is_ai_draft);
    aiCategory = access.isStudio && typeof json.ai_category === 'string' ? json.ai_category : null;
    annotations = json.annotations || [];
    if (Array.isArray(json.attachments)) {
      uploadedAttachments.push(...json.attachments);
    }
  }

  if (!authorName) {
    return NextResponse.json({ error: 'Escribe tu nombre para comentar' }, { status: 400 });
  }
  if (!bodyText && uploadedAttachments.length === 0 && annotations.length === 0) {
    return NextResponse.json({ error: 'El comentario no puede estar vacío' }, { status: 400 });
  }

  const comment = await createComment({
    version_id: versionId,
    parent_id: parentId,
    author_name: authorName,
    author_role: access.isStudio ? 'studio' : 'reviewer',
    body: bodyText || (uploadedAttachments.length > 0 ? 'Archivo adjunto de referencia' : 'Anotación visual'),
    timestamp_sec: Number.isFinite(timestampSec as number) ? timestampSec : null,
    page_number: Number.isFinite(pageNumber as number) ? pageNumber : null,
    pin_x: Number.isFinite(pinX as number) ? pinX : null,
    pin_y: Number.isFinite(pinY as number) ? pinY : null,
    is_ai_draft: isAiDraft,
    ai_category: aiCategory,
    annotations,
    attachments: uploadedAttachments,
  });

  if (!isAiDraft) {
    const tc =
      Number.isFinite(timestampSec as number) && timestampSec != null
        ? ` en ${Math.floor((timestampSec as number) / 60)}:${String(Math.floor((timestampSec as number) % 60)).padStart(2, '0')}`
        : ' (comentario general)';
    void notifyDavidOfExternalChange({
      actor: authorName,
      source: 'Mango Review',
      title: `${access.asset.title} (${access.version.label})`,
      actionSummary: parentId ? `Respondió a un comentario${tc}` : `Dejó un comentario${tc}`,
      detailText: comment.body,
      url: `https://app.mangoamargo.mx/review/${encodeURIComponent(access.asset.share_token)}`,
    });
  }

  return NextResponse.json({ comment }, { status: 201 });
}
