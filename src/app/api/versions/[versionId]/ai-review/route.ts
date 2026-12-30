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
      { error: 'Solo el equipo MANGOAMARGO (Studio) puede ejecutar Director QC.' },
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

  // Stream NDJSON progress events + periodic keepalive heartbeats so Vercel/browsers NEVER stall silently!
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: Record<string, unknown>) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
        } catch {
          // client disconnected
        }
      };

      const heartbeat = setInterval(() => {
        send({ type: 'ping', ts: Date.now() });
      }, 4000);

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
          onProgress: (prog) => send({ type: 'progress', ...prog }),
        });

        send({
          type: 'progress',
          phase: 'saving',
          step: 5,
          totalSteps: 5,
          label: 'Guardando borradores privados con timecode',
          detail: `${result.findings.length} hallazgo(s) detectados…`,
          percent: 94,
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
            author_name: 'Director QC · Borrador',
            author_role: 'studio',
            body: `${prefix}${f.comment}`,
            timestamp_sec: f.timestamp_sec,
            page_number: f.page_number ?? null,
            is_ai_draft: true,
            ai_category: f.category,
          });
        }

        const comments = await listCommentsByVersion(versionId, { includeAiDrafts: true });
        send({
          type: 'done',
          summary: result.summary,
          model: result.model,
          findingsCount: result.findings.length,
          rulesUsedCount: rules.length,
          examplesUsedCount: calibrationExamples.length,
          comments,
        });
      } catch (err) {
        console.error('[AI REVIEW POST]', err);
        const rawMsg =
          err instanceof Error ? err.message : 'Error inesperado al analizar el archivo con Gemini.';
        send({ type: 'error', error: rawMsg });
      } finally {
        clearInterval(heartbeat);
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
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
