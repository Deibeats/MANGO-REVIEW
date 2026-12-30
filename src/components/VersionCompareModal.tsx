'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Columns2,
  GitCompareArrows,
  Layers,
  MessageSquare,
  Pause,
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
import type { AssetVersion, ReviewComment } from '@/lib/types';

type CompareLayout = 'side' | 'wipe' | 'stack';
type AudioSource = 'a' | 'b' | 'mute';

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
  // Default: A = previous (older) version on left; B = current/latest (newer) version on right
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

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const [commentsA, setCommentsA] = useState<ReviewComment[]>([]);
  const [commentsB, setCommentsB] = useState<ReviewComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [composerTarget, setComposerTarget] = useState<'a' | 'b'>('b');
  const [composerText, setComposerText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showComments, setShowComments] = useState(true);

  const videoARef = useRef<HTMLVideoElement | null>(null);
  const videoBRef = useRef<HTMLVideoElement | null>(null);
  const wipeContainerRef = useRef<HTMLDivElement | null>(null);
  const scrubbingWipeRef = useRef(false);
  const scrubbingTimelineRef = useRef(false);
  const timelineRef = useRef<HTMLDivElement | null>(null);

  const versionA = sorted.find((v) => v.id === versionAId) || sorted[0];
  const versionB = sorted.find((v) => v.id === versionBId) || sorted[sorted.length - 1];

  // Lock background page scroll while comparison modal is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Load comments for both A and B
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

  // Apply mute state & playback rate whenever changed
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

  const togglePlayBoth = useCallback(() => {
    const va = videoARef.current;
    const vb = videoBRef.current;
    if (!va && !vb) return;

    const currentlyPlaying = Boolean((va && !va.paused) || (vb && !vb.paused));
    if (currentlyPlaying) {
      va?.pause();
      vb?.pause();
      setIsPlaying(false);
      return;
    }

    // Align B to A before starting playback so they stay frame-synced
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
  }, [audioSource, currentTime, playbackRate]);

  const stepBoth = useCallback(
    (dir: -1 | 1) => {
      videoARef.current?.pause();
      videoBRef.current?.pause();
      setIsPlaying(false);
      seekBoth(currentTime + dir / Math.max(1, fps));
    },
    [currentTime, fps, seekBoth]
  );

  // Keyboard shortcuts (Space = Play/Pause, ArrowLeft/Right = 1 frame, Esc = Close)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        onClose();
      } else if (e.code === 'Space') {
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

  // Keep master time updated and gently correct drift between A and B during playback
  const handleTimeSync = () => {
    const va = videoARef.current;
    const vb = videoBRef.current;
    const master = vb || va;
    if (!master) return;
    setCurrentTime(master.currentTime);
    if (va && vb && !va.paused && !vb.paused) {
      const drift = Math.abs(va.currentTime - vb.currentTime);
      if (drift > 0.14) {
        va.currentTime = Math.min(va.duration || vb.currentTime, vb.currentTime);
      }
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
    const rel = Math.max(4, Math.min(96, ((clientX - rect.left) / rect.width) * 100));
    setWipePct(rel);
  };

  const handleSubmitCompareComment = (e: React.FormEvent) => {
    e.preventDefault();
    const text = composerText.trim();
    if (!text || submitting) return;
    const targetVersionId = composerTarget === 'a' ? versionA?.id : versionB?.id;
    if (!targetVersionId) return;

    onEnsureAuthor(async (author) => {
      setSubmitting(true);
      try {
        const res = await fetch(`/api/versions/${encodeURIComponent(targetVersionId)}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            author_name: author,
            body: text,
            timestamp_sec: Number(currentTime.toFixed(2)),
          }),
        });
        if (res.ok) {
          setComposerText('');
          const refreshed = await fetchCommentsFor(targetVersionId);
          if (composerTarget === 'a') setCommentsA(refreshed);
          else setCommentsB(refreshed);
          onCommentCreated(targetVersionId);
        }
      } finally {
        setSubmitting(false);
      }
    });
  };

  const timedCommentsA = useMemo(
    () =>
      commentsA
        .filter((c) => c.timestamp_sec != null)
        .sort((x, y) => (x.timestamp_sec ?? 0) - (y.timestamp_sec ?? 0)),
    [commentsA]
  );
  const timedCommentsB = useMemo(
    () =>
      commentsB
        .filter((c) => c.timestamp_sec != null)
        .sort((x, y) => (x.timestamp_sec ?? 0) - (y.timestamp_sec ?? 0)),
    [commentsB]
  );

  return (
    <div
      className="animate-mango-backdrop fixed inset-0 z-[90] flex flex-col bg-[#06070C]/98 backdrop-blur-xl text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Comparativa de versiones A y B"
    >
      {/* HEADER */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 border-b border-white/12 bg-[#111529] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#FFC557]/35 bg-[#FFC557]/10 px-3 py-1.5 text-xs font-bold text-[#FFE09A]">
            <GitCompareArrows className="w-4 h-4 text-[#FFC557]" />
            <span>Comparativa A / B</span>
          </div>

          {/* Version A Selector */}
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/10 px-2.5 py-1 text-xs">
            <span className="font-extrabold text-sky-300">A</span>
            <select
              value={versionAId}
              onChange={(e) => {
                setIsPlaying(false);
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

          {/* Version B Selector */}
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF6F57]/45 bg-[#FF6F57]/12 px-2.5 py-1 text-xs">
            <span className="font-extrabold text-[#FF6F57]">B</span>
            <select
              value={versionBId}
              onChange={(e) => {
                setIsPlaying(false);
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

        {/* Layout Mode Switcher + Comments toggle + Close */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-white/12 bg-black/35 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setLayout('side')}
              title="Lado a lado (ideal para videos verticales 9:16)"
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
              title="Cortina deslizable A / B (ideal para videos horizontales 16:9)"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                layout === 'wipe' ? 'bg-[#FFC557] text-[#111428] font-semibold' : 'text-zinc-400 hover:text-white'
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
                ? 'border-[#FFC557]/40 bg-[#FFC557]/12 text-[#FFE09A]'
                : 'border-white/12 bg-white/5 text-zinc-300 hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Comentarios</span>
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

      {/* BODY: SYNCED DUAL VIDEO STAGE + OPTIONAL A/B COMMENTS PANEL */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* VIDEO COMPARISON STAGE */}
        <section className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#06070C]">
          <div className="flex-1 min-h-0 flex items-center justify-center p-3 overflow-hidden">
            {layout === 'wipe' ? (
              /* INTERACTIVE SPLIT-SCREEN WIPE (Pro Frame.io style — best for horizontal 16:9!) */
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
                {/* Bottom layer: Version B (Newer) */}
                <video
                  ref={videoBRef}
                  src={versionB?.media_url}
                  playsInline
                  onLoadedMetadata={handleLoadedMeta}
                  onTimeUpdate={handleTimeSync}
                  onEnded={() => setIsPlaying(false)}
                  className="absolute inset-0 w-full h-full object-contain bg-black"
                />

                {/* Top clipped layer: Version A (Older) */}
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

                {/* Vertical draggable wipe divider line */}
                <div
                  style={{ left: `${wipePct}%` }}
                  className="pointer-events-none absolute inset-y-0 -translate-x-1/2 w-[2px] bg-[#FFC557] shadow-[0_0_16px_rgba(255,197,87,0.9)] flex items-center justify-center"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFC557] text-[#111428] font-extrabold text-[11px] shadow-xl border-2 border-white">
                    ⇔
                  </span>
                </div>

                {/* Labels */}
                <span className="pointer-events-none absolute top-3 left-3 rounded-lg bg-sky-500/85 backdrop-blur px-2.5 py-1 text-[11px] font-bold text-[#07131d] shadow">
                  A · {versionA?.label} (Anterior)
                </span>
                <span className="pointer-events-none absolute top-3 right-3 rounded-lg bg-[#FF6F57]/90 backdrop-blur px-2.5 py-1 text-[11px] font-bold text-white shadow">
                  B · {versionB?.label} (Nueva)
                </span>
              </div>
            ) : (
              /* SIDE-BY-SIDE (Vertical 9:16 default) OR STACKED */
              <div
                className={`w-full h-full flex items-center justify-center gap-3 min-h-0 ${
                  layout === 'stack' ? 'flex-col' : 'flex-row'
                }`}
              >
                {/* CLIP A (Older — Left / Top) */}
                <div className="relative flex-1 min-w-0 min-h-0 h-full max-h-full flex flex-col items-center justify-center rounded-2xl border border-sky-400/35 bg-black overflow-hidden shadow-xl">
                  <video
                    ref={videoARef}
                    src={versionA?.media_url}
                    playsInline
                    onLoadedMetadata={handleLoadedMeta}
                    className="max-w-full max-h-full w-auto h-full object-contain"
                  />
                  <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-lg bg-sky-500/90 backdrop-blur px-2.5 py-1 text-[11px] font-bold text-[#07131d] shadow">
                    <span>A · {versionA?.label}</span>
                    {audioSource === 'a' && <Volume2 className="w-3.5 h-3.5" />}
                  </span>
                </div>

                {/* CLIP B (Newer — Right / Bottom) */}
                <div className="relative flex-1 min-w-0 min-h-0 h-full max-h-full flex flex-col items-center justify-center rounded-2xl border border-[#FF6F57]/45 bg-black overflow-hidden shadow-xl">
                  <video
                    ref={videoBRef}
                    src={versionB?.media_url}
                    playsInline
                    onLoadedMetadata={handleLoadedMeta}
                    onTimeUpdate={handleTimeSync}
                    onEnded={() => setIsPlaying(false)}
                    className="max-w-full max-h-full w-auto h-full object-contain"
                  />
                  <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#FF6F57]/92 backdrop-blur px-2.5 py-1 text-[11px] font-bold text-white shadow">
                    <span>B · {versionB?.label}</span>
                    {audioSource === 'b' && <Volume2 className="w-3.5 h-3.5" />}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* SINGLE SHARED TIMELINE WITH DUAL-COLOR MARKERS (A = Sky Blue, B = Coral) */}
          <div className="shrink-0 border-t border-white/10 bg-[#14172E] px-4 sm:px-6 py-3 space-y-2.5">
            <div className="relative pt-6 pb-2 select-none">
              {/* Top lane: Clip A markers (sky blue) */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-3">
                {duration > 0 &&
                  timedCommentsA.map((c) => {
                    const pct = Math.max(0, Math.min(100, ((c.timestamp_sec as number) / duration) * 100));
                    return (
                      <button
                        key={`cmpA-${c.id}`}
                        type="button"
                        onClick={() => seekBoth(c.timestamp_sec as number)}
                        style={{ left: `${pct}%` }}
                        title={`[A · ${versionA?.label}] ${formatTimecode(c.timestamp_sec as number)}: ${c.body}`}
                        className="pointer-events-auto absolute top-0 -translate-x-1/2 w-2.5 h-2.5 rounded-sm bg-sky-400 border border-[#07131d] shadow hover:scale-125 transition cursor-pointer"
                      />
                    );
                  })}
              </div>

              {/* Bottom lane: Clip B markers (coral) */}
              <div className="pointer-events-none absolute inset-x-0 top-3 h-3">
                {duration > 0 &&
                  timedCommentsB.map((c) => {
                    const pct = Math.max(0, Math.min(100, ((c.timestamp_sec as number) / duration) * 100));
                    return (
                      <button
                        key={`cmpB-${c.id}`}
                        type="button"
                        onClick={() => seekBoth(c.timestamp_sec as number)}
                        style={{ left: `${pct}%` }}
                        title={`[B · ${versionB?.label}] ${formatTimecode(c.timestamp_sec as number)}: ${c.body}`}
                        className="pointer-events-auto absolute top-0 -translate-x-1/2 w-2.5 h-2.5 rounded-sm bg-[#FF6F57] border border-white/60 shadow hover:scale-125 transition cursor-pointer"
                      />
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
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 via-[#FFC557] to-[#FF6F57]"
                  />
                  <span
                    style={{ left: `${duration > 0 ? (currentTime / duration) * 100 : 0}%` }}
                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white ring-2 ring-[#14172E] shadow-lg"
                  />
                </div>
              </div>
            </div>

            {/* SHARED TRANSPORT + AUDIO SOURCE SELECTOR */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-white">
                  {formatTimecode(currentTime)}{' '}
                  <span className="text-zinc-400 font-normal">/ {formatTimecode(duration)}</span>
                </span>
                <div className="hidden sm:flex items-center gap-2 text-[10.5px] text-zinc-400">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-sm bg-sky-400" /> A ({timedCommentsA.length})
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#FF6F57]" /> B ({timedCommentsB.length})
                  </span>
                </div>
              </div>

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

              {/* AUDIO SOURCE TOGGLE: A | B | Mute */}
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center rounded-xl border border-white/12 bg-[#0D1020] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setAudioSource('a')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                      audioSource === 'a'
                        ? 'bg-sky-400 text-[#07131d]'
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
                        ? 'bg-[#FF6F57] text-white'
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

        {/* DUAL-COLUMN COMMENTS SIDEBAR (Clip A left | Clip B right) + Quick Composer */}
        {showComments && (
          <aside className="w-full lg:w-[440px] xl:w-[480px] shrink-0 border-t lg:border-t-0 lg:border-l border-white/12 bg-[#101326] flex flex-col max-h-[42vh] lg:max-h-none min-h-0">
            <div className="grid grid-cols-2 border-b border-white/10 text-xs font-bold shrink-0">
              <div className="px-3 py-2.5 border-r border-white/10 flex items-center justify-between text-sky-300 bg-sky-500/[0.06]">
                <span>Clip A · {versionA?.label}</span>
                <span className="font-mono text-[11px] opacity-80">{commentsA.length}</span>
              </div>
              <div className="px-3 py-2.5 flex items-center justify-between text-[#FF8C78] bg-[#FF6F57]/[0.06]">
                <span>Clip B · {versionB?.label}</span>
                <span className="font-mono text-[11px] opacity-80">{commentsB.length}</span>
              </div>
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-2 divide-x divide-white/10 overflow-y-auto">
              {/* Column A */}
              <div className="p-2.5 space-y-2 overflow-y-auto">
                {loadingComments ? (
                  <p className="text-[11px] text-zinc-500 text-center py-4">Cargando…</p>
                ) : commentsA.length === 0 ? (
                  <p className="text-[11px] text-zinc-500 text-center py-4">Sin comentarios en A.</p>
                ) : (
                  commentsA.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        if (c.timestamp_sec != null) seekBoth(c.timestamp_sec);
                      }}
                      className="w-full text-left rounded-xl border border-sky-400/20 bg-sky-500/[0.05] hover:border-sky-400/50 p-2.5 space-y-1 transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px]">
                        <span className="font-semibold text-zinc-200 truncate">
                          {cleanAuthor(c.author_name)}
                        </span>
                        <span className="font-mono font-bold text-sky-300 shrink-0">
                          {c.timestamp_sec != null ? formatTimecode(c.timestamp_sec) : 'Gral'}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-zinc-200 leading-snug line-clamp-4">
                        {c.body}
                      </p>
                    </button>
                  ))
                )}
              </div>

              {/* Column B */}
              <div className="p-2.5 space-y-2 overflow-y-auto">
                {loadingComments ? (
                  <p className="text-[11px] text-zinc-500 text-center py-4">Cargando…</p>
                ) : commentsB.length === 0 ? (
                  <p className="text-[11px] text-zinc-500 text-center py-4">Sin comentarios en B.</p>
                ) : (
                  commentsB.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        if (c.timestamp_sec != null) seekBoth(c.timestamp_sec);
                      }}
                      className="w-full text-left rounded-xl border border-[#FF6F57]/25 bg-[#FF6F57]/[0.06] hover:border-[#FF6F57]/55 p-2.5 space-y-1 transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px]">
                        <span className="font-semibold text-zinc-200 truncate">
                          {cleanAuthor(c.author_name)}
                        </span>
                        <span className="font-mono font-bold text-[#FF8C78] shrink-0">
                          {c.timestamp_sec != null ? formatTimecode(c.timestamp_sec) : 'Gral'}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-zinc-200 leading-snug line-clamp-4">
                        {c.body}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* QUICK COMPOSER TARGETING A OR B AT CURRENT SYNCED TIMECODE */}
            <form
              onSubmit={handleSubmitCompareComment}
              className="shrink-0 border-t border-white/10 bg-[#0B0E1D] p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="inline-flex items-center rounded-lg border border-white/12 bg-black/35 p-0.5">
                  <button
                    type="button"
                    onClick={() => setComposerTarget('a')}
                    className={`px-2 py-0.5 rounded font-semibold transition cursor-pointer ${
                      composerTarget === 'a'
                        ? 'bg-sky-400 text-[#07131d]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    En A ({versionA?.label})
                  </button>
                  <button
                    type="button"
                    onClick={() => setComposerTarget('b')}
                    className={`px-2 py-0.5 rounded font-semibold transition cursor-pointer ${
                      composerTarget === 'b'
                        ? 'bg-[#FF6F57] text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    En B ({versionB?.label})
                  </button>
                </div>
                <span className="font-mono text-[#FFC557]">
                  {formatTimecode(currentTime)}
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  placeholder={`Nota rápida como ${cleanAuthor(reviewerName || 'David')}…`}
                  className="flex-1 min-w-0 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FFC557]"
                />
                <button
                  type="submit"
                  disabled={!composerText.trim() || submitting}
                  className="inline-flex items-center justify-center rounded-xl bg-[#FFC557] hover:bg-[#ffd075] px-3 text-[#111428] cursor-pointer disabled:opacity-40"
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
