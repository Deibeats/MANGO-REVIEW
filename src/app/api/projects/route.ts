import { NextResponse } from 'next/server';
import { isStudioAuthenticated } from '@/lib/auth';
import { createProject, listProjects } from '@/lib/db';

export async function GET(req: Request) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const clientId = searchParams.get('clientId') || undefined;
  return NextResponse.json({ projects: await listProjects(clientId) });
}

export async function POST(req: Request) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    client_id?: string;
    name?: string;
    description?: string;
    password?: string;
    allow_download?: boolean;
  };
  if (!body.client_id || !body.name?.trim()) {
    return NextResponse.json({ error: 'Cliente y nombre del proyecto son obligatorios' }, { status: 400 });
  }
  const project = await createProject({
    client_id: body.client_id,
    name: body.name,
    description: body.description,
    password: body.password,
    allow_download: body.allow_download,
  });
  return NextResponse.json({ project }, { status: 201 });
}
