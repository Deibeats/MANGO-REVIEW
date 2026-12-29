import {
  CLIENT_VALIDATIONS,
  SHOOT_DAYS,
  STORYBOARD_META,
  STORYBOARD_SCENES,
  STORYBOARD_SHOTS,
  type SceneThemeId,
  type ShotVisualOption,
  type StoryboardShot,
} from './zinc-nacional-75-data';

export interface EscaletaExportShotData {
  shot: StoryboardShot;
  activePlanos: ShotVisualOption[];
  editorNote: string;
  approvalStatus: 'pending' | 'approved' | 'changes';
  commentsText: string;
}

const SCENE_EXCEL_COLORS: Record<
  SceneThemeId,
  { fill: string; accent: string; text: string }
> = {
  amber: { fill: 'FFFEF3C7', accent: 'FFD97706', text: 'FF78350F' },
  coral: { fill: 'FFFFE4E0', accent: 'FFFF6F57', text: 'FF7F1D1D' },
  sky: { fill: 'FFE0F2FE', accent: 'FF0284C7', text: 'FF0C4A6E' },
  emerald: { fill: 'FFD1FAE5', accent: 'FF059669', text: 'FF064E3B' },
  violet: { fill: 'FFEDE9FE', accent: 'FF7C3AED', text: 'FF4C1D95' },
  gold: { fill: 'FFFEF9C3', accent: 'FFCA8A04', text: 'FF713F12' },
};

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const iw = img.naturalWidth || img.width || 16;
  const ih = img.naturalHeight || img.height || 9;
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawBadge(ctx: CanvasRenderingContext2D, text: string, x: number, y: number) {
  ctx.save();
  ctx.font = 'bold 11px Poppins, Arial, sans-serif';
  const metrics = ctx.measureText(text);
  const padX = 6;
  const w = Math.max(18, metrics.width + padX * 2);
  const h = 18;
  ctx.fillStyle = 'rgba(11, 13, 20, 0.85)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#FFC557';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX, y + h / 2 + 0.5);
  ctx.restore();
}

async function composeThumbnailJpeg(planos: ShotVisualOption[]): Promise<ArrayBuffer | null> {
  const validPlanos = planos.slice(0, 3);
  if (validPlanos.length === 0) return null;

  const loaded = await Promise.all(validPlanos.map((p) => loadHtmlImage(p.src)));
  if (!loaded.some(Boolean)) return null;

  const W = 320;
  const H = 180;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0B0D14';
  ctx.fillRect(0, 0, W, H);

  if (validPlanos.length === 1) {
    if (loaded[0]) drawCoverImage(ctx, loaded[0], 0, 0, W, H);
  } else if (validPlanos.length === 2) {
    const gap = 3;
    const halfW = (W - gap) / 2;
    if (loaded[0]) drawCoverImage(ctx, loaded[0], 0, 0, halfW, H);
    if (loaded[1]) drawCoverImage(ctx, loaded[1], halfW + gap, 0, halfW, H);
    drawBadge(ctx, '1', 6, H - 24);
    drawBadge(ctx, '2', halfW + gap + 6, H - 24);
  } else {
    // 3-plano Cinema layout: Hero 1 on top + 2 & 3 below
    const gap = 3;
    const topH = 96;
    const botY = topH + gap;
    const botH = H - botY;
    const halfW = (W - gap) / 2;
    if (loaded[0]) drawCoverImage(ctx, loaded[0], 0, 0, W, topH);
    if (loaded[1]) drawCoverImage(ctx, loaded[1], 0, botY, halfW, botH);
    if (loaded[2]) drawCoverImage(ctx, loaded[2], halfW + gap, botY, halfW, botH);
    drawBadge(ctx, '1', 6, topH - 22);
    drawBadge(ctx, '2', 6, H - 22);
    drawBadge(ctx, '3', halfW + gap + 6, H - 22);
  }

  return new Promise<ArrayBuffer | null>((resolve) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          resolve(null);
          return;
        }
        blob.arrayBuffer().then(resolve).catch(() => resolve(null));
      },
      'image/jpeg',
      0.85
    );
  });
}

function estimateLines(text: string, charsPerLine: number): number {
  if (!text) return 1;
  return text
    .split(/\r?\n/)
    .reduce((acc, line) => acc + Math.max(1, Math.ceil(line.length / charsPerLine)), 0);
}

export async function exportStyledEscaletaXlsx(items: EscaletaExportShotData[]): Promise<void> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'MANGOAMARGO';
  wb.created = new Date();

  const ws = wb.addWorksheet('Escaleta 75 Años', {
    views: [{ state: 'frozen', ySplit: 5, showGridLines: true }],
    pageSetup: {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.35, right: 0.35, top: 0.45, bottom: 0.45, header: 0.2, footer: 0.2 },
    },
  });

  ws.columns = [
    { key: 'toma', width: 15 },
    { key: 'frame', width: 32 },
    { key: 'titulo', width: 28 },
    { key: 'guion', width: 38 },
    { key: 'accion', width: 42 },
    { key: 'locacion', width: 26 },
    { key: 'editor', width: 36 },
    { key: 'estado', width: 18 },
    { key: 'comentarios', width: 28 },
  ];

  // Branded Title Banner (Rows 1–3)
  ws.mergeCells('A1:I1');
  const r1 = ws.getRow(1);
  r1.height = 34;
  const c1 = ws.getCell('A1');
  c1.value = `MANGOAMARGO  ×  ZINC NACIONAL   —   ESCALETA DE PRODUCCIÓN (${STORYBOARD_META.heroMainTitle.toUpperCase()})`;
  c1.font = { name: 'Poppins', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF111428' } };
  c1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  ws.mergeCells('A2:I2');
  const r2 = ws.getRow(2);
  r2.height = 22;
  const c2 = ws.getCell('A2');
  c2.value = `${STORYBOARD_META.proposalName} ✓   ·   ${STORYBOARD_META.estimatedDuration}   ·   6 Escenas / ${STORYBOARD_SHOTS.length} Tomas   ·   Balance: ${STORYBOARD_META.balanceLabel}   ·   ${STORYBOARD_META.formatLabel}`;
  c2.font = { name: 'Poppins', size: 10, bold: true, color: { argb: 'FFFFC557' } };
  c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B1F3B' } };
  c2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  ws.mergeCells('A3:I3');
  const r3 = ws.getRow(3);
  r3.height = 19;
  const c3 = ws.getCell('A3');
  c3.value = `🔒 ${STORYBOARD_META.privacyNotice}`;
  c3.font = { name: 'Poppins', size: 8.5, italic: true, color: { argb: 'FFCBD5E1' } };
  c3.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0E1120' } };
  c3.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  ws.getRow(4).height = 8;

  // Table Headers (Row 5)
  const headers = [
    'TOMA / TC',
    'FRAME VISUAL',
    'TÍTULO Y REFERENCIA',
    'GUION / VOZ',
    'ACCIÓN Y ENCUADRE',
    'LOCACIÓN',
    'GRÁFICOS / EDITOR',
    'TIPO / ESTADO',
    'COMENTARIOS',
  ];
  const headerRow = ws.getRow(5);
  headerRow.height = 28;
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: 'Poppins', size: 9.5, bold: true, color: { argb: 'FFFFC557' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF111428' } };
    cell.alignment = { vertical: 'middle', horizontal: i === 0 || i === 1 || i === 7 ? 'center' : 'left', wrapText: true };
    cell.border = {
      bottom: { style: 'medium', color: { argb: 'FFFF6F57' } },
      right: { style: 'thin', color: { argb: 'FF2A2F56' } },
    };
  });

  // Pre-compose thumbnails in parallel for speed
  const thumbBuffers = await Promise.all(items.map((it) => composeThumbnailJpeg(it.activePlanos)));
  const itemByShotId = new Map<string, { item: EscaletaExportShotData; thumb: ArrayBuffer | null }>();
  items.forEach((item, idx) => itemByShotId.set(item.shot.id, { item, thumb: thumbBuffers[idx] }));

  let currentRow = 6;
  let zebra = 0;

  for (const scene of STORYBOARD_SCENES) {
    const sceneItems = STORYBOARD_SHOTS.filter((s) => s.sceneId === scene.id)
      .map((s) => itemByShotId.get(s.id))
      .filter((x): x is { item: EscaletaExportShotData; thumb: ArrayBuffer | null } => Boolean(x));
    if (sceneItems.length === 0) continue;

    const palette = SCENE_EXCEL_COLORS[scene.theme];

    // Scene Divider Header Row
    ws.mergeCells(currentRow, 1, currentRow, 9);
    const scRow = ws.getRow(currentRow);
    const scText = `${scene.number.toUpperCase()}  ·  ${scene.chapterName.toUpperCase()}  (${scene.shotsRange} · ${scene.timeRange} · ${scene.speakerSubtitle})\nGuion: ${scene.exactScript}\nObs. generales: ${scene.sceneObservations}`;
    const scCell = scRow.getCell(1);
    scCell.value = scText;
    scCell.font = { name: 'Poppins', size: 9.5, bold: true, color: { argb: palette.text } };
    scCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: palette.fill } };
    scCell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true, indent: 1 };
    scCell.border = {
      top: { style: 'medium', color: { argb: palette.accent } },
      bottom: { style: 'thin', color: { argb: palette.accent } },
      left: { style: 'thick', color: { argb: palette.accent } },
      right: { style: 'thin', color: { argb: palette.accent } },
    };
    const scLines = estimateLines(scText, 165);
    scRow.height = Math.max(46, scLines * 14.5 + 14);
    currentRow++;

    // Shot rows inside this Scene
    for (const { item, thumb } of sceneItems) {
      const { shot, activePlanos, editorNote, approvalStatus, commentsText } = item;
      const row = ws.getRow(currentRow);
      const isAlt = zebra % 2 === 1;
      zebra++;
      const baseFill = isAlt ? 'FFF8FAFC' : 'FFFFFFFF';

      const refLabels =
        activePlanos.length > 1
          ? `Secuencia (${activePlanos.length} planos):\n` +
            activePlanos.map((p, i) => `${i + 1}. ${p.label}`).join('\n')
          : activePlanos[0]?.label || '';

      const scriptDisplay =
        activePlanos.length > 1 && shot.scriptBeats && shot.scriptBeats.length > 1
          ? shot.scriptBeats.map((b, i) => `[${i + 1}] ${b}`).join('\n')
          : shot.scriptLine;

      const statusLabel =
        approvalStatus === 'approved'
          ? '✓ Aprobada'
          : approvalStatus === 'changes'
            ? '✎ Con ajuste'
            : 'Pendiente';

      const values = [
        `${shot.id}\n${shot.timecode}\n(${shot.durationSec}s)`,
        '', // Embedded thumbnail image goes here
        `${shot.title}\n\n${refLabels}`,
        scriptDisplay,
        shot.visualAction,
        shot.locationName,
        editorNote || '—',
        `${shot.visualRole}\n\n${statusLabel}`,
        commentsText || '—',
      ];

      values.forEach((val, idx) => {
        const cell = row.getCell(idx + 1);
        cell.value = val;
        cell.font = {
          name: 'Poppins',
          size: idx === 0 ? 10 : 9.5,
          bold: idx === 0 || idx === 7,
          italic: idx === 3,
          color: {
            argb:
              idx === 0
                ? 'FF111428'
                : idx === 3
                  ? 'FF78350F'
                  : idx === 6
                    ? 'FF4C1D95'
                    : idx === 7 && approvalStatus === 'approved'
                      ? 'FF065F46'
                      : idx === 7 && approvalStatus === 'changes'
                        ? 'FF92400E'
                        : 'FF1E293B',
          },
        };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: {
            argb:
              idx === 1
                ? 'FF0E1018'
                : idx === 3
                  ? 'FFFFFBEB'
                  : idx === 6
                    ? 'FFF5F3FF'
                    : idx === 7 && approvalStatus === 'approved'
                      ? 'FFECFDF5'
                      : idx === 7 && approvalStatus === 'changes'
                        ? 'FFFEF3C7'
                        : baseFill,
          },
        };
        cell.alignment = {
          vertical: 'middle',
          horizontal: idx === 0 || idx === 1 || idx === 7 ? 'center' : 'left',
          wrapText: true,
        };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        };
      });

      // Calculate generous row height so neither image nor any text is ever cut off
      const maxLines = Math.max(
        estimateLines(values[2], 24),
        estimateLines(values[3], 33),
        estimateLines(values[4], 37),
        estimateLines(values[5], 22),
        estimateLines(values[6], 31),
        estimateLines(values[8], 24)
      );
      row.height = Math.max(102, maxLines * 14.8 + 20);

      // Anchor embedded 16:9 thumbnail cleanly inside Column B
      if (thumb) {
        const imgId = wb.addImage({
          buffer: thumb,
          extension: 'jpeg',
        });
        ws.addImage(imgId, {
          tl: { col: 1.05, row: currentRow - 1 + 0.08 } as unknown as { col: number; row: number },
          ext: { width: 208, height: 117 },
          editAs: 'oneCell',
        });
      }

      currentRow++;
    }
  }

  // ==================== SHEET 2: PLAN DE RODAJE (4+1 DÍAS) ====================
  const wsPlan = wb.addWorksheet('Plan de Rodaje 4+1', {
    views: [{ state: 'frozen', ySplit: 3, showGridLines: true }],
    pageSetup: {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  wsPlan.columns = [
    { key: 'dia', width: 18 },
    { key: 'horario', width: 18 },
    { key: 'zona', width: 32 },
    { key: 'tomas', width: 16 },
    { key: 'enfoque', width: 44 },
    { key: 'coordinacion', width: 40 },
  ];

  wsPlan.mergeCells('A1:F1');
  const p1 = wsPlan.getRow(1);
  p1.height = 30;
  p1.getCell(1).value = `PLAN DE RODAJE (4+1 DÍAS) Y VALIDACIONES  —  ${STORYBOARD_META.heroMainTitle.toUpperCase()}`;
  p1.getCell(1).font = { name: 'Poppins', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  p1.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF111428' } };
  p1.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  wsPlan.getRow(2).height = 8;

  const planHeaders = ['DÍA', 'HORARIO', 'ZONA / ÁREA', 'TOMAS', 'ENFOQUE DE GRABACIÓN', 'COORDINACIÓN Y PERMISOS'];
  const pHead = wsPlan.getRow(3);
  pHead.height = 26;
  planHeaders.forEach((h, i) => {
    const c = pHead.getCell(i + 1);
    c.value = h;
    c.font = { name: 'Poppins', size: 9.5, bold: true, color: { argb: 'FFFFC557' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B1F3B' } };
    c.alignment = { vertical: 'middle', horizontal: i < 2 || i === 3 ? 'center' : 'left', wrapText: true };
  });

  let pr = 4;
  for (const day of SHOOT_DAYS) {
    for (const slot of day.slots) {
      const row = wsPlan.getRow(pr);
      const vals = [
        `${day.day}\n${day.title}`,
        slot.time,
        slot.zone,
        slot.shots.join(', '),
        slot.focus,
        slot.coordinationNote,
      ];
      vals.forEach((v, i) => {
        const c = row.getCell(i + 1);
        c.value = v;
        c.font = { name: 'Poppins', size: 9.5, bold: i === 0 || i === 3, color: { argb: 'FF1E293B' } };
        c.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: day.isBufferDay ? 'FFFFFBEB' : pr % 2 === 0 ? 'FFFFFFFF' : 'FFF8FAFC' },
        };
        c.alignment = { vertical: 'middle', horizontal: i === 1 || i === 3 ? 'center' : 'left', wrapText: true };
        c.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        };
      });
      const lines = Math.max(
        estimateLines(vals[0], 16),
        estimateLines(vals[2], 28),
        estimateLines(vals[4], 40),
        estimateLines(vals[5], 36)
      );
      row.height = Math.max(40, lines * 14.5 + 14);
      pr++;
    }
  }

  // Validations table at bottom of Sheet 2
  pr++;
  wsPlan.mergeCells(pr, 1, pr, 6);
  const vHead = wsPlan.getRow(pr);
  vHead.height = 24;
  vHead.getCell(1).value = 'CHECKLIST DE VALIDACIONES PRE-RODAJE';
  vHead.getCell(1).font = { name: 'Poppins', size: 10, bold: true, color: { argb: 'FFFFC557' } };
  vHead.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF111428' } };
  vHead.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  pr++;

  for (const v of CLIENT_VALIDATIONS) {
    const row = wsPlan.getRow(pr);
    wsPlan.mergeCells(pr, 4, pr, 6);
    row.getCell(1).value = v.priority;
    row.getCell(2).value = v.affectsShots;
    row.getCell(3).value = v.topic;
    row.getCell(4).value = v.detail;
    [1, 2, 3, 4].forEach((colIdx) => {
      const c = row.getCell(colIdx);
      c.font = {
        name: 'Poppins',
        size: 9.5,
        bold: colIdx === 1 || colIdx === 3,
        color: { argb: colIdx === 1 && v.priority === 'Alta' ? 'FFB91C1C' : 'FF1E293B' },
      };
      c.alignment = { vertical: 'middle', horizontal: colIdx <= 2 ? 'center' : 'left', wrapText: true };
      c.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
    });
    row.height = Math.max(32, estimateLines(v.detail, 80) * 14.5 + 14);
    pr++;
  }

  // Trigger browser download of real .xlsx file
  const outBuf = await wb.xlsx.writeBuffer();
  const blob = new Blob([outBuf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ESCALETA_STORYBOARD_ZINC_NACIONAL_75_ANOS.xlsx';
  a.click();
  URL.revokeObjectURL(url);
}
