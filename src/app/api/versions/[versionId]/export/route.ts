import { NextResponse } from 'next/server';
import { getAssetWithVersions, getVersionById, listCommentsByVersion } from '@/lib/db';
import { generatePremiereEdl, generatePremiereMarkersCsv } from '@/lib/premiere-export';

export async function GET(req: Request, ctx: { params: Promise<{ versionId: string }> }) {
  const { versionId } = await ctx.params;
  const version = await getVersionById(versionId);
  if (!version) {
    return NextResponse.json({ error: 'Versión no encontrada' }, { status: 404 });
  }
  const asset = await getAssetWithVersions({ id: version.asset_id });
  const { searchParams } = new URL(req.url);
  const format = (searchParams.get('format') || 'csv').toLowerCase();
  const fps = Math.max(1, Math.min(120, Number(searchParams.get('fps') || version.fps || 24)));
  const includeResolved = searchParams.get('includeResolved') === 'true';

  const comments = await listCommentsByVersion(versionId);
  const safeBase = (asset?.title || 'video')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_');

  if (format === 'edl') {
    const edl = generatePremiereEdl(`${safeBase}_${version.label}`, comments, fps, includeResolved);
    return new NextResponse(edl, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Disposition': `attachment; filename="${safeBase}_${version.label}_markers.edl"`,
      },
    });
  }

  const csv = generatePremiereMarkersCsv(comments, fps, includeResolved);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${safeBase}_${version.label}_PremiereMarkers.csv"`,
    },
  });
}
