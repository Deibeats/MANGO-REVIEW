import { NextRequest, NextResponse } from 'next/server';
import {
  getCatalogOverrides,
  getCatalogShotMeta,
  getCatalogShotTags,
  resetCatalogOverrides,
  upsertCatalogOverride,
  upsertCatalogShotMeta,
  upsertCatalogShotTag,
  type CatalogShotMetaRecord,
} from '@/lib/db';

const ALLOWED_SLUGS = new Set(['zinc-nacional', 'red-ambiental', 'calidra']);

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  if (!ALLOWED_SLUGS.has(slug)) {
    return NextResponse.json({ error: 'Catálogo no encontrado' }, { status: 404 });
  }
  try {
    const [overrides, shotTags, shotMeta] = await Promise.all([
      getCatalogOverrides(slug),
      getCatalogShotTags(slug),
      getCatalogShotMeta(slug),
    ]);
    return NextResponse.json({ synced: true, overrides, shotTags, shotMeta });
  } catch (err) {
    console.error('[catalog overrides GET]', err);
    return NextResponse.json(
      { synced: false, overrides: {}, shotTags: {}, shotMeta: {} },
      { status: 200 }
    );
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
      shotMeta?: CatalogShotMetaRecord | null;
    };

    if (body.shotKey && typeof body.shotKey === 'string' && 'shotMeta' in body) {
      const m = body.shotMeta;
      const sanitized: CatalogShotMetaRecord | null = m
        ? {
            ...(typeof m.targetSectionId === 'string' && m.targetSectionId.trim()
              ? { targetSectionId: m.targetSectionId.trim().slice(0, 120) }
              : {}),
            ...(typeof m.environment === 'string' && m.environment.trim()
              ? { environment: m.environment.trim().slice(0, 32) }
              : {}),
            ...(typeof m.lighting === 'string' && m.lighting.trim()
              ? { lighting: m.lighting.trim().slice(0, 48) }
              : {}),
            ...(Array.isArray(m.tags)
              ? {
                  tags: m.tags
                    .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
                    .map((t) => t.trim().slice(0, 48))
                    .slice(0, 20),
                }
              : {}),
            ...(typeof m.subfolder === 'string' && m.subfolder.trim()
              ? { subfolder: m.subfolder.trim().slice(0, 320) }
              : {}),
            ...(typeof m.driveUrl === 'string' && m.driveUrl.trim()
              ? { driveUrl: m.driveUrl.trim().slice(0, 500) }
              : {}),
            ...(m.hidden === true ? { hidden: true } : {}),
            ...(m.doNotUse === true ? { doNotUse: true } : {}),
            ...(typeof m.doNotUseBy === 'string' && m.doNotUseBy.trim()
              ? { doNotUseBy: m.doNotUseBy.trim().slice(0, 80) }
              : {}),
          }
        : null;
      await upsertCatalogShotMeta(slug, body.shotKey, sanitized);
      return NextResponse.json({ synced: true, ok: true });
    }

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
