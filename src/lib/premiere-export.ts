import type { ReviewComment } from './types';

/**
 * Formats seconds into SMPTE timecode HH:MM:SS:FF
 */
export function formatSmpte(seconds: number, fps = 24): string {
  const safe = Math.max(0, seconds);
  const totalFrames = Math.round(safe * fps);
  const frames = totalFrames % fps;
  const totalSeconds = Math.floor(totalFrames / fps);
  const secs = totalSeconds % 60;
  const mins = Math.floor(totalSeconds / 60) % 60;
  const hrs = Math.floor(totalSeconds / 3600);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}:${pad(frames)}`;
}

/**
 * Formats seconds into clean viewer timecode MM:SS (or HH:MM:SS if >= 1hr)
 */
export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

function escapeCsvCell(val: string): string {
  const cleaned = val.replace(/\r?\n/g, ' | ');
  if (/[",\t]/.test(cleaned)) {
    return `"${cleaned.replace(/"/g, '""')}"`;
  }
  return cleaned;
}

/**
 * Generates an Adobe Premiere Pro compatible Marker CSV file.
 * Columns match Premiere Pro's standard marker table (Marker Name, Description, In, Out, Duration, Marker Type, Color).
 */
export function generatePremiereMarkersCsv(
  comments: ReviewComment[],
  fps = 24,
  includeResolved = false
): string {
  const filtered = comments
    .filter((c) => c.parent_id === null && (includeResolved || !c.resolved))
    .sort((a, b) => (a.timestamp_sec ?? 0) - (b.timestamp_sec ?? 0));

  const header = ['Marker Name', 'Description', 'In', 'Out', 'Duration', 'Marker Type', 'Color'].join(',');

  const rows = filtered.map((c) => {
    const tc = formatSmpte(c.timestamp_sec ?? 0, fps);
    const pinPrefix = c.pin_number ? `#${c.pin_number} ` : '';
    const statusTag = c.resolved ? '[RESUELTO] ' : '';
    const drawingTag = c.annotations.length > 0 ? ' [Con dibujo]' : '';
    const attTag = c.attachments.length > 0 ? ` [${c.attachments.length} adjunto(s)]` : '';
    const name = `${pinPrefix}${statusTag}${c.author_name}`;
    const desc = `${c.body}${drawingTag}${attTag}`;
    const color = c.resolved ? 'Green' : 'Orange';

    return [
      escapeCsvCell(name),
      escapeCsvCell(desc),
      escapeCsvCell(tc),
      escapeCsvCell(tc),
      escapeCsvCell('00:00:00:00'),
      escapeCsvCell('Comment'),
      escapeCsvCell(color),
    ].join(',');
  });

  // Add UTF-8 BOM so accents (á, é, í, ó, ú, ñ) open cleanly in Premiere Pro & Excel on Windows
  return '\uFEFF' + [header, ...rows].join('\r\n');
}

/**
 * Generates a CMX 3600 EDL with Resolve/Premiere marker comments for instant timeline import.
 */
export function generatePremiereEdl(
  title: string,
  comments: ReviewComment[],
  fps = 24,
  includeResolved = false
): string {
  const filtered = comments
    .filter((c) => c.parent_id === null && (includeResolved || !c.resolved))
    .sort((a, b) => (a.timestamp_sec ?? 0) - (b.timestamp_sec ?? 0));

  const lines: string[] = [
    `TITLE: ${title.toUpperCase()}`,
    'FCM: NON-DROP FRAME',
    '',
  ];

  filtered.forEach((c, idx) => {
    const num = String(idx + 1).padStart(3, '0');
    const inSec = c.timestamp_sec ?? 0;
    const outSec = inSec + 1 / fps;
    const tcIn = formatSmpte(inSec, fps);
    const tcOut = formatSmpte(outSec, fps);
    const color = c.resolved ? 'ResolveColorGreen' : 'ResolveColorOrange';
    const pin = c.pin_number ? `#${c.pin_number} ` : '';
    const cleanBody = c.body.replace(/\r?\n/g, ' ');

    lines.push(`${num}  001      V     C        ${tcIn} ${tcOut} ${tcIn} ${tcOut}`);
    lines.push(` |C:${color} |M:${pin}${c.author_name}: ${cleanBody} |D:1`);
    lines.push('');
  });

  return lines.join('\r\n');
}
