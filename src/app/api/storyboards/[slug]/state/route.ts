import { NextRequest, NextResponse } from 'next/server';
import {
  addStoryboardComment,
  deleteStoryboardComment,
  getStoryboardState,
  upsertStoryboardShotState,
  type StoryboardApprovalStatus,
} from '@/lib/db';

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
    return NextResponse.json({ shots: {}, comments: {}, offline: true }, { status: 200 });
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
      approvalStatus?: StoryboardApprovalStatus;
      updatedBy?: string | null;
    };
    const shotId = String(body.shotId || '').trim();
    if (!shotId || shotId.length > 40) {
      return NextResponse.json({ error: 'shotId inválido' }, { status: 400 });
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
      updatedBy: typeof body.updatedBy === 'string' ? body.updatedBy.trim().slice(0, 80) : undefined,
    });
    return NextResponse.json({ ok: true, shotId, record });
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
    const authorName = String(body.authorName || 'Cliente').trim();
    if (!shotId || !text) {
      return NextResponse.json({ error: 'Falta shotId o comentario' }, { status: 400 });
    }
    const comment = await addStoryboardComment(slug, shotId, authorName, text);
    return NextResponse.json({ ok: true, comment });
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
    const commentId = req.nextUrl.searchParams.get('commentId') || '';
    if (!commentId) {
      return NextResponse.json({ error: 'Falta commentId' }, { status: 400 });
    }
    await deleteStoryboardComment(slug, commentId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[storyboard DELETE]', err);
    return NextResponse.json({ error: 'No se pudo eliminar comentario' }, { status: 500 });
  }
}
