import { NextResponse } from 'next/server';
import { isStudioAuthenticated } from '@/lib/auth';
import { deleteAiReviewRule } from '@/lib/db';

export const runtime = 'nodejs';

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }
  const { id } = await ctx.params;
  await deleteAiReviewRule(id);
  return NextResponse.json({ ok: true });
}
