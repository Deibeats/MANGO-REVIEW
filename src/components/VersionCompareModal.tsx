'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Columns2,
  Eraser,
  GitCompareArrows,
  Layers,
  MessageSquare,
  MousePointerClick,
  Pause,
  Pencil,
  Play,
  Rows2,
  Send,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatTimecode } from '@/lib/premiere-export';
import type { AnnotationPoint, AnnotationShape, AssetVersion, ReviewComment } from '@/lib/types';

type CompareLayout = 'side' | 'wipe' | 'stack';
type AudioSource = 'a' | 'b' | 'mute';
type DrawMode = 'pin' | 'freehand';

interface VersionCompareModalProps {
  versions: AssetVersion[];
  initialRightVersionId?: string;
  fps: number;
  reviewerName: string;
  isVerticalVideo: boolean;
  onEnsureAuthor: (cb: (author: string) => void) => void;
  onCommentCreated: (versionId: string) => void;
  onClose: () => void;
}

function cleanAuthor(name: string): string {
  return name.replace(/\s*\(\s*MANGO\s*AMARGO\s*\)\s*/gi, '').trim() || name;
}

function renderShapesSvg(shapes: AnnotationShape[]) {
  return shapes.map((shape) => {
    if (shape.points.length < 2) return null;
    if (shape.tool === 'freehand') {
      const d = shape.points
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${(p.x * 1000).toFixed(1)} ${(p.y * 1000).toFixed(1)}`)
        .join(' ');
      return (
        <path
          key={shape.id}
          d={d}
          fill="none"
          stroke={shape.color}
          strokeWidth={shape.strokeWidth || 6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    }
    return null;
  });
}

// Color psychology requested by David:
// A (older / missing items) = Red/Coral (#FF6F57)
// B (newer / updated)       = Sky Blue (#38BDF8)
const COLOR_A = '#FF6F57';
const COLOR_B = '#38BDF8';

interface SynopticItem {
  comment: ReviewComment;
  num: number;
  rawX: number;
  chipCenterX: number;
  kneeY: number;
}

interface SynopticBlock {
  id: string;
  left: number;
  items: SynopticItem[];
}

function buildSynopticLane(
  timedComments: ReviewComment[],
  duration: number,
  trackWidth: number,
  chipSize: number,
  chipBottomY: number,
  laneHeight: number,
  kneeMinY: number,
  kneeMaxY: number
): { blocks: SynopticBlock[]; allItems: SynopticItem[] } {
  if (duration <= 0 || timedComments.length === 0) return { blocks: [], allItems: [] };
  const width = Math.max(180, trackWidth);
  const chipGap = 2;
  const blockPad = 2;
  const blockGap = 6;
  const margin = 4;

  const blockW = (count: number) =>
    count === 1 ? chipSize : count * chipSize + (count - 1) * chipGap + blockPad * 2;

  type Work = { comment: ReviewComment; num: number; rawX: number };
  const rawBlocks: Array<{ left: number; width: number; items: Work[] }> = timedComments.map(
    (comment, idx) => {
      const rawX = Math.max(
        margin + 2,
        Math.min(width - margin - 2, ((comment.timestamp_sec as number) / duration) * width)
      );
      const w = blockW(1);
      const left = Math.max(margin, Math.min(width - margin - w, rawX - w / 2));
      return { left, width: w, items: [{ comment, num: idx + 1, rawX }] };
    }
  );

  // Merge colliding adjacent squares neatly side-by-side into a single horizontal block
  let merged = true;
  let guard = 0;
  while (merged && guard < 120) {
    merged = false;
    guard++;
    for (let i = 0; i < rawBlocks.length - 1; i++) {
      const a = rawBlocks[i];
      const b = rawBlocks[i + 1];
      if (a.left + a.width + blockGap > b.left) {
        const items = [...a.items, ...b.items];
        const w = blockW(items.length);
        const avgX = items.reduce((acc, it) => acc + it.rawX, 0) / items.length;
        const left = Math.max(margin, Math.min(width - margin - w, avgX - w / 2));
        rawBlocks.splice(i, 2, { left, width: w, items });
        merged = true;
        break;
      }
    }
  }

  for (let i = 1; i < rawBlocks.length; i++) {
    const prev = rawBlocks[i - 1];
    if (rawBlocks[i].left < prev.left + prev.width + blockGap) {
      rawBlocks[i].left = prev.left + prev.width + blockGap;
    }
  }
  if (rawBlocks.length > 0) {
    const last = rawBlocks[rawBlocks.length - 1];
    const overflow = last.left + last.width - (width - margin);
    if (overflow > 0) {
      for (let i = rawBlocks.length - 1; i >= 0; i--) {
        rawBlocks[i].left = Math.max(margin, rawBlocks[i].left - overflow);
      }
    }
  }

  const blocks: SynopticBlock[] = rawBlocks.map((blk) => {
    const isMulti = blk.items.length > 1;
    const startX = blk.left + (isMulti ? blockPad : 0);
    const withCenters = blk.items.map((it, idx) => ({
      ...it,
      chipCenterX: startX + idx * (chipSize + chipGap) + chipSize / 2,
    }));

    const goingLeft = withCenters
      .map((it, idx) => ({ idx, dx: it.rawX - it.chipCenterX }))
      .filter((d) => d.dx < -1.5);
    const goingRight = withCenters
      .map((it, idx) => ({ idx, dx: it.rawX - it.chipCenterX }))
      .filter((d) => d.dx > 1.5);

    const kneeMap = new Map<number, number>();
    goingLeft.forEach((entry, order) => {
      const t =
        goingLeft.length <= 1 ? 0.5 : (goingLeft.length - 1 - order) / (goingLeft.length - 1);
      kneeMap.set(entry.idx, kneeMinY + t * (kneeMaxY - kneeMinY));
    });
    goingRight.forEach((entry, order) => {
      const t = goingRight.length <= 1 ? 0.5 : order / (goingRight.length - 1);
      kneeMap.set(entry.idx, kneeMinY + t * (kneeMaxY - kneeMinY));
    });

    return {
      id: `sblk_${blk.items[0].comment.id}`,
      left: blk.left,
      items: withCenters.map((it, idx) => ({
        comment: it.comment,
        num: it.num,
        rawX: it.rawX,
        chipCenterX: it.chipCenterX,
        kneeY: Math.max(chipBottomY + 4, Math.min(laneHeight - 4, kneeMap.get(idx) ?? (kneeMinY + kneeMaxY) / 2)),
      })),
    };
  });

  return { blocks, allItems: blocks.flatMap((b) => b.items) };
}

export default function VersionCompareModal({
  versions,
  initialRightVersionId,
  fps,
  reviewerName,
  isVerticalVideo,
  onEnsureAuthor,
  onCommentCreated,
  onClose,
}: VersionCompareModalProps) {
  const sorted = useMemo(
    () => [...versions].sort((a, b) => a.version_number - b.version_number),
    [versions]
  );
  const defaultB =
    sorted.find((v) => v.id === initialRightVersionId) || sorted[sorted.length - 1];
  const defaultA =
    sorted.length >= 2
      ? sorted[Math.max(0, sorted.findIndex((v) => v.id === defaultB.id) - 1)]
      : sorted[0];

  const [versionAId, setVersionAId] = useState<string>(defaultA?.id || '');
  const [versionBId, setVersionBId] = useState<string>(defaultB?.id || '');
  const [layout, setLayout] = useState<CompareLayout>(isVerticalVideo ? 'side' : 'wipe');
  const [wipePct, setWipePct] = useState<number>(50);
  const [audioSource, setAudioSource] = useState<AudioSource>('b');
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [showComments, setShowComments] = useState(true);

  // Quick annotation tools right inside the comparator (Señalar default + Lápiz)
  const [drawMode, setDrawMode] = useState<DrawMode>('pin');
  const [activeSide, setActiveSide] = useState<'a' | 'b'>('b');
  const [draftPin, setDraftPin] = useState<{ side: 'a' | 'b'; pt: AnnotationPoint } | null>(null);
  const [draftShapesA, setDraftShapesA] = useState<AnnotationShape[]>([]);
  const [draftShapesB, setDraftShapesB] = useState<AnnotationShape[]>([]);
  const [drawing, setDrawing] = useState<{ side: 'a' | 'b'; shape: AnnotationShape } | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const [commentsA, setCommentsA] = useState<ReviewComment[]>([]);
  const [commentsB, setCommentsB] = useState<ReviewComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [composerTextA, setComposerTextA] = useState('');
  const [composerTextB, setComposerTextB] = useState('');
  const [submittingSide, setSubmittingSide] = useState<'a' | 'b' | null>(null);

  const videoARef = useRef<HTMLVideoElement | null>(null);
  const videoBRef = useRef<HTMLVideoElement | null>(null);
  const wipeContainerRef = useRef<HTMLDivElement | null>(null);
  const scrubbingWipeRef = useRef(false);
  const scrubbingTimelineRef = useRef(false);
  const timelineRef = useRef<HTMLDivElement | null>(null);
  const [timelineWidthPx, setTimelineWidthPx] = useState<number>(680);
  const [hoveredMarkerId, setHoveredMarkerId] = useState<string | null>(null);

  useEffect(() => {
    const el = timelineRef.current;
    if (!el) return;
    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 60) setTimelineWidthPx(w);
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [layout, showComments]);

  const versionA = sorted.find((v) => v.id === versionAId) || sorted[0];
  const versionB = sorted.find((v) => v.id === versionBId) || sorted[sorted.length - 1];

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const fetchCommentsFor = useCallback(async (vid: string): Promise<ReviewComment[]> => {
    if (!vid) return [];
    const res = await fetch(`/api/versions/${encodeURIComponent(vid)}/comments`, {
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { comments?: ReviewComment[] };
    return (data.comments || []).filter((c) => !c.is_ai_draft);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadingComments(true);
    Promise.all([fetchCommentsFor(versionAId), fetchCommentsFor(versionBId)])
      .then(([aList, bList]) => {
        if (cancelled) return;
        setCommentsA(aList);
        setCommentsB(bList);
      })
      .finally(() => {
        if (!cancelled) setLoadingComments(false);
      });
    return () => {
      cancelled = true;
    };
  }, [versionAId, versionBId, fetchCommentsFor]);

  useEffect(() => {
    const va = videoARef.current;
    const vb = videoBRef.current;
    if (va) {
      va.muted = audioSource !== 'a';
      va.playbackRate = playbackRate;
    }
    if (vb) {
      vb.muted = audioSource !== 'b';
      vb.playbackRate = playbackRate;
    }
  }, [audioSource, playbackRate, versionAId, versionBId, layout]);

  const seekBoth = useCallback(
    (targetSec: number) => {
      const clamped = Math.max(0, Math.min(duration || 99999, targetSec));
      const va = videoARef.current;
      const vb = videoBRef.current;
      if (va) va.currentTime = Math.min(va.duration || clamped, clamped);
      if (vb) vb.currentTime = Math.min(vb.duration || clamped, clamped);
      setCurrentTime(clamped);
    },
    [duration]
  );

  const pauseBoth = useCallback(() => {
    videoARef.current?.pause();
    videoBRef.current?.pause();
    setIsPlaying(false);
  }, []);

  const togglePlayBoth = useCallback(() => {
    const va = videoARef.current;
    const vb = videoBRef.current;
    if (!va && !vb) return;
    if ((va && !va.paused) || (vb && !vb.paused)) {
      pauseBoth();
      return;
    }
    const syncTime = Math.max(0, currentTime);
    if (va) {
      va.currentTime = Math.min(va.duration || syncTime, syncTime);
      va.muted = audioSource !== 'a';
      va.playbackRate = playbackRate;
    }
    if (vb) {
      vb.currentTime = Math.min(vb.duration || syncTime, syncTime);
      vb.muted = audioSource !== 'b';
      vb.playbackRate = playbackRate;
    }
    Promise.all([va?.play().catch(() => {}), vb?.play().catch(() => {})]).finally(() => {
      setIsPlaying(true);
    });
  }, [audioSource, currentTime, pauseBoth, playbackRate]);

  const stepBoth = useCallback(
    (dir: -1 | 1) => {
      pauseBoth();
      seekBoth(currentTime + dir / Math.max(1, fps));
    },
    [currentTime, fps, pauseBoth, seekBoth]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') onClose();
      else if (e.code === 'Space') {
        e.preventDefault();
        togglePlayBoth();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        stepBoth(-1);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        stepBoth(1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, togglePlayBoth, stepBoth]);

  const handleTimeSync = () => {
    const va = videoARef.current;
    const vb = videoBRef.current;
    const master = vb || va;
    if (!master) return;
    setCurrentTime(master.currentTime);
    if (va && vb && !va.paused && !vb.paused && Math.abs(va.currentTime - vb.currentTime) > 0.14) {
      va.currentTime = Math.min(va.duration || vb.currentTime, vb.currentTime);
    }
  };

  const handleLoadedMeta = () => {
    const da = videoARef.current?.duration || 0;
    const db = videoBRef.current?.duration || 0;
    setDuration(Math.max(da, db));
  };

  const scrubTimeline = (clientX: number) => {
    const el = timelineRef.current;
    if (!el || duration <= 0) return;
    const rect = el.getBoundingClientRect();
    const rel = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    seekBoth(rel * duration);
  };

  const updateWipeFromClientX = (clientX: number) => {
    const el = wipeContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setWipePct(Math.max(4, Math.min(96, ((clientX - rect.left) / rect.width) * 100)));
  };

  // Spatial annotation overlay pointer handlers for Video A or Video B
  const handleStagePointerDown = (side: 'a' | 'b', e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    pauseBoth();
    setActiveSide(side);
    const rect = e.currentTarget.getBoundingClientRect();
    const pt: AnnotationPoint = {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
    setDraftPin({ side, pt });
    if (drawMode === 'freehand') {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDrawing({
        side,
        shape: {
          id: `cmp_shp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          tool: 'freehand',
          color: side === 'a' ? COLOR_A : COLOR_B,
          strokeWidth: 7,
          points: [pt, pt],
        },
      });
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawing) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pt: AnnotationPoint = {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
    setDrawing((prev) => {
      if (!prev) return null;
      const last = prev.shape.points[prev.shape.points.length - 1];
      if (Math.hypot(pt.x - last.x, pt.y - last.y) < 0.004) return prev;
      return { ...prev, shape: { ...prev.shape, points: [...prev.shape.points, pt] } };
    });
  };

  const handleStagePointerUp = () => {
    if (!drawing) return;
    if (drawing.shape.points.length > 2) {
      if (drawing.side === 'a') setDraftShapesA((p) => [...p, drawing.shape]);
      else setDraftShapesB((p) => [...p, drawing.shape]);
    }
    setDrawing(null);
  };

  const submitForSide = (side: 'a' | 'b', e: React.FormEvent) => {
    e.preventDefault();
    const rawText = (side === 'a' ? composerTextA : composerTextB).trim();
    const shapes = side === 'a' ? draftShapesA : draftShapesB;
    const pin = draftPin?.side === side ? draftPin.pt : null;
    if ((!rawText && shapes.length === 0) || submittingSide) return;
    const targetVersionId = side === 'a' ? versionA?.id : versionB?.id;
    if (!targetVersionId) return;

    onEnsureAuthor(async (author) => {
      setSubmittingSide(side);
      try {
        const res = await fetch(`/api/versions/${encodeURIComponent(targetVersionId)}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            author_name: author,
            body: rawText || (shapes.length > 0 ? 'Ver anotación en pantalla' : ''),
            timestamp_sec: Number(currentTime.toFixed(2)),
            pin_x: pin ? Number(pin.x.toFixed(4)) : null,
            pin_y: pin ? Number(pin.y.toFixed(4)) : null,
            annotations: shapes,
          }),
        });
        if (res.ok) {
          if (side === 'a') {
            setComposerTextA('');
            setDraftShapesA([]);
          } else {
            setComposerTextB('');
            setDraftShapesB([]);
          }
          if (draftPin?.side === side) setDraftPin(null);
          const refreshed = await fetchCommentsFor(targetVersionId);
          if (side === 'a') setCommentsA(refreshed);
          else setCommentsB(refreshed);
          onCommentCreated(targetVersionId);
        }
      } finally {
        setSubmittingSide(null);
      }
    });
  };

  const timedA = useMemo(
    () =>
      commentsA
        .filter((c) => c.timestamp_sec != null)
        .sort((x, y) => (x.timestamp_sec ?? 0) - (y.timestamp_sec ?? 0)),
    [commentsA]
  );
  const timedB = useMemo(
    () =>
      commentsB
        .filter((c) => c.timestamp_sec != null)
        .sort((x, y) => (x.timestamp_sec ?? 0) - (y.timestamp_sec ?? 0)),
    [commentsB]
  );

  // Independent 1..N numbering maps for Clip A and Clip B
  const numMapA = useMemo(() => {
    const map: Record<string, number> = {};
    timedA.forEach((c, i) => {
      map[c.id] = i + 1;
    });
    return map;
  }, [timedA]);

  const numMapB = useMemo(() => {
    const map: Record<string, number> = {};
    timedB.forEach((c, i) => {
      map[c.id] = i + 1;
    });
    return map;
  }, [timedB]);

  // Shared synoptic lane geometry (full leader lines reaching ALL the way down to the scrub track!)
  const CMP_LANE_H = 82;
  const CMP_CHIP = 22;
  const CMP_TOP_A = 2;
  const CMP_TOP_B = 34;

  const laneA = useMemo(
    () =>
      buildSynopticLane(
        timedA,
        duration,
        timelineWidthPx,
        CMP_CHIP,
        CMP_TOP_A + CMP_CHIP,
        CMP_LANE_H,
        CMP_LANE_H - 22,
        CMP_LANE_H - 12
      ),
    [timedA, duration, timelineWidthPx]
  );

  const laneB = useMemo(
    () =>
      buildSynopticLane(
        timedB,
        duration,
        timelineWidthPx,
        CMP_CHIP,
        CMP_TOP_B + CMP_CHIP,
        CMP_LANE_H,
        CMP_TOP_B + CMP_CHIP + 6,
        CMP_LANE_H - 5
      ),
    [timedB, duration, timelineWidthPx]
  );

  const hasDraftShapes = draftShapesA.length > 0 || draftShapesB.length > 0;

  return (
    <div
      className="animate-mango-backdrop fixed inset-0 z-[90] flex flex-col bg-[#06070C]/98 backdrop-blur-xl text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Comparativa de versiones A y B"
    >
      {/* HEADER */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 border-b border-white/12 bg-[#111529] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#FFC557]/35 bg-[#FFC557]/10 px-3 py-1.5 text-xs font-bold text-[#FFE09A]">
            <GitCompareArrows className="w-4 h-4 text-[#FFC557]" />
            <span>Comparativa A / B</span>
          </div>

          {/* Version A Selector (Red/Coral — older) */}
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF6F57]/50 bg-[#FF6F57]/12 px-2.5 py-1 text-xs">
            <span className="font-extrabold text-[#FF6F57]">A</span>
            <select
              value={versionAId}
              onChange={(e) => {
                pauseBoth();
                setVersionAId(e.target.value);
              }}
              className="bg-transparent font-semibold text-white focus:outline-none cursor-pointer"
            >
              {sorted.map((v) => (
                <option key={v.id} value={v.id} className="bg-[#111529] text-white">
                  {v.label} (ant.)
                </option>
              ))}
            </select>
          </label>

          <span className="text-zinc-500 text-xs font-bold">vs</span>

          {/* Version B Selector (Sky Blue — newer) */}
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-500/12 px-2.5 py-1 text-xs">
            <span className="font-extrabold text-sky-300">B</span>
            <select
              value={versionBId}
              onChange={(e) => {
                pauseBoth();
                setVersionBId(e.target.value);
              }}
              className="bg-transparent font-semibold text-white focus:outline-none cursor-pointer"
            >
              {sorted.map((v) => (
                <option key={v.id} value={v.id} className="bg-[#111529] text-white">
                  {v.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Layout Mode + Mini Annotation Tools + Comments toggle + Close */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Compact annotation tools: Señalar (default) + Lápiz */}
          <div className="hidden md:inline-flex items-center rounded-xl border border-white/12 bg-black/35 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setDrawMode('pin')}
              title="Señalar (1 clic sobre A o B)"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                drawMode === 'pin' ? 'bg-[#FFC557] text-[#111428] font-bold' : 'text-zinc-300 hover:text-white'
              }`}
            >
              <MousePointerClick className="w-3.5 h-3.5" />
              <span>Señalar</span>
            </button>
            <button
              type="button"
              onClick={() => setDrawMode('freehand')}
              title="Lápiz para rayar directo sobre A o B"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                drawMode === 'freehand' ? 'bg-[#FFC557] text-[#111428] font-bold' : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Lápiz</span>
            </button>
            {hasDraftShapes && (
              <button
                type="button"
                onClick={() => {
                  setDraftShapesA([]);
                  setDraftShapesB([]);
                  setDraftPin(null);
                }}
                title="Limpiar trazos"
                className="inline-flex items-center px-2 py-1 rounded-lg text-rose-300 hover:bg-rose-500/20 cursor-pointer"
              >
                <Eraser className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="inline-flex items-center rounded-xl border border-white/12 bg-black/35 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setLayout('side')}
              title="Lado a lado (ideal para verticales 9:16)"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                layout === 'side' ? 'bg-white/18 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lado a lado</span>
            </button>
            <button
              type="button"
              onClick={() => setLayout('wipe')}
              title="Cortina deslizable (ideal para horizontales 16:9)"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                layout === 'wipe' ? 'bg-sky-400 text-[#07131d] font-semibold' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cortina</span>
            </button>
            <button
              type="button"
              onClick={() => setLayout('stack')}
              title="Arriba y abajo"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                layout === 'stack' ? 'bg-white/18 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Rows2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Apilado</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowComments((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
              showComments
                ? 'border-white/25 bg-white/10 text-white'
                : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF6F57] hover:bg-[#ff826d] px-3.5 py-1.5 text-xs font-bold text-white shadow cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Cerrar</span>
          </button>
        </div>
      </header>

      {/* BODY: [Comments A (LEFT)]  [VIDEO A  |  VIDEO B]  [Comments B (RIGHT)] */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* LEFT SIDEBAR: COMMENTS FOR CLIP A (RED/CORAL) */}
        {showComments && (
          <aside className="hidden lg:flex w-[275px] xl:w-[305px] shrink-0 flex-col border-r border-white/10 bg-[#111220] min-h-0">
            <div className="px-3.5 py-2.5 border-b border-white/10 bg-[#FF6F57]/10 flex items-center justify-between text-xs font-bold text-[#FF907D]">
              <span>Clip A · {versionA?.label}</span>
              <span className="font-mono text-[11px] opacity-85">{commentsA.length}</span>
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {loadingComments ? (
                <p className="text-xs text-zinc-500 text-center py-6">Cargando…</p>
              ) : commentsA.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-6">Sin comentarios en A.</p>
              ) : (
                commentsA.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      if (c.timestamp_sec != null) seekBoth(c.timestamp_sec);
                    }}
                    className="w-full text-left rounded-xl border border-[#FF6F57]/25 bg-[#FF6F57]/[0.05] hover:border-[#FF6F57]/60 p-2.5 space-y-1 transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-1 text-[10.5px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-200 truncate">
                        {numMapA[c.id] != null && (
                          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[#FF6F57] text-[9.5px] font-extrabold text-white">
                            {numMapA[c.id]}
                          </span>
                        )}
                        <span className="truncate">{cleanAuthor(c.author_name)}</span>
                      </span>
                      <span className="font-mono font-bold text-[#FF8872] shrink-0">
                        {c.timestamp_sec != null ? formatTimecode(c.timestamp_sec) : 'Gral'}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-200 leading-snug">{c.body}</p>
                  </button>
                ))
              )}
            </div>
            <form
              onSubmit={(e) => submitForSide('a', e)}
              className={`p-2.5 border-t border-white/10 bg-[#0B0D18] space-y-1.5 ${
                activeSide === 'a' ? 'ring-1 ring-inset ring-[#FF6F57]/50' : ''
              }`}
            >
              <div className="flex items-center justify-between text-[10.5px] text-[#FF8872]">
                <span className="font-semibold">
                  Nota en A {draftPin?.side === 'a' ? '· Pin puesto ✓' : ''}
                </span>
                <span className="font-mono">{formatTimecode(currentTime)}</span>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={composerTextA}
                  onFocus={() => setActiveSide('a')}
                  onChange={(e) => setComposerTextA(e.target.value)}
                  placeholder="Comentar en A…"
                  className="flex-1 min-w-0 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FF6F57]"
                />
                <button
                  type="submit"
                  disabled={(!composerTextA.trim() && draftShapesA.length === 0) || submittingSide === 'a'}
                  className="rounded-lg bg-[#FF6F57] hover:bg-[#ff826d] px-2.5 text-white cursor-pointer disabled:opacity-40"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </aside>
        )}

        {/* CENTER VIDEO COMPARISON STAGE */}
        <section className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#06070C]">
          <div className="flex-1 min-h-0 flex items-center justify-center p-2.5 sm:p-3 overflow-hidden">
            {layout === 'wipe' ? (
              <div
                ref={wipeContainerRef}
                onPointerDown={(e) => {
                  scrubbingWipeRef.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateWipeFromClientX(e.clientX);
                }}
                onPointerMove={(e) => {
                  if (!scrubbingWipeRef.current) return;
                  updateWipeFromClientX(e.clientX);
                }}
                onPointerUp={() => {
                  scrubbingWipeRef.current = false;
                }}
                className="relative w-full max-w-5xl max-h-full aspect-video rounded-2xl overflow-hidden bg-black border border-white/12 shadow-2xl cursor-ew-resize select-none touch-none"
              >
                <video
                  ref={videoBRef}
                  src={versionB?.media_url}
                  playsInline
                  onLoadedMetadata={handleLoadedMeta}
                  onTimeUpdate={handleTimeSync}
                  onEnded={() => setIsPlaying(false)}
                  className="absolute inset-0 w-full h-full object-contain bg-black"
                />
                <div
                  style={{ clipPath: `inset(0 ${100 - wipePct}% 0 0)` }}
                  className="absolute inset-0"
                >
                  <video
                    ref={videoARef}
                    src={versionA?.media_url}
                    playsInline
                    onLoadedMetadata={handleLoadedMeta}
                    className="w-full h-full object-contain bg-black"
                  />
                </div>
                <div
                  style={{ left: `${wipePct}%` }}
                  className="pointer-events-none absolute inset-y-0 -translate-x-1/2 w-[2px] bg-[#FFC557] shadow-[0_0_16px_rgba(255,197,87,0.9)] flex items-center justify-center"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFC557] text-[#111428] font-extrabold text-[11px] shadow-xl border-2 border-white">
                    ⇔
                  </span>
                </div>
                <span className="pointer-events-none absolute top-3 left-3 rounded-lg bg-[#FF6F57]/92 backdrop-blur px-2.5 py-1 text-[11px] font-bold text-white shadow">
                  A · {versionA?.label} (Anterior)
                </span>
                <span className="pointer-events-none absolute top-3 right-3 rounded-lg bg-sky-500/92 backdrop-blur px-2.5 py-1 text-[11px] font-bold text-[#07131d] shadow">
                  B · {versionB?.label} (Nueva)
                </span>
              </div>
            ) : (
              <div
                className={`w-full h-full flex items-center justify-center gap-2.5 min-h-0 ${
                  layout === 'stack' ? 'flex-col' : 'flex-row'
                }`}
              >
                {/* CLIP A (Older — RED/CORAL) */}
                <div className="relative flex-1 min-w-0 min-h-0 h-full max-h-full flex items-center justify-center rounded-2xl border border-[#FF6F57]/50 bg-black overflow-hidden shadow-xl">
                  <div className="relative inline-flex max-w-full max-h-full h-full items-center justify-center">
                    <video
                      ref={videoARef}
                      src={versionA?.media_url}
                      playsInline
                      onLoadedMetadata={handleLoadedMeta}
                      className="max-w-full max-h-full w-auto h-full object-contain"
                    />
                    <div
                      onPointerDown={(e) => handleStagePointerDown('a', e)}
                      onPointerMove={handleStagePointerMove}
                      onPointerUp={handleStagePointerUp}
                      className="absolute inset-0 z-10 cursor-crosshair touch-none"
                    >
                      <svg
                        viewBox="0 0 1000 1000"
                        preserveAspectRatio="none"
                        className="w-full h-full pointer-events-none"
                      >
                        {renderShapesSvg(draftShapesA)}
                        {drawing?.side === 'a' && renderShapesSvg([drawing.shape])}
                      </svg>
                      {draftPin?.side === 'a' && (
                        <span
                          style={{ left: `${draftPin.pt.x * 100}%`, top: `${draftPin.pt.y * 100}%` }}
                          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#FF6F57] border-2 border-white shadow-lg ring-4 ring-[#FF6F57]/30"
                        />
                      )}
                    </div>
                  </div>
                  <span className="pointer-events-none absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1.5 rounded-lg bg-[#FF6F57]/92 backdrop-blur px-2.5 py-1 text-[11px] font-bold text-white shadow">
                    <span>A · {versionA?.label}</span>
                    {audioSource === 'a' && <Volume2 className="w-3.5 h-3.5" />}
                  </span>
                </div>

                {/* CLIP B (Newer — SKY BLUE) */}
                <div className="relative flex-1 min-w-0 min-h-0 h-full max-h-full flex items-center justify-center rounded-2xl border border-sky-400/50 bg-black overflow-hidden shadow-xl">
                  <div className="relative inline-flex max-w-full max-h-full h-full items-center justify-center">
                    <video
                      ref={videoBRef}
                      src={versionB?.media_url}
                      playsInline
                      onLoadedMetadata={handleLoadedMeta}
                      onTimeUpdate={handleTimeSync}
                      onEnded={() => setIsPlaying(false)}
                      className="max-w-full max-h-full w-auto h-full object-contain"
                    />
                    <div
                      onPointerDown={(e) => handleStagePointerDown('b', e)}
                      onPointerMove={handleStagePointerMove}
                      onPointerUp={handleStagePointerUp}
                      className="absolute inset-0 z-10 cursor-crosshair touch-none"
                    >
                      <svg
                        viewBox="0 0 1000 1000"
                        preserveAspectRatio="none"
                        className="w-full h-full pointer-events-none"
                      >
                        {renderShapesSvg(draftShapesB)}
                        {drawing?.side === 'b' && renderShapesSvg([drawing.shape])}
                      </svg>
                      {draftPin?.side === 'b' && (
                        <span
                          style={{ left: `${draftPin.pt.x * 100}%`, top: `${draftPin.pt.y * 100}%` }}
                          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-sky-400 border-2 border-white shadow-lg ring-4 ring-sky-400/30"
                        />
                      )}
                    </div>
                  </div>
                  <span className="pointer-events-none absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1.5 rounded-lg bg-sky-500/92 backdrop-blur px-2.5 py-1 text-[11px] font-bold text-[#07131d] shadow">
                    <span>B · {versionB?.label}</span>
                    {audioSource === 'b' && <Volume2 className="w-3.5 h-3.5" />}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* SHARED TIMELINE WITH ZERO-OVERLAP "CUADRO SINÓPTICO" PINS & FULL-LENGTH CONNECTOR LINES */}
          <div className="shrink-0 border-t border-white/10 bg-[#14172E] px-4 sm:px-6 py-3 space-y-2.5">
            <div className="relative pb-2 select-none" style={{ paddingTop: `${CMP_LANE_H}px` }}>
              {/* Full-height SVG leader lines reaching ALL the way down to the scrub track */}
              <div
                className="pointer-events-none absolute inset-x-0 top-0"
                style={{ height: `${CMP_LANE_H}px` }}
              >
                <svg
                  width={Math.max(180, timelineWidthPx)}
                  height={CMP_LANE_H}
                  viewBox={`0 0 ${Math.max(180, timelineWidthPx)} ${CMP_LANE_H}`}
                  className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
                >
                  {/* Clip A lines (Red/Coral — drawn cleanly behind B chips, reaching all the way to track!) */}
                  {laneA.allItems.map((it) => {
                    const isHi = hoveredMarkerId === `a:${it.comment.id}`;
                    const x1 = it.chipCenterX;
                    const y1 = CMP_TOP_A + CMP_CHIP;
                    const x2 = it.rawX;
                    const y2 = CMP_LANE_H;
                    const dx = x2 - x1;
                    const ky = it.kneeY;
                    const d =
                      Math.abs(dx) < 1.5
                        ? `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`
                        : `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x1.toFixed(1)} ${ky.toFixed(1)} L ${x2.toFixed(1)} ${ky.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
                    return (
                      <g key={`lineA-${it.comment.id}`}>
                        <path
                          d={d}
                          fill="none"
                          stroke={isHi ? '#FFFFFF' : COLOR_A}
                          strokeWidth={isHi ? 2.1 : 1.3}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          opacity={isHi ? 1 : 0.72}
                        />
                        <circle
                          cx={x2}
                          cy={y2}
                          r={isHi ? 3 : 2.1}
                          fill={isHi ? '#FFFFFF' : COLOR_A}
                        />
                      </g>
                    );
                  })}

                  {/* Clip B lines (Sky Blue — reaching all the way to track!) */}
                  {laneB.allItems.map((it) => {
                    const isHi = hoveredMarkerId === `b:${it.comment.id}`;
                    const x1 = it.chipCenterX;
                    const y1 = CMP_TOP_B + CMP_CHIP;
                    const x2 = it.rawX;
                    const y2 = CMP_LANE_H;
                    const dx = x2 - x1;
                    const ky = it.kneeY;
                    const d =
                      Math.abs(dx) < 1.5
                        ? `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`
                        : `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x1.toFixed(1)} ${ky.toFixed(1)} L ${x2.toFixed(1)} ${ky.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
                    return (
                      <g key={`lineB-${it.comment.id}`}>
                        <path
                          d={d}
                          fill="none"
                          stroke={isHi ? '#FFFFFF' : COLOR_B}
                          strokeWidth={isHi ? 2.1 : 1.3}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          opacity={isHi ? 1 : 0.78}
                        />
                        <circle
                          cx={x2}
                          cy={y2}
                          r={isHi ? 3 : 2.1}
                          fill={isHi ? '#FFFFFF' : COLOR_B}
                        />
                      </g>
                    );
                  })}
                </svg>

                {/* Clip A joined square blocks (Top Row — independent 1..N numbering) */}
                {laneA.blocks.map((blk) => {
                  const isMulti = blk.items.length > 1;
                  return (
                    <div
                      key={`blkA-${blk.id}`}
                      style={{ left: `${blk.left}px`, top: `${CMP_TOP_A}px` }}
                      className={`pointer-events-auto absolute flex items-center z-20 ${
                        isMulti
                          ? 'gap-[2px] rounded-md bg-[#111428]/95 border border-[#FF6F57]/35 p-[2px] shadow-md'
                          : ''
                      }`}
                    >
                      {blk.items.map((it) => {
                        const isHi = hoveredMarkerId === `a:${it.comment.id}`;
                        return (
                          <button
                            key={it.comment.id}
                            type="button"
                            onMouseEnter={() => setHoveredMarkerId(`a:${it.comment.id}`)}
                            onMouseLeave={() => setHoveredMarkerId(null)}
                            onClick={() => seekBoth(it.comment.timestamp_sec as number)}
                            style={{ width: `${CMP_CHIP}px`, height: `${CMP_CHIP}px` }}
                            title={`[A · ${versionA?.label}] #${it.num} · ${formatTimecode(it.comment.timestamp_sec as number)}: ${it.comment.body}`}
                            className={`flex items-center justify-center rounded-[5px] text-[10.5px] font-extrabold leading-none tabular-nums transition-transform cursor-pointer ${
                              isHi
                                ? 'bg-white text-[#111428] ring-2 ring-[#FF6F57] scale-110 z-30'
                                : 'bg-[#FF6F57] text-white border border-white/35 shadow-sm'
                            }`}
                          >
                            {it.num}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}

                {/* Clip B joined square blocks (Second Row — independent 1..N numbering) */}
                {laneB.blocks.map((blk) => {
                  const isMulti = blk.items.length > 1;
                  return (
                    <div
                      key={`blkB-${blk.id}`}
                      style={{ left: `${blk.left}px`, top: `${CMP_TOP_B}px` }}
                      className={`pointer-events-auto absolute flex items-center z-20 ${
                        isMulti
                          ? 'gap-[2px] rounded-md bg-[#0E1629]/95 border border-sky-400/35 p-[2px] shadow-md'
                          : ''
                      }`}
                    >
                      {blk.items.map((it) => {
                        const isHi = hoveredMarkerId === `b:${it.comment.id}`;
                        return (
                          <button
                            key={it.comment.id}
                            type="button"
                            onMouseEnter={() => setHoveredMarkerId(`b:${it.comment.id}`)}
                            onMouseLeave={() => setHoveredMarkerId(null)}
                            onClick={() => seekBoth(it.comment.timestamp_sec as number)}
                            style={{ width: `${CMP_CHIP}px`, height: `${CMP_CHIP}px` }}
                            title={`[B · ${versionB?.label}] #${it.num} · ${formatTimecode(it.comment.timestamp_sec as number)}: ${it.comment.body}`}
                            className={`flex items-center justify-center rounded-[5px] text-[10.5px] font-extrabold leading-none tabular-nums transition-transform cursor-pointer ${
                              isHi
                                ? 'bg-white text-[#07131d] ring-2 ring-sky-400 scale-110 z-30'
                                : 'bg-sky-400 text-[#07131d] border border-white/45 shadow-sm'
                            }`}
                          >
                            {it.num}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>

              {/* Shared Scrub Bar */}
              <div
                ref={timelineRef}
                onPointerDown={(e) => {
                  scrubbingTimelineRef.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  scrubTimeline(e.clientX);
                }}
                onPointerMove={(e) => {
                  if (!scrubbingTimelineRef.current) return;
                  scrubTimeline(e.clientX);
                }}
                onPointerUp={() => {
                  scrubbingTimelineRef.current = false;
                }}
                className="relative py-2 -my-2 cursor-ew-resize touch-none"
              >
                <div className="relative h-2.5 rounded-full bg-[#2A2F56]">
                  <div
                    style={{ width: `${duration > 0 ? (currentTime / duration) * 100 : 0}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-[#FF6F57] via-[#FFC557] to-sky-400"
                  />
                  <span
                    style={{ left: `${duration > 0 ? (currentTime / duration) * 100 : 0}%` }}
                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white ring-2 ring-[#14172E] shadow-lg"
                  />
                </div>
              </div>
            </div>

            {/* SHARED TRANSPORT (Clean larger timecode digits, zero dots!) */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-base sm:text-lg font-bold tabular-nums tracking-tight text-white">
                {formatTimecode(currentTime)}{' '}
                <span className="text-zinc-400 font-medium text-xs sm:text-sm">
                  / {formatTimecode(duration)}
                </span>
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => stepBoth(-1)}
                  title="Retroceder 1 cuadro (←)"
                  className="w-9 h-9 rounded-xl bg-[#2A2F56] hover:bg-[#363d6e] text-white flex items-center justify-center cursor-pointer"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={togglePlayBoth}
                  title="Reproducir / Pausar ambas versiones (Espacio)"
                  className="w-11 h-11 rounded-xl bg-[#FFC557] hover:bg-[#ffd075] text-[#111428] flex items-center justify-center shadow-lg cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => stepBoth(1)}
                  title="Avanzar 1 cuadro (→)"
                  className="w-9 h-9 rounded-xl bg-[#2A2F56] hover:bg-[#363d6e] text-white flex items-center justify-center cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center rounded-xl border border-white/12 bg-[#0D1020] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setAudioSource('a')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                      audioSource === 'a'
                        ? 'bg-[#FF6F57] text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" /> A
                  </button>
                  <button
                    type="button"
                    onClick={() => setAudioSource('b')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                      audioSource === 'b'
                        ? 'bg-sky-400 text-[#07131d]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" /> B
                  </button>
                  <button
                    type="button"
                    onClick={() => setAudioSource('mute')}
                    title="Silenciar ambas"
                    className={`inline-flex items-center justify-center px-2 py-1 rounded-lg transition cursor-pointer ${
                      audioSource === 'mute'
                        ? 'bg-white/20 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <VolumeX className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const speeds = [0.5, 1, 1.5, 2];
                    setPlaybackRate(speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length]);
                  }}
                  className="h-8 px-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 font-mono text-xs font-semibold text-zinc-200 cursor-pointer"
                >
                  {playbackRate}x
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT SIDEBAR: COMMENTS FOR CLIP B (SKY BLUE) */}
        {showComments && (
          <aside className="hidden lg:flex w-[275px] xl:w-[305px] shrink-0 flex-col border-l border-white/10 bg-[#0F1524] min-h-0">
            <div className="px-3.5 py-2.5 border-b border-white/10 bg-sky-500/12 flex items-center justify-between text-xs font-bold text-sky-300">
              <span>Clip B · {versionB?.label}</span>
              <span className="font-mono text-[11px] opacity-85">{commentsB.length}</span>
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {loadingComments ? (
                <p className="text-xs text-zinc-500 text-center py-6">Cargando…</p>
              ) : commentsB.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-6">Sin comentarios en B.</p>
              ) : (
                commentsB.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      if (c.timestamp_sec != null) seekBoth(c.timestamp_sec);
                    }}
                    className="w-full text-left rounded-xl border border-sky-400/25 bg-sky-500/[0.06] hover:border-sky-400/60 p-2.5 space-y-1 transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-1 text-[10.5px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-200 truncate">
                        {numMapB[c.id] != null && (
                          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-sky-400 text-[9.5px] font-extrabold text-[#07131d]">
                            {numMapB[c.id]}
                          </span>
                        )}
                        <span className="truncate">{cleanAuthor(c.author_name)}</span>
                      </span>
                      <span className="font-mono font-bold text-sky-300 shrink-0">
                        {c.timestamp_sec != null ? formatTimecode(c.timestamp_sec) : 'Gral'}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-200 leading-snug">{c.body}</p>
                  </button>
                ))
              )}
            </div>
            <form
              onSubmit={(e) => submitForSide('b', e)}
              className={`p-2.5 border-t border-white/10 bg-[#0B0D18] space-y-1.5 ${
                activeSide === 'b' ? 'ring-1 ring-inset ring-sky-400/50' : ''
              }`}
            >
              <div className="flex items-center justify-between text-[10.5px] text-sky-300">
                <span className="font-semibold">
                  Nota en B {draftPin?.side === 'b' ? '· Pin puesto ✓' : ''}
                </span>
                <span className="font-mono">{formatTimecode(currentTime)}</span>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={composerTextB}
                  onFocus={() => setActiveSide('b')}
                  onChange={(e) => setComposerTextB(e.target.value)}
                  placeholder="Comentar en B…"
                  className="flex-1 min-w-0 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  disabled={(!composerTextB.trim() && draftShapesB.length === 0) || submittingSide === 'b'}
                  className="rounded-lg bg-sky-400 hover:bg-sky-300 px-2.5 text-[#07131d] cursor-pointer disabled:opacity-40"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </aside>
        )}
      </div>
    </div>
  );
}
