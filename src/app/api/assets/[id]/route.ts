import { NextResponse } from 'next/server';
import { isStudioAuthenticated } from '@/lib/auth';
import {
  deleteAsset,
  getAssetWithVersions,
  updateAssetSettings,
  updateAssetStatus,
} from '@/lib/db';
import type { AssetStatus } from '@/lib/types';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  const { id } = await ctx.params;
  const asset = await getAssetWithVersions({ id });
  if (!asset) {
    return NextResponse.json({ error: 'Archivo no encontrado' }, { status: 404 });
  }
  const { password_hash: _ph, ...safe } = asset;
  return NextResponse.json({ asset: safe });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as {
    title?: string;
    password?: string | null;
    allow_download?: boolean;
    status?: AssetStatus;
    updated_by?: string;
  };

  let asset = await getAssetWithVersions({ id });
  if (!asset) {
    return NextResponse.json({ error: 'Archivo no encontrado' }, { status: 404 });
  }

  if (body.status) {
    await updateAssetStatus(id, body.status, body.updated_by || 'MANGOAMARGO');
  }
  if (
    body.title !== undefined ||
    body.password !== undefined ||
    body.allow_download !== undefined
  ) {
    await updateAssetSettings(id, {
      title: body.title,
      password: body.password,
      allow_download: body.allow_download,
    });
  }

  asset = (await getAssetWithVersions({ id }))!;
  const { password_hash: _ph, ...safe } = asset;
  return NextResponse.json({ asset: safe });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isStudioAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  const { id } = await ctx.params;
  await deleteAsset(id);
  return NextResponse.json({ ok: true });
}
