import { NextResponse } from 'next/server';
import {
  isShareUnlocked,
  isStudioAuthenticated,
  setShareUnlockedCookie,
  verifyPassword,
} from '@/lib/auth';
import { getProjectByShareToken, listAssetsByProject } from '@/lib/db';

export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const project = await getProjectByShareToken(token);
  if (!project) {
    return NextResponse.json({ error: 'Proyecto no encontrado' }, { status: 404 });
  }

  const isStudio = await isStudioAuthenticated();
  const unlocked = !project.has_password || (await isShareUnlocked(`proj_${token}`));

  if (!unlocked) {
    return NextResponse.json({
      locked: true,
      project: {
        id: project.id,
        name: project.name,
        client_name: project.client_name,
        client_color: project.client_color,
        has_password: true,
      },
      isStudio,
    });
  }

  const { password_hash: _ph, ...safeProject } = project;
  const assets = await listAssetsByProject(project.id);
  return NextResponse.json({
    locked: false,
    project: safeProject,
    assets,
    isStudio,
  });
}

export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const project = await getProjectByShareToken(token);
  if (!project) {
    return NextResponse.json({ error: 'Proyecto no encontrado' }, { status: 404 });
  }
  const body = (await req.json().catch(() => ({}))) as { password?: string };
  if (!project.password_hash) {
    await setShareUnlockedCookie(`proj_${token}`);
    return NextResponse.json({ ok: true });
  }
  if (!body.password || !verifyPassword(body.password.trim(), project.password_hash)) {
    return NextResponse.json({ error: 'Contraseña incorrecta' }, { status: 401 });
  }
  await setShareUnlockedCookie(`proj_${token}`);
  return NextResponse.json({ ok: true });
}
