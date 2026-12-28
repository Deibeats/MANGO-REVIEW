import { NextResponse } from 'next/server';
import { isStudioAuthenticated } from '@/lib/auth';
import { createClient, listClients } from '@/lib/db';

export async function GET() {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  try {
    return NextResponse.json({ clients: await listClients() });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error conectando a la base de datos';
    return NextResponse.json({ error: msg, clients: [] }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  try {
    const body = (await req.json().catch(() => ({}))) as {
      name?: string;
      color?: string;
      notes?: string;
    };
    if (!body.name?.trim()) {
      return NextResponse.json({ error: 'El nombre del cliente es obligatorio' }, { status: 400 });
    }
    const client = await createClient({
      name: body.name,
      color: body.color,
      notes: body.notes,
    });
    return NextResponse.json({ client }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error creando cliente';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
