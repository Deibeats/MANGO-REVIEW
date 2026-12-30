import { NextRequest, NextResponse } from 'next/server';
import {
  addStoryboardComment,
  deleteStoryboardComment,
  getStoryboardState,
  logStoryboardActivity,
  resetStoryboardState,
  upsertStoryboardEditorNote,
  upsertStoryboardShotExtras,
  upsertStoryboardShotState,
  upsertStoryboardShotTextOverride,
  type StoryboardApprovalStatus,
} from '@/lib/db';
import { isStudioAuthenticated } from '@/lib/auth';
import { notifyDavidOfExternalChange } from '@/lib/notify-email';

const ALLOWED_SLUGS = new Set(['zinc-nacional-75']);

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  if (!ALLOWED_SLUGS.has(slug)) {
    return NextResponse.json({ error: 'Storyboard no encontrado' }, { status: 404 });
  }
  try {
    const state = await getStoryboardState(slug);
    return NextResponse.json(state);
  } catch (err) {
    console.error('[storyboard GET]', err);
    return NextResponse.json(
      { shots: {}, comments: {}, editorNotes: {}, activity: [], shotExtras: {}, shotOverrides: {}, offline: true },
      { status: 200 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  if (!ALLOWED_SLUGS.has(slug)) {
    return NextResponse.json({ error: 'Storyboard no encontrado' }, { status: 404 });
  }
  try {
    const body = (await req.json()) as {
      shotId?: string;
      selectedOptionIdx?: number;
      optionLabel?: string;
      approvalStatus?: StoryboardApprovalStatus;
      editorNote?: string;
      textOverrides?: {
        title?: string;
        scriptLine?: string;
        visualAction?: string;
        locationName?: string;
        catalogSectionId?: string;
      };
      addedCatalogIds?: number[];
      excludedOptionIds?: string[];
      sequenceOptionIds?: string[] | null;
      extraActionSummary?: string;
      updatedBy?: string | null;
    };
    const shotId = String(body.shotId || '').trim();
    if (!shotId || shotId.length > 40) {
      return NextResponse.json({ error: 'shotId inválido' }, { status: 400 });
    }
    const rawActor =
      typeof body.updatedBy === 'string' && body.updatedBy.trim()
        ? body.updatedBy.trim().slice(0, 80)
        : 'Invitado';
    const isAdminSession = await isStudioAuthenticated();
    const claimsAdminIdentity = /\b(david|mangoamargo|mango\s*amargo)\b/i.test(rawActor);
    const actor = claimsAdminIdentity && !isAdminSession ? 'Invitado' : rawActor;

    // Handle added catalog options (+), per-shot excluded options, or Multi-Plano sequence updates
    if (
      Array.isArray(body.addedCatalogIds) ||
      Array.isArray(body.excludedOptionIds) ||
      body.sequenceOptionIds !== undefined
    ) {
      const extrasRecord = await upsertStoryboardShotExtras(slug, shotId, {
        addedCatalogIds: Array.isArray(body.addedCatalogIds) ? body.addedCatalogIds : undefined,
        excludedOptionIds: Array.isArray(body.excludedOptionIds) ? body.excludedOptionIds : undefined,
        sequenceOptionIds:
          body.sequenceOptionIds === null
            ? null
            : Array.isArray(body.sequenceOptionIds)
              ? body.sequenceOptionIds
              : undefined,
        updatedBy: actor,
      });
      if (typeof body.selectedOptionIdx === 'number') {
        await upsertStoryboardShotState(slug, shotId, {
          selectedOptionIdx: body.selectedOptionIdx,
          updatedBy: actor,
        });
      }
      const summary =
        typeof body.extraActionSummary === 'string' && body.extraActionSummary.trim()
          ? body.extraActionSummary.trim()
          : `Actualizó opciones de imagen en ${shotId}`;
      const logEntry = await logStoryboardActivity(slug, shotId, actor, 'options', summary);
      void notifyDavidOfExternalChange({
        actor,
        source: 'Storyboard Zinc Nacional',
        title: `75 Años Zinc Nacional · ${shotId}`,
        actionSummary: summary,
        url: `https://app.mangoamargo.mx/storyboard/${encodeURIComponent(slug)}`,
      });
      return NextResponse.json({ ok: true, shotId, extras: extrasRecord, logEntry });
    }

    // Handle Toma Text + Editor Graphics unified save
    if (body.textOverrides && typeof body.textOverrides === 'object') {
      const textRecord = await upsertStoryboardShotTextOverride(
        slug,
        shotId,
        body.textOverrides,
        actor
      );
      let editorNoteRecord = undefined;
      if (typeof body.editorNote === 'string') {
        editorNoteRecord = await upsertStoryboardEditorNote(slug, shotId, body.editorNote, actor);
      }
      const logEntry = await logStoryboardActivity(
        slug,
        shotId,
        actor,
        'text_edit',
        `Editó textos y gráficos en ${shotId}`
      );
      void notifyDavidOfExternalChange({
        actor,
        source: 'Storyboard Zinc Nacional',
        title: `75 Años Zinc Nacional · ${shotId}`,
        actionSummary: `Editó textos y gráficos en ${shotId}`,
        url: `https://app.mangoamargo.mx/storyboard/${encodeURIComponent(slug)}`,
      });
      return NextResponse.json({
        ok: true,
        shotId,
        textOverride: textRecord,
        editorNote: editorNoteRecord,
        logEntry,
      });
    }

    // Handle Editor / Graphics note update
    if (typeof body.editorNote === 'string') {
      const editorNoteRecord = await upsertStoryboardEditorNote(slug, shotId, body.editorNote, actor);
      const summary = editorNoteRecord
        ? `Actualizó nota para editor en ${shotId}: "${editorNoteRecord.note.slice(0, 140)}"`
        : `Limpió la nota para editor en ${shotId}`;
      const logEntry = await logStoryboardActivity(slug, shotId, actor, 'editor_note', summary);
      return NextResponse.json({ ok: true, shotId, editorNote: editorNoteRecord, logEntry });
    }

    const validStatus =
      body.approvalStatus === 'pending' ||
      body.approvalStatus === 'approved' ||
      body.approvalStatus === 'changes'
        ? body.approvalStatus
        : undefined;

    const record = await upsertStoryboardShotState(slug, shotId, {
      selectedOptionIdx:
        typeof body.selectedOptionIdx === 'number' ? body.selectedOptionIdx : undefined,
      approvalStatus: validStatus,
      updatedBy: actor,
    });

    // Write human-readable audit log entry
    let actionType = 'update';
    let summary = `Actualizó ${shotId}`;
    if (typeof body.selectedOptionIdx === 'number') {
      actionType = 'option';
      summary = `Cambió imagen de ${shotId} a "${body.optionLabel || `Opción ${body.selectedOptionIdx + 1}`}"`;
    } else if (validStatus) {
      actionType = 'approval';
      const targetName = shotId === '__GLOBAL__' ? 'Storyboard completo' : shotId;
      summary =
        validStatus === 'approved'
          ? `Aprobó ${targetName}`
          : validStatus === 'changes'
            ? `Marcó ${targetName} con ajuste`
            : `Dejó ${targetName} como pendiente`;
    }
    const logEntry = await logStoryboardActivity(slug, shotId, actor, actionType, summary);
    void notifyDavidOfExternalChange({
      actor,
      source: 'Storyboard Zinc Nacional',
      title: `75 Años Zinc Nacional · ${shotId === '__GLOBAL__' ? 'General' : shotId}`,
      actionSummary: summary,
      url: `https://app.mangoamargo.mx/storyboard/${encodeURIComponent(slug)}`,
    });

    return NextResponse.json({ ok: true, shotId, record, logEntry });
  } catch (err) {
    console.error('[storyboard PATCH]', err);
    return NextResponse.json({ error: 'No se pudo guardar' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  if (!ALLOWED_SLUGS.has(slug)) {
    return NextResponse.json({ error: 'Storyboard no encontrado' }, { status: 404 });
  }
  try {
    const body = (await req.json()) as {
      shotId?: string;
      authorName?: string;
      body?: string;
    };
    const shotId = String(body.shotId || '').trim();
    const text = String(body.body || '').trim();
    const rawAuthorName = String(body.authorName || 'Invitado').trim();
    const isAdminSession = await isStudioAuthenticated();
    const claimsAdminIdentity = /\b(david|mangoamargo|mango\s*amargo)\b/i.test(rawAuthorName);
    const authorName = claimsAdminIdentity && !isAdminSession ? 'Invitado' : rawAuthorName;
    if (!shotId || !text) {
      return NextResponse.json({ error: 'Falta shotId o comentario' }, { status: 400 });
    }
    const comment = await addStoryboardComment(slug, shotId, authorName, text);
    const targetName = shotId === '__GLOBAL__' ? 'General' : shotId;
    const logEntry = await logStoryboardActivity(
      slug,
      shotId,
      comment.authorName,
      'comment',
      `Comentó en ${targetName}: "${comment.body.slice(0, 140)}"`
    );
    void notifyDavidOfExternalChange({
      actor: comment.authorName,
      source: 'Storyboard Zinc Nacional',
      title: `75 Años Zinc Nacional · ${targetName}`,
      actionSummary: `Dejó un comentario en ${targetName}`,
      detailText: comment.body,
      url: `https://app.mangoamargo.mx/storyboard/${encodeURIComponent(slug)}`,
    });
    return NextResponse.json({ ok: true, comment, logEntry });
  } catch (err) {
    console.error('[storyboard POST]', err);
    return NextResponse.json({ error: 'No se pudo guardar comentario' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  if (!ALLOWED_SLUGS.has(slug)) {
    return NextResponse.json({ error: 'Storyboard no encontrado' }, { status: 404 });
  }
  try {
    // Full admin reset of test reviews/comments/activity from MANGOAMARGO Studio
    const resetMode = req.nextUrl.searchParams.get('reset');
    if (resetMode === 'all' || resetMode === 'reviews') {
      const authed = await isStudioAuthenticated();
      if (!authed) {
        return NextResponse.json({ error: 'Solo el administrador de Studio puede reiniciar' }, { status: 401 });
      }
      await resetStoryboardState(slug, resetMode === 'all');
      return NextResponse.json({ ok: true, reset: resetMode });
    }

    const commentId = req.nextUrl.searchParams.get('commentId') || '';
    const actor = req.nextUrl.searchParams.get('actor') || 'Usuario';
    const shotId = req.nextUrl.searchParams.get('shotId') || 'Toma';
    if (!commentId) {
      return NextResponse.json({ error: 'Falta commentId' }, { status: 400 });
    }
    await deleteStoryboardComment(slug, commentId);
    await logStoryboardActivity(slug, shotId, actor, 'delete_comment', `Eliminó un comentario en ${shotId}`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[storyboard DELETE]', err);
    return NextResponse.json({ error: 'No se pudo eliminar' }, { status: 500 });
  }
}
