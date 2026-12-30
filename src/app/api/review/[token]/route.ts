import { NextResponse } from 'next/server';
import {
  isShareUnlocked,
  isStudioAuthenticated,
  setShareUnlockedCookie,
  verifyPassword,
} from '@/lib/auth';
import { getAssetWithVersions, getProjectById, updateAssetStatus } from '@/lib/db';
import { notifyDavidOfExternalChange } from '@/lib/notify-email';
import type { AssetStatus } from '@/lib/types';

export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const asset = await getAssetWithVersions({ shareToken: token });
  if (!asset) {
    return NextResponse.json({ error: 'Enlace de revisión no encontrado' }, { status: 404 });
  }

  const isStudio = await isStudioAuthenticated();
  const unlocked = !asset.has_password || (await isShareUnlocked(token));

  if (!unlocked) {
    return NextResponse.json({
      locked: true,
      asset: {
        id: asset.id,
        title: asset.title,
        client_name: asset.client_name,
        client_color: asset.client_color,
        project_name: asset.project_name,
        media_type: asset.media_type,
        has_password: true,
      },
      isStudio,
    });
  }

  const { password_hash: _ph, ...safe } = asset;
  return NextResponse.json({
    locked: false,
    asset: safe,
    isStudio,
  });
}

export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const asset = await getAssetWithVersions({ shareToken: token });
  if (!asset) {
    return NextResponse.json({ error: 'Enlace no encontrado' }, { status: 404 });
  }

  const body = (await req.json().catch(() => ({}))) as { password?: string };
  if (!asset.password_hash) {
    await setShareUnlockedCookie(token);
    return NextResponse.json({ ok: true });
  }

  if (!body.password || !verifyPassword(body.password.trim(), asset.password_hash)) {
    return NextResponse.json({ error: 'Contraseña incorrecta' }, { status: 401 });
  }

  await setShareUnlockedCookie(token);
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const asset = await getAssetWithVersions({ shareToken: token });
  if (!asset) {
    return NextResponse.json({ error: 'Enlace no encontrado' }, { status: 404 });
  }

  const unlocked = !asset.has_password || (await isShareUnlocked(token));
  if (!unlocked) {
    return NextResponse.json({ error: 'Bloqueado por contraseña' }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    status?: AssetStatus;
    author_name?: string;
  };
  const allowed: AssetStatus[] = ['in_review', 'changes_requested', 'approved'];
  if (!body.status || !allowed.includes(body.status)) {
    return NextResponse.json({ error: 'Estado inválido' }, { status: 400 });
  }
  const actor = body.author_name?.trim() || 'Revisor';
  const updated = await updateAssetStatus(asset.id, body.status, actor);
  const project = await getProjectById(asset.project_id);
  const statusLabels: Record<AssetStatus, string> = {
    approved: 'Aprobó la entrega ✓',
    changes_requested: 'Marcó la entrega como "Requiere cambios"',
    in_review: 'Dejó la entrega "En revisión"',
  };
  void notifyDavidOfExternalChange({
    actor,
    source: 'Mango Review',
    title: `${asset.title}${project?.name ? ` · ${project.name}` : ''}`,
    actionSummary: statusLabels[body.status],
    url: `https://app.mangoamargo.mx/review/${encodeURIComponent(token)}`,
  });
  return NextResponse.json({ asset: updated, project_name: project?.name });
}
