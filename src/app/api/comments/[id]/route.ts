import { NextResponse } from 'next/server';
import { isStudioAuthenticated } from '@/lib/auth';
import { deleteComment, toggleCommentResolved, updateCommentBody } from '@/lib/db';
import { notifyDavidOfExternalChange } from '@/lib/notify-email';

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as {
    resolved?: boolean;
    resolved_by?: string;
    body?: string;
  };
  const isStudio = await isStudioAuthenticated();

  // Edit comment body text (Studio only)
  if (typeof body.body === 'string') {
    if (!isStudio) {
      return NextResponse.json({ error: 'Solo el equipo MANGOAMARGO puede editar comentarios' }, { status: 403 });
    }
    const clean = body.body.trim();
    if (!clean) {
      return NextResponse.json({ error: 'El comentario no puede quedar vacío' }, { status: 400 });
    }
    const updatedBody = await updateCommentBody(id, clean);
    if (!updatedBody) {
      return NextResponse.json({ error: 'Comentario no encontrado' }, { status: 404 });
    }
    if (typeof body.resolved !== 'boolean') {
      return NextResponse.json({ comment: updatedBody });
    }
  }

  if (typeof body.resolved !== 'boolean') {
    return NextResponse.json({ error: 'Campo resolved o body requerido' }, { status: 400 });
  }
  const actor = body.resolved_by?.trim() || (isStudio ? 'MANGOAMARGO' : 'Editor');
  const updated = await toggleCommentResolved(id, body.resolved, actor);
  if (!updated) {
    return NextResponse.json({ error: 'Comentario no encontrado' }, { status: 404 });
  }
  void notifyDavidOfExternalChange({
    actor,
    source: 'Mango Review',
    title: 'Estado de comentario actualizado',
    actionSummary: body.resolved
      ? 'Marcó un comentario como resuelto ✓'
      : 'Reabrió un comentario en revisión',
    url: 'https://app.mangoamargo.mx/studio',
  });
  return NextResponse.json({ comment: updated });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'Solo el equipo MANGOAMARGO puede eliminar comentarios' }, { status: 403 });
  }
  const { id } = await ctx.params;
  await deleteComment(id);
  return NextResponse.json({ ok: true });
}
