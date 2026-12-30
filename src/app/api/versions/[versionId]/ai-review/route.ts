import { NextResponse } from 'next/server';
import { isStudioAuthenticated } from '@/lib/auth';
import {
  createComment,
  deleteAllAiDraftsForVersion,
  getAssetWithVersions,
  getVersionById,
  listAiReviewRules,
  listCommentsByVersion,
  listRecentStudioCalibrationComments,
  publishAiDraftComment,
  publishAllAiDraftsForVersion,
} from '@/lib/db';
import { runGeminiMediaReview } from '@/lib/ai-review';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(req: Request, ctx: { params: Promise<{ versionId: string }> }) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json(
      { error: 'Solo el equipo MANGOAMARGO (Studio) puede ejecutar análisis con IA.' },
      { status: 403 }
    );
  }

  const { versionId } = await ctx.params;
  const version = await getVersionById(versionId);
  if (!version) {
    return NextResponse.json({ error: 'Versión no encontrada' }, { status: 404 });
  }
  const asset = await getAssetWithVersions({ id: version.asset_id });
  if (!asset) {
    return NextResponse.json({ error: 'Entrega no encontrada' }, { status: 404 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    scriptText?: string;
    focusAreas?: string[];
    customInstruction?: string;
    replaceExistingDrafts?: boolean;
  };

  try {
    const [rules, calibrationExamples] = await Promise.all([
      listAiReviewRules(asset.client_id || null),
      listRecentStudioCalibrationComments(asset.client_id || null, 12),
    ]);

    const result = await runGeminiMediaReview({
      asset,
      version,
      focusAreas: Array.isArray(body.focusAreas) ? body.focusAreas : [],
      scriptText: body.scriptText,
      customInstruction: body.customInstruction,
      rules,
      calibrationExamples,
    });

    if (body.replaceExistingDrafts !== false) {
      await deleteAllAiDraftsForVersion(versionId);
    }

    const severityPrefix: Record<string, string> = {
      alta: '[Prioridad alta] ',
      media: '',
      baja: '[Sugerencia] ',
    };

    for (const f of result.findings) {
      const prefix = severityPrefix[f.severity] || '';
      await createComment({
        version_id: versionId,
        author_name: 'Borrador IA · Gemini',
        author_role: 'studio',
        body: `${prefix}${f.comment}`,
        timestamp_sec: f.timestamp_sec,
        page_number: f.page_number ?? null,
        is_ai_draft: true,
        ai_category: f.category,
      });
    }

    const comments = await listCommentsByVersion(versionId, { includeAiDrafts: true });
    return NextResponse.json({
      summary: result.summary,
      model: result.model,
      findingsCount: result.findings.length,
      rulesUsedCount: rules.length,
      examplesUsedCount: calibrationExamples.length,
      comments,
    });
  } catch (err) {
    console.error('[AI REVIEW POST]', err);
    const message =
      err instanceof Error ? err.message : 'Error inesperado al analizar el archivo con Gemini.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request, ctx: { params: Promise<{ versionId: string }> }) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }

  const { versionId } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as {
    action?: 'publish' | 'publish_all';
    commentId?: string;
    body?: string;
    authorName?: string;
  };

  if (body.action === 'publish_all') {
    const count = await publishAllAiDraftsForVersion(
      versionId,
      body.authorName || 'David (MANGOAMARGO)'
    );
    const comments = await listCommentsByVersion(versionId, { includeAiDrafts: true });
    return NextResponse.json({ publishedCount: count, comments });
  }

  if (body.action === 'publish' && body.commentId) {
    const ok = await publishAiDraftComment(body.commentId, {
      body: body.body,
      authorName: body.authorName || 'David (MANGOAMARGO)',
    });
    if (!ok) {
      return NextResponse.json({ error: 'Borrador no encontrado' }, { status: 404 });
    }
    const comments = await listCommentsByVersion(versionId, { includeAiDrafts: true });
    return NextResponse.json({ ok: true, comments });
  }

  return NextResponse.json({ error: 'Acción inválida' }, { status: 400 });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ versionId: string }> }) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }
  const { versionId } = await ctx.params;
  const deletedCount = await deleteAllAiDraftsForVersion(versionId);
  const comments = await listCommentsByVersion(versionId, { includeAiDrafts: true });
  return NextResponse.json({ deletedCount, comments });
}
