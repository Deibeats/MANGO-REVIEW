import fs from 'node:fs';

export interface MediaTechInfo {
  filename: string;
  mimeType: string;
  fileSize: number;
  container: string;
  width: number | null;
  height: number | null;
  resolutionLabel: string | null;
  aspectRatio: string | null;
  fps: number | null;
  fpsExact: string | null;
  durationSec: number | null;
  totalFrames: number | null;
  totalBitrateBps: number | null;
  videoBitrateBps: number | null;
  audioBitrateBps: number | null;
  videoCodec: string | null;
  audioCodec: string | null;
  audioSampleRate: number | null;
  audioChannels: number | null;
  pdfPages?: number | null;
  pdfVersion?: string | null;
}

const CODEC_NAMES: Record<string, string> = {
  avc1: 'H.264 / AVC',
  avc3: 'H.264 / AVC',
  hvc1: 'H.265 / HEVC',
  hev1: 'H.265 / HEVC',
  av01: 'AV1',
  vp09: 'VP9',
  mp4v: 'MPEG-4 Visual',
  apch: 'Apple ProRes 422 HQ',
  apcn: 'Apple ProRes 422',
  apcs: 'Apple ProRes 422 LT',
  apco: 'Apple ProRes 422 Proxy',
  ap4h: 'Apple ProRes 4444',
  ap4x: 'Apple ProRes 4444 XQ',
  mp4a: 'AAC',
  'ac-3': 'Dolby Digital (AC-3)',
  'ec-3': 'Dolby Digital Plus',
  Opus: 'Opus',
  fLaC: 'FLAC',
  lpcm: 'Linear PCM',
  sowt: 'PCM 16-bit LE',
  twos: 'PCM 16-bit BE',
  in24: 'PCM 24-bit',
  in32: 'PCM 32-bit',
  fl32: 'PCM 32-bit Float',
};

function formatResolutionLabel(w: number, h: number): string {
  const maxDim = Math.max(w, h);
  const minDim = Math.min(w, h);
  if (maxDim >= 7680) return '8K UHD';
  if (maxDim >= 3840 && minDim >= 2000) return '4K UHD';
  if (maxDim >= 4096) return '4K DCI';
  if (maxDim >= 2560 && minDim >= 1400) return '2.5K / QHD';
  if (maxDim >= 1920 && minDim >= 1000) return 'Full HD (1080p)';
  if (maxDim >= 1280 && minDim >= 700) return 'HD (720p)';
  return `${w}×${h}`;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function computeAspectRatio(w: number, h: number): string {
  if (!w || !h) return '';
  const ratio = w / h;
  const known: Array<[number, string]> = [
    [16 / 9, '16:9'],
    [9 / 16, '9:16 (Vertical)'],
    [4 / 3, '4:3'],
    [3 / 4, '3:4'],
    [1, '1:1 (Cuadrado)'],
    [4 / 5, '4:5 (Feed IG)'],
    [21 / 9, '21:9 (Cinemascope)'],
    [2.39, '2.39:1 (Anamórfico)'],
    [1.85, '1.85:1'],
    [3 / 2, '3:2'],
    [2 / 3, '2:3'],
  ];
  for (const [val, label] of known) {
    if (Math.abs(ratio - val) < 0.025) return label;
  }
  const d = gcd(w, h);
  return `${Math.round(w / d)}:${Math.round(h / d)}`;
}

function normalizeBroadcastFps(rawFps: number): { fps: number; label: string } {
  const standards: Array<[number, number, string]> = [
    [23.976, 23.976, '23.976 fps'],
    [24, 24, '24 fps'],
    [25, 25, '25 fps'],
    [29.97, 29.97, '29.97 fps'],
    [30, 30, '30 fps'],
    [48, 48, '48 fps'],
    [50, 50, '50 fps'],
    [59.94, 59.94, '59.94 fps'],
    [60, 60, '60 fps'],
    [119.88, 119.88, '119.88 fps'],
    [120, 120, '120 fps'],
  ];
  for (const [target, val, label] of standards) {
    if (Math.abs(rawFps - target) < 0.02) {
      return { fps: val, label };
    }
  }
  const rounded = Math.round(rawFps * 100) / 100;
  return { fps: rounded, label: `${rounded} fps` };
}

/**
 * Finds and reads the `moov` box from an MP4/MOV file without loading mdat into memory.
 */
function readMoovBuffer(filePath: string, fileSize: number): { moov: Buffer | null; brand: string } {
  const fd = fs.openSync(filePath, 'r');
  try {
    const headerBuf = Buffer.alloc(16);
    let offset = 0;
    let brand = 'MP4';

    while (offset + 8 <= fileSize) {
      const bytesRead = fs.readSync(fd, headerBuf, 0, Math.min(16, fileSize - offset), offset);
      if (bytesRead < 8) break;

      let size = headerBuf.readUInt32BE(0);
      const type = headerBuf.toString('ascii', 4, 8);
      let headerLen = 8;

      if (size === 1) {
        if (bytesRead < 16) break;
        size = Number(headerBuf.readBigUInt64BE(8));
        headerLen = 16;
      } else if (size === 0) {
        size = fileSize - offset;
      }

      if (size < headerLen) break;

      if (type === 'ftyp') {
        const ftypLen = Math.min(size, 64);
        const ftypBuf = Buffer.alloc(ftypLen);
        fs.readSync(fd, ftypBuf, 0, ftypLen, offset);
        const major = ftypBuf.toString('ascii', 8, 12).trim();
        if (major === 'qt') brand = 'QuickTime (MOV)';
        else if (major.startsWith('mp4') || major === 'isom' || major === 'M4V') brand = 'MP4 (ISOBMFF)';
        else if (major) brand = major.toUpperCase();
      }

      if (type === 'moov') {
        // Safety cap: moov is metadata, normally a few KB to a few MB
        const moovPayloadSize = size - headerLen;
        if (moovPayloadSize > 0 && moovPayloadSize <= 64 * 1024 * 1024) {
          const moov = Buffer.alloc(moovPayloadSize);
          fs.readSync(fd, moov, 0, moovPayloadSize, offset + headerLen);
          return { moov, brand };
        }
        return { moov: null, brand };
      }

      offset += size;
    }
    return { moov: null, brand };
  } finally {
    fs.closeSync(fd);
  }
}

interface BoxSlice {
  type: string;
  start: number; // payload start
  end: number;   // box end
}

function iterateBoxes(buf: Buffer, start: number, end: number): BoxSlice[] {
  const boxes: BoxSlice[] = [];
  let pos = start;
  while (pos + 8 <= end) {
    let size = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    let hdr = 8;
    if (size === 1 && pos + 16 <= end) {
      size = Number(buf.readBigUInt64BE(pos + 8));
      hdr = 16;
    } else if (size === 0) {
      size = end - pos;
    }
    if (size < hdr || pos + size > end) break;
    boxes.push({ type, start: pos + hdr, end: pos + size });
    pos += size;
  }
  return boxes;
}

function findBox(buf: Buffer, start: number, end: number, target: string): BoxSlice | null {
  return iterateBoxes(buf, start, end).find((b) => b.type === target) || null;
}

function parseMoovBuffer(moov: Buffer, brand: string, fileSize: number, info: MediaTechInfo): MediaTechInfo {
  info.container = brand;
  const end = moov.length;
  const mvhd = findBox(moov, 0, end, 'mvhd');
  if (mvhd) {
    const version = moov.readUInt8(mvhd.start);
    if (version === 1 && mvhd.start + 32 <= mvhd.end) {
      const timescale = moov.readUInt32BE(mvhd.start + 20);
      const dur = Number(moov.readBigUInt64BE(mvhd.start + 24));
      if (timescale > 0) info.durationSec = dur / timescale;
    } else if (mvhd.start + 20 <= mvhd.end) {
      const timescale = moov.readUInt32BE(mvhd.start + 12);
      const dur = moov.readUInt32BE(mvhd.start + 16);
      if (timescale > 0) info.durationSec = dur / timescale;
    }
  }

  const traks = iterateBoxes(moov, 0, end).filter((b) => b.type === 'trak');
  for (const trak of traks) {
    const mdia = findBox(moov, trak.start, trak.end, 'mdia');
    if (!mdia) continue;

    const hdlr = findBox(moov, mdia.start, mdia.end, 'hdlr');
    if (!hdlr || hdlr.start + 12 > hdlr.end) continue;
    const handlerType = moov.toString('ascii', hdlr.start + 8, hdlr.start + 12);

    const mdhd = findBox(moov, mdia.start, mdia.end, 'mdhd');
    let mediaTimescale = 0;
    let mediaDuration = 0;
    if (mdhd) {
      const ver = moov.readUInt8(mdhd.start);
      if (ver === 1 && mdhd.start + 32 <= mdhd.end) {
        mediaTimescale = moov.readUInt32BE(mdhd.start + 20);
        mediaDuration = Number(moov.readBigUInt64BE(mdhd.start + 24));
      } else if (mdhd.start + 20 <= mdhd.end) {
        mediaTimescale = moov.readUInt32BE(mdhd.start + 12);
        mediaDuration = moov.readUInt32BE(mdhd.start + 16);
      }
    }
    const trackDurationSec = mediaTimescale > 0 ? mediaDuration / mediaTimescale : info.durationSec || 0;

    const minf = findBox(moov, mdia.start, mdia.end, 'minf');
    const stbl = minf ? findBox(moov, minf.start, minf.end, 'stbl') : null;

    // Sample sizes -> track bitrate
    let trackBytes = 0;
    if (stbl) {
      const stsz = findBox(moov, stbl.start, stbl.end, 'stsz');
      if (stsz && stsz.start + 12 <= stsz.end) {
        const defaultSize = moov.readUInt32BE(stsz.start + 4);
        const sampleCount = moov.readUInt32BE(stsz.start + 8);
        if (defaultSize > 0) {
          trackBytes = defaultSize * sampleCount;
        } else {
          let p = stsz.start + 12;
          const maxCount = Math.min(sampleCount, Math.floor((stsz.end - p) / 4));
          for (let i = 0; i < maxCount; i++) {
            trackBytes += moov.readUInt32BE(p);
            p += 4;
          }
        }
      }
    }

    if (handlerType === 'vide') {
      // Check tkhd for display width/height + rotation
      const tkhd = findBox(moov, trak.start, trak.end, 'tkhd');
      let rotated90 = false;
      if (tkhd) {
        const ver = moov.readUInt8(tkhd.start);
        const matrixOff = ver === 1 ? tkhd.start + 52 : tkhd.start + 40;
        const sizeOff = ver === 1 ? tkhd.start + 88 : tkhd.start + 76;
        if (matrixOff + 16 <= tkhd.end) {
          const a = moov.readInt32BE(matrixOff);
          const b = moov.readInt32BE(matrixOff + 4);
          if (a === 0 && b !== 0) rotated90 = true;
        }
        if (sizeOff + 8 <= tkhd.end) {
          const w = Math.round(moov.readUInt32BE(sizeOff) / 65536);
          const h = Math.round(moov.readUInt32BE(sizeOff + 4) / 65536);
          if (w > 0 && h > 0) {
            info.width = rotated90 ? h : w;
            info.height = rotated90 ? w : h;
          }
        }
      }

      if (stbl) {
        // stsd -> codec + coded width/height
        const stsd = findBox(moov, stbl.start, stbl.end, 'stsd');
        if (stsd && stsd.start + 16 <= stsd.end) {
          const entryStart = stsd.start + 8;
          const codecFourCC = moov.toString('ascii', entryStart + 4, entryStart + 8);
          info.videoCodec = CODEC_NAMES[codecFourCC]
            ? `${CODEC_NAMES[codecFourCC]} (${codecFourCC})`
            : codecFourCC;
          if (!info.width && entryStart + 36 <= stsd.end) {
            const w = moov.readUInt16BE(entryStart + 32);
            const h = moov.readUInt16BE(entryStart + 34);
            if (w > 0 && h > 0) {
              info.width = rotated90 ? h : w;
              info.height = rotated90 ? w : h;
            }
          }
        }

        // stts -> exact FPS & total frames!
        const stts = findBox(moov, stbl.start, stbl.end, 'stts');
        if (stts && stts.start + 8 <= stts.end) {
          const entryCount = moov.readUInt32BE(stts.start + 4);
          let totalSamples = 0;
          let totalDelta = 0;
          let p = stts.start + 8;
          const safeEntries = Math.min(entryCount, Math.floor((stts.end - p) / 8));
          for (let i = 0; i < safeEntries; i++) {
            const cnt = moov.readUInt32BE(p);
            const delta = moov.readUInt32BE(p + 4);
            totalSamples += cnt;
            totalDelta += cnt * delta;
            p += 8;
          }
          if (totalSamples > 0) {
            info.totalFrames = totalSamples;
            if (mediaTimescale > 0 && totalDelta > 0) {
              const rawFps = (mediaTimescale * totalSamples) / totalDelta;
              const norm = normalizeBroadcastFps(rawFps);
              info.fps = norm.fps;
              info.fpsExact = norm.label;
            }
          }
        }
      }

      if (trackBytes > 0 && trackDurationSec > 0) {
        info.videoBitrateBps = Math.round((trackBytes * 8) / trackDurationSec);
      }
      if (!info.durationSec && trackDurationSec > 0) {
        info.durationSec = trackDurationSec;
      }
    } else if (handlerType === 'soun') {
      if (stbl) {
        const stsd = findBox(moov, stbl.start, stbl.end, 'stsd');
        if (stsd && stsd.start + 36 <= stsd.end) {
          const entryStart = stsd.start + 8;
          const codecFourCC = moov.toString('ascii', entryStart + 4, entryStart + 8);
          info.audioCodec = CODEC_NAMES[codecFourCC]
            ? `${CODEC_NAMES[codecFourCC]} (${codecFourCC})`
            : codecFourCC;
          const channels = moov.readUInt16BE(entryStart + 24);
          const sampleRate = Math.round(moov.readUInt32BE(entryStart + 32) / 65536);
          if (channels > 0 && channels <= 16) info.audioChannels = channels;
          if (sampleRate >= 8000 && sampleRate <= 192000) info.audioSampleRate = sampleRate;
        }
      }
      if (trackBytes > 0 && trackDurationSec > 0) {
        info.audioBitrateBps = Math.round((trackBytes * 8) / trackDurationSec);
      }
    }
  }

  if (info.width && info.height) {
    info.resolutionLabel = formatResolutionLabel(info.width, info.height);
    info.aspectRatio = computeAspectRatio(info.width, info.height);
  }
  if (info.durationSec && info.durationSec > 0) {
    info.totalBitrateBps = Math.round((fileSize * 8) / info.durationSec);
  }
  return info;
}

function parseMp4Mov(filePath: string, fileSize: number, info: MediaTechInfo): MediaTechInfo {
  const { moov, brand } = readMoovBuffer(filePath, fileSize);
  info.container = brand;
  if (!moov) return info;
  return parseMoovBuffer(moov, brand, fileSize, info);
}

/**
 * Fetches ONLY the MP4/MOV box headers + `moov` metadata atom from a remote HTTP URL (Cloudflare R2)
 * using HTTP Range requests — never downloads the full multi-GB video body!
 */
async function readRemoteRange(url: string, start: number, endInclusive: number): Promise<Buffer | null> {
  const res = await fetch(url, {
    headers: { Range: `bytes=${start}-${endInclusive}` },
  });
  if (!res.ok && res.status !== 206) return null;
  return Buffer.from(await res.arrayBuffer());
}

export async function extractRemoteMediaInfo(
  url: string,
  originalFilename: string,
  mimeType: string,
  fileSize: number
): Promise<MediaTechInfo> {
  const info: MediaTechInfo = {
    filename: originalFilename,
    mimeType,
    fileSize,
    container: originalFilename.split('.').pop()?.toUpperCase() || 'ARCHIVO',
    width: null,
    height: null,
    resolutionLabel: null,
    aspectRatio: null,
    fps: null,
    fpsExact: null,
    durationSec: null,
    totalFrames: null,
    totalBitrateBps: null,
    videoBitrateBps: null,
    audioBitrateBps: null,
    videoCodec: null,
    audioCodec: null,
    audioSampleRate: null,
    audioChannels: null,
  };

  const lower = originalFilename.toLowerCase();
  if (!(mimeType.includes('mp4') || mimeType.includes('quicktime') || /\.(mp4|mov|m4v)$/i.test(lower))) {
    return info;
  }

  try {
    let offset = 0;
    let brand = 'MP4';
    let steps = 0;
    while (offset + 8 <= fileSize && steps < 25) {
      steps++;
      const hdr = await readRemoteRange(url, offset, Math.min(fileSize - 1, offset + 15));
      if (!hdr || hdr.length < 8) break;

      let size = hdr.readUInt32BE(0);
      const type = hdr.toString('ascii', 4, 8);
      let headerLen = 8;
      if (size === 1 && hdr.length >= 16) {
        size = Number(hdr.readBigUInt64BE(8));
        headerLen = 16;
      } else if (size === 0) {
        size = fileSize - offset;
      }
      if (size < headerLen) break;

      if (type === 'ftyp') {
        const ftypBuf = await readRemoteRange(url, offset, Math.min(fileSize - 1, offset + 31));
        if (ftypBuf && ftypBuf.length >= 12) {
          const major = ftypBuf.toString('ascii', 8, 12).trim();
          if (major === 'qt') brand = 'QuickTime (MOV)';
          else if (major.startsWith('mp4') || major === 'isom' || major === 'M4V') brand = 'MP4 (ISOBMFF)';
          else if (major) brand = major.toUpperCase();
        }
      }

      if (type === 'moov') {
        const payloadSize = size - headerLen;
        if (payloadSize > 0 && payloadSize <= 16 * 1024 * 1024) {
          const moovBuf = await readRemoteRange(url, offset + headerLen, offset + size - 1);
          if (moovBuf) {
            return parseMoovBuffer(moovBuf, brand, fileSize, info);
          }
        }
        break;
      }
      offset += size;
    }
  } catch {
    // fallback cleanly
  }

  return info;
}

function parseImageDimensions(filePath: string, info: MediaTechInfo): MediaTechInfo {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(Math.min(65536, info.fileSize));
    const len = fs.readSync(fd, buf, 0, buf.length, 0);

    // PNG
    if (len >= 24 && buf.readUInt32BE(0) === 0x89504e47) {
      info.container = 'PNG';
      info.width = buf.readUInt32BE(16);
      info.height = buf.readUInt32BE(20);
    }
    // JPEG
    else if (len >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
      info.container = 'JPEG';
      let i = 2;
      while (i + 9 < len) {
        if (buf[i] !== 0xff) {
          i++;
          continue;
        }
        const marker = buf[i + 1];
        if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
          info.height = buf.readUInt16BE(i + 5);
          info.width = buf.readUInt16BE(i + 7);
          break;
        }
        if (i + 4 > len) break;
        const segLen = buf.readUInt16BE(i + 2);
        if (segLen < 2) break;
        i += 2 + segLen;
      }
    }
    // WebP
    else if (len >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
      info.container = 'WebP';
      const chunk = buf.toString('ascii', 12, 16);
      if (chunk === 'VP8X') {
        info.width = 1 + buf.readUIntLE(24, 3);
        info.height = 1 + buf.readUIntLE(27, 3);
      } else if (chunk === 'VP8 ' && len >= 30) {
        info.width = buf.readUInt16LE(26) & 0x3fff;
        info.height = buf.readUInt16LE(28) & 0x3fff;
      }
    }

    if (info.width && info.height) {
      const mp = ((info.width * info.height) / 1_000_000).toFixed(1);
      info.resolutionLabel = `${mp} MP`;
      info.aspectRatio = computeAspectRatio(info.width, info.height);
    }
  } finally {
    fs.closeSync(fd);
  }
  return info;
}

function parsePdfInfo(filePath: string, info: MediaTechInfo): MediaTechInfo {
  info.container = 'PDF';
  try {
    const content = fs.readFileSync(filePath, 'latin1');
    const verMatch = content.match(/%PDF-(\d+\.\d+)/);
    if (verMatch) info.pdfVersion = verMatch[1];
    const pageMatches = content.match(/\/Type\s*\/Page\b/g);
    if (pageMatches) info.pdfPages = pageMatches.length;
  } catch {
    // ignore
  }
  return info;
}

export function extractLocalMediaInfo(
  filePath: string,
  originalFilename: string,
  mimeType: string
): MediaTechInfo {
  const stat = fs.statSync(filePath);
  const info: MediaTechInfo = {
    filename: originalFilename,
    mimeType,
    fileSize: stat.size,
    container: originalFilename.split('.').pop()?.toUpperCase() || 'ARCHIVO',
    width: null,
    height: null,
    resolutionLabel: null,
    aspectRatio: null,
    fps: null,
    fpsExact: null,
    durationSec: null,
    totalFrames: null,
    totalBitrateBps: null,
    videoBitrateBps: null,
    audioBitrateBps: null,
    videoCodec: null,
    audioCodec: null,
    audioSampleRate: null,
    audioChannels: null,
  };

  const lower = originalFilename.toLowerCase();
  if (mimeType.startsWith('video/') || /\.(mp4|mov|m4v)$/i.test(lower)) {
    if (/\.(mp4|mov|m4v)$/i.test(lower) || mimeType.includes('mp4') || mimeType.includes('quicktime')) {
      return parseMp4Mov(filePath, stat.size, info);
    }
    return info;
  }

  if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) {
    return parsePdfInfo(filePath, info);
  }

  if (mimeType.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(lower)) {
    return parseImageDimensions(filePath, info);
  }

  return info;
}
