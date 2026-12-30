import { NextResponse } from 'next/server';
import { isStudioAuthenticated } from '@/lib/auth';
import { createAiReviewRule, listAiReviewRules } from '@/lib/db';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const clientId = searchParams.get('clientId') || null;
  const rules = await listAiReviewRules(clientId);
  return NextResponse.json({
    rules,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim()),
  });
}

export async function POST(req: Request) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    client_id?: string | null;
    category?: string;
    rule_text?: string;
    source_comment_id?: string | null;
    created_by?: string;
  };

  if (!body.rule_text?.trim() || body.rule_text.trim().length < 4) {
    return NextResponse.json(
      { error: 'Escribe una regla o criterio claro (mínimo 4 caracteres).' },
      { status: 400 }
    );
  }

  const rule = await createAiReviewRule({
    client_id: body.client_id ?? null,
    category: body.category || 'General',
    rule_text: body.rule_text.trim(),
    source_comment_id: body.source_comment_id ?? null,
    created_by: body.created_by || 'David (MANGOAMARGO)',
  });

  return NextResponse.json({ rule }, { status: 201 });
}
