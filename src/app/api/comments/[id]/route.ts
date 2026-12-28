import { NextResponse } from 'next/server';
import { isStudioAuthenticated } from '@/lib/auth';
import { deleteComment, toggleCommentResolved } from '@/lib/db';

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as {
    resolved?: boolean;
    resolved_by?: string;
  };
  if (typeof body.resolved !== 'boolean') {
    return NextResponse.json({ error: 'Campo resolved requerido' }, { status: 400 });
  }
  const isStudio = await isStudioAuthenticated();
  const actor = body.resolved_by?.trim() || (isStudio ? 'MANGOAMARGO' : 'Editor');
  const updated = await toggleCommentResolved(id, body.resolved, actor);
  if (!updated) {
    return NextResponse.json({ error: 'Comentario no encontrado' }, { status: 404 });
  }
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
