import { NextResponse } from 'next/server';
import { isStudioAuthenticated } from '@/lib/auth';
import { createProject, listProjects } from '@/lib/db';

export async function GET(req: Request) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(req.url);
    const clientId = searchParams.get('clientId') || undefined;
    return NextResponse.json({ projects: await listProjects(clientId) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error cargando proyectos';
    return NextResponse.json({ error: msg, projects: [] }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  try {
    const body = (await req.json().catch(() => ({}))) as {
      client_id?: string;
      name?: string;
      description?: string;
      password?: string;
      allow_download?: boolean;
    };
    if (!body.client_id || !body.name?.trim() || !body.description?.trim()) {
      return NextResponse.json(
        { error: 'Cliente, nombre y descripción del proyecto son obligatorios' },
        { status: 400 }
      );
    }
    const project = await createProject({
      client_id: body.client_id,
      name: body.name,
      description: body.description,
      password: body.password,
      allow_download: body.allow_download,
    });
    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error creando proyecto';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
