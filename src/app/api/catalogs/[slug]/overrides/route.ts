import { NextRequest, NextResponse } from 'next/server';
import {
  getCatalogOverrides,
  getCatalogShotTags,
  resetCatalogOverrides,
  upsertCatalogOverride,
  upsertCatalogShotTag,
} from '@/lib/db';

const ALLOWED_SLUGS = new Set(['zinc-nacional', 'red-ambiental']);

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  if (!ALLOWED_SLUGS.has(slug)) {
    return NextResponse.json({ error: 'Catálogo no encontrado' }, { status: 404 });
  }
  try {
    const [overrides, shotTags] = await Promise.all([
      getCatalogOverrides(slug),
      getCatalogShotTags(slug),
    ]);
    return NextResponse.json({ synced: true, overrides, shotTags });
  } catch (err) {
    console.error('[catalog overrides GET]', err);
    return NextResponse.json({ synced: false, overrides: {}, shotTags: {} }, { status: 200 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  if (!ALLOWED_SLUGS.has(slug)) {
    return NextResponse.json({ error: 'Catálogo no encontrado' }, { status: 404 });
  }
  try {
    const body = (await req.json()) as {
      sectionId?: string;
      customTitle?: string | null;
      shotKey?: string;
      shotType?: string | null;
    };

    if (body.shotKey && typeof body.shotKey === 'string') {
      const cleanType = typeof body.shotType === 'string' ? body.shotType.slice(0, 40) : null;
      await upsertCatalogShotTag(slug, body.shotKey, cleanType);
      return NextResponse.json({ synced: true, ok: true });
    }

    if (!body.sectionId || typeof body.sectionId !== 'string') {
      return NextResponse.json({ error: 'sectionId o shotKey requerido' }, { status: 400 });
    }
    const cleanTitle =
      typeof body.customTitle === 'string' ? body.customTitle.slice(0, 160) : null;
    await upsertCatalogOverride(slug, body.sectionId, cleanTitle);
    return NextResponse.json({ synced: true, ok: true });
  } catch (err) {
    console.error('[catalog overrides PATCH]', err);
    return NextResponse.json({ synced: false, ok: false }, { status: 200 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  if (!ALLOWED_SLUGS.has(slug)) {
    return NextResponse.json({ error: 'Catálogo no encontrado' }, { status: 404 });
  }
  try {
    await resetCatalogOverrides(slug);
    return NextResponse.json({ synced: true, ok: true });
  } catch (err) {
    console.error('[catalog overrides DELETE]', err);
    return NextResponse.json({ synced: false, ok: false }, { status: 200 });
  }
}
