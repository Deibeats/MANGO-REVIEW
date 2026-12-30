'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clapperboard,
  Clock,
  Cloud,
  Download,
  Eraser,
  ExternalLink,
  Eye,
  EyeOff,
  FileDown,
  FileText,
  Film,
  GitCompareArrows,
  Image as ImageIcon,
  Info,
  Layers,
  Link2,
  Loader2,
  Lock,
  MapPin,
  Maximize2,
  MessageSquare,
  MousePointerClick,
  Paperclip,
  Pause,
  Pencil,
  Pin,
  Play,
  Plus,
  Repeat,
  Reply,
  RotateCcw,
  Send,
  Shield,
  SkipBack,
  SkipForward,
  Square,
  Trash2,
  Undo2,
  User,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import AnnotationOverlay, { type InteractionMode } from './AnnotationOverlay';
import PdfPageCanvas from './PdfPageCanvas';
import VersionCompareModal from './VersionCompareModal';
import { formatTimecode } from '@/lib/premiere-export';
import type { MediaTechInfo } from '@/lib/media-info';
import {
  putFileToPresignedUrl,
  smartUploadReviewFile,
  type DirectPresignResponse,
  type UploadProgressInfo,
} from '@/lib/upload-client';
import { buildPublicShareUrl } from '@/lib/public-url';
import type {
  AiReviewRule,
  AnnotationPoint,
  AnnotationShape,
  Asset,
  AssetStatus,
  AssetVersion,
  CommentAttachment,
  ReviewComment,
} from '@/lib/types';

const AI_FOCUS_PRESETS = [
  'Encuadre y rostros',
  'Acción y valor de toma',
  'Cámara, foco y movimiento',
  'Ritmo y duración (~2s / promedio)',
  'Audio y nivel de voces',
  'Ortografía en textos',
  'Color / S-Log3',
  'Marca, logos y EPP',
];

const AI_RULE_CATEGORIES = [
  'General',
  'Encuadre / Rostros',
  'Acción / Toma',
  'Cámara / Foco',
  'Ritmo / Corte',
  'Audio',
  'Color / S-Log3',
  'Marca / EPP',
  'Gráficos / Texto',
];

function stripLegacySeverityPrefix(text: string): { clean: string; highPriority: boolean } {
  const highPriority = /^\[Prioridad alta\]\s*/i.test(text);
  const clean = text
    .replace(/^\[(Sugerencia|Prioridad alta|Prioridad media|Prioridad baja)\]\s*/i, '')
    .trim();
  return { clean: clean || text, highPriority };
}

function AutoGrowTextarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight + 2, 68)}px`;
  }, [props.value]);
  return (
    <textarea
      {...props}
      ref={ref}
      rows={1}
      className={`${props.className || ''} resize-none overflow-hidden`}
    />
  );
}

function parseTimecodeToSeconds(tc: string): number | null {
  const parts = tc.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n))) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

function renderInlineTimecodes(
  line: string,
  onSeek: ((sec: number) => void) | null
): React.ReactNode {
  if (!onSeek) return line;
  const regex = /\b(\d{1,2}:\d{2}(?::\d{2})?)\b/g;
  const out: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      out.push(line.slice(lastIndex, match.index));
    }
    const token = match[1];
    const sec = parseTimecodeToSeconds(token);
    if (sec != null) {
      out.push(
        <button
          key={`${match.index}-${token}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSeek(sec);
          }}
          title={`Ir a ${token}`}
          className="inline-flex items-center font-mono text-[12px] font-semibold text-[#FFC557] bg-[#FFC557]/12 hover:bg-[#FFC557]/25 border border-[#FFC557]/25 rounded px-1 py-0.2 mx-0.5 align-baseline transition cursor-pointer"
        >
          {token}
        </button>
      );
    } else {
      out.push(token);
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < line.length) {
    out.push(line.slice(lastIndex));
  }
  return out.length > 0 ? out : line;
}

function renderCommentBody(
  text: string,
  onSeek: ((sec: number) => void) | null,
  emphasizeFirstLine: boolean
): React.ReactNode {
  const lines = text.split('\n');
  if (emphasizeFirstLine && lines.length >= 2) {
    const [first, ...rest] = lines;
    return (
      <>
        <span className="block font-semibold text-white mb-0.5">
          {renderInlineTimecodes(first, onSeek)}
        </span>
        <span className="block text-zinc-200/95">
          {rest.map((ln, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <br />}
              {renderInlineTimecodes(ln, onSeek)}
            </React.Fragment>
          ))}
        </span>
      </>
    );
  }
  return lines.map((ln, idx) => (
    <React.Fragment key={idx}>
      {idx > 0 && <br />}
      {renderInlineTimecodes(ln, onSeek)}
    </React.Fragment>
  ));
}

const DRAW_COLORS = [
  { name: 'Coral Mango', value: '#FF6F57' },
  { name: 'Amarillo Mango', value: '#FFC557' },
  { name: 'Cyan', value: '#06B6D4' },
  { name: 'Verde', value: '#22C55E' },
  { name: 'Blanco', value: '#FFFFFF' },
];

const SPEEDS = [0.25, 0.5, 1, 1.5, 2];

function formatBitrate(bps: number | null | undefined): string {
  if (!bps || bps <= 0) return '—';
  if (bps >= 1_000_000) return `${(bps / 1_000_000).toFixed(2)} Mbps`;
  return `${Math.round(bps / 1000)} kbps`;
}

function formatAudioChannels(ch: number | null | undefined): string {
  if (!ch) return '';
  if (ch === 1) return 'Mono';
  if (ch === 2) return 'Estéreo';
  if (ch === 6) return '5.1';
  return `${ch} canales`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function cleanAuthorName(name: string): string {
  return name.replace(/\s*\(\s*MANGO\s*AMARGO\s*\)\s*/gi, '').trim() || name;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function isPdfAttachment(att: CommentAttachment): boolean {
  return (
    att.mime_type === 'application/pdf' ||
    att.original_filename.toLowerCase().endsWith('.pdf')
  );
}

export default function ReviewWorkspace({
  initialAsset,
  isStudio,
  shareToken,
}: {
  initialAsset: Asset;
  isStudio: boolean;
  shareToken: string;
}) {
  const [asset, setAsset] = useState<Asset>(initialAsset);
  const versions = useMemo(
    () =>
      [...(asset.versions || [])].sort(
        (a, b) => a.version_number - b.version_number
      ),
    [asset.versions]
  );
  const [selectedVersionId, setSelectedVersionId] = useState<string>(
    versions[versions.length - 1]?.id || ''
  );
  const currentVersion: AssetVersion | undefined = useMemo(
    () => versions.find((v) => v.id === selectedVersionId) || versions[versions.length - 1],
    [versions, selectedVersionId]
  );
  const [videoLoadError, setVideoLoadError] = useState(false);

  // Always default to the newest version whenever asset loads or updates
  useEffect(() => {
    if (versions.length > 0 && !versions.some((v) => v.id === selectedVersionId)) {
      setSelectedVersionId(versions[versions.length - 1].id);
    }
  }, [versions, selectedVersionId]);

  useEffect(() => {
    setVideoLoadError(false);
  }, [currentVersion?.media_url]);

  // Admin preview mode: lets David see EXACTLY what his client sees (no Studio link, no Premiere, no delete)
  const [clientPreviewMode, setClientPreviewMode] = useState(false);
  const effectiveStudio = isStudio && !clientPreviewMode;

  // Reviewer identity (no account required — stored in localStorage)
  const [reviewerName, setReviewerName] = useState<string>('');
  const [showNameModal, setShowNameModal] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const pendingActionRef = useRef<((name: string) => void) | null>(null);

  useEffect(() => {
    const stored = window.localStorage.getItem('mango_reviewer_name');
    if (stored) {
      // Clean any legacy "(MANGOAMARGO)" or "(MANGO AMARGO)" suffix
      const normalized = cleanAuthorName(stored);
      if (normalized !== stored) {
        window.localStorage.setItem('mango_reviewer_name', normalized);
      }
      setReviewerName(normalized);
    } else if (isStudio) {
      setReviewerName('David');
    }
  }, [isStudio]);

  const ensureReviewerName = useCallback(
    (action: (name: string) => void) => {
      if (reviewerName.trim()) {
        action(reviewerName.trim());
      } else {
        pendingActionRef.current = action;
        setNameInput('');
        setShowNameModal(true);
      }
    },
    [reviewerName]
  );

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nameInput.trim();
    if (!clean) return;
    setReviewerName(clean);
    window.localStorage.setItem('mango_reviewer_name', clean);
    setShowNameModal(false);
    const pending = pendingActionRef.current;
    pendingActionRef.current = null;
    if (pending) pending(clean);
  };

  // Comments state
  const [comments, setComments] = useState<ReviewComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [filterTab, setFilterTab] = useState<'open' | 'resolved' | 'all'>('open');
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);

  // Draggable magnetic scrubber + Cuadro Sinóptico timeline layout state
  const scrubberTrackRef = useRef<HTMLDivElement | null>(null);
  const [trackWidthPx, setTrackWidthPx] = useState<number>(680);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [snappedMarkerId, setSnappedMarkerId] = useState<string | null>(null);
  const [hoveredMarkerId, setHoveredMarkerId] = useState<string | null>(null);

  // Compact grouped bottom toolbar popovers (Drawing tools & Color picker)
  const [showDrawToolsMenu, setShowDrawToolsMenu] = useState(false);
  const [showColorMenu, setShowColorMenu] = useState(false);

  // Measure live scrubber track pixel width for crisp elbow-connector math
  useEffect(() => {
    const el = scrubberTrackRef.current;
    if (!el) return;
    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 40) setTrackWidthPx(w);
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [asset.media_type]);

  // Close compact drawing/color popovers on outside click or Escape
  useEffect(() => {
    if (!showDrawToolsMenu && !showColorMenu) return;
    const closeOnOutside = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-toolbar-popover="true"]')) return;
      setShowDrawToolsMenu(false);
      setShowColorMenu(false);
    };
    const closeOnEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowDrawToolsMenu(false);
        setShowColorMenu(false);
      }
    };
    document.addEventListener('pointerdown', closeOnOutside);
    window.addEventListener('keydown', closeOnEsc);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside);
      window.removeEventListener('keydown', closeOnEsc);
    };
  }, [showDrawToolsMenu, showColorMenu]);

  // Mobile-optimized review UX (< lg): single-comment focus mode, fine finger pencil & harmonic keyboard handling
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [mobileCommentsMode, setMobileCommentsMode] = useState<'single' | 'all'>('single');
  const [immersiveMode, setImmersiveMode] = useState(false);
  const [mobileKeyboardInset, setMobileKeyboardInset] = useState(0);
  const mobileFeedAnchorRef = useRef<HTMLDivElement | null>(null);
  const scrollBeforeKeyboardRef = useRef<number | null>(null);
  const keyboardRestoreTimerRef = useRef<number | null>(null);

  const enterImmersiveMode = useCallback(() => {
    setImmersiveMode(true);
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // iOS Safari fallback: fixed full-viewport app mode still works seamlessly
    }
  }, []);

  const exitImmersiveMode = useCallback(() => {
    setImmersiveMode(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        // Keep user in sync if they pressed browser Escape in native fullscreen
        setImmersiveMode((cur) => (cur ? false : cur));
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && immersiveMode) {
        exitImmersiveMode();
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKey);
    };
  }, [immersiveMode, exitImmersiveMode]);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Track virtual mobile keyboard height smoothly via VisualViewport API
  useEffect(() => {
    if (!isMobileViewport) {
      setMobileKeyboardInset(0);
      return;
    }
    const vv = window.visualViewport;
    if (!vv) return;
    const updateInset = () => {
      const keyboardPx = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      setMobileKeyboardInset(keyboardPx > 90 ? keyboardPx : 0);
    };
    vv.addEventListener('resize', updateInset);
    vv.addEventListener('scroll', updateInset);
    return () => {
      vv.removeEventListener('resize', updateInset);
      vv.removeEventListener('scroll', updateInset);
    };
  }, [isMobileViewport]);

  const handleMobileFieldFocus = useCallback(
    (el: HTMLElement | null) => {
      if (!isMobileViewport || !el) return;
      if (keyboardRestoreTimerRef.current != null) {
        window.clearTimeout(keyboardRestoreTimerRef.current);
        keyboardRestoreTimerRef.current = null;
      }
      if (scrollBeforeKeyboardRef.current === null) {
        scrollBeforeKeyboardRef.current = window.scrollY;
      }
      window.setTimeout(() => {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 220);
    },
    [isMobileViewport]
  );

  const restoreMobileScrollAfterKeyboard = useCallback(() => {
    if (!isMobileViewport) return;
    if (keyboardRestoreTimerRef.current != null) {
      window.clearTimeout(keyboardRestoreTimerRef.current);
    }
    keyboardRestoreTimerRef.current = window.setTimeout(() => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
      if (scrollBeforeKeyboardRef.current !== null) {
        const targetTop = scrollBeforeKeyboardRef.current;
        scrollBeforeKeyboardRef.current = null;
        window.scrollTo({ top: targetTop, behavior: 'smooth' });
      }
    }, 140);
  }, [isMobileViewport]);

  // Media player state (Video)
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [loop, setLoop] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [fps, setFps] = useState<number>(currentVersion?.fps || 24);
  const [techInfo, setTechInfo] = useState<MediaTechInfo | null>(null);
  const [videoDimensions, setVideoDimensions] = useState<{ w: number; h: number } | null>(null);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [infoHoverOpen, setInfoHoverOpen] = useState(false);
  const infoHoverTimerRef = useRef<number | null>(null);

  const handleInfoEnter = useCallback(() => {
    if (infoHoverTimerRef.current !== null) {
      window.clearTimeout(infoHoverTimerRef.current);
      infoHoverTimerRef.current = null;
    }
    setInfoHoverOpen(true);
  }, []);

  const handleInfoLeave = useCallback(() => {
    if (infoHoverTimerRef.current !== null) {
      window.clearTimeout(infoHoverTimerRef.current);
    }
    infoHoverTimerRef.current = window.setTimeout(() => {
      setInfoHoverOpen(false);
      infoHoverTimerRef.current = null;
    }, 200);
  }, []);

  useEffect(() => {
    return () => {
      if (infoHoverTimerRef.current !== null) {
        window.clearTimeout(infoHoverTimerRef.current);
      }
    };
  }, []);

  // Image & PDF state
  const [zoom, setZoom] = useState(1);
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfTotalPages, setPdfTotalPages] = useState(1);

  // Annotation / Draft state + full undo history stack (so "Limpiar" can be undone step-by-step!)
  const [drawMode, setDrawMode] = useState<InteractionMode>('pin');
  const [drawColor, setDrawColor] = useState<string>(DRAW_COLORS[0].value);
  const [draftPin, setDraftPin] = useState<AnnotationPoint | null>(null);
  const [draftShapes, setDraftShapes] = useState<AnnotationShape[]>([]);
  const [shapeHistory, setShapeHistory] = useState<AnnotationShape[][]>([]);
  const draftShapesRef = useRef<AnnotationShape[]>([]);
  const shapeHistoryRef = useRef<AnnotationShape[][]>([]);

  const handleAddDraftShape = useCallback((shape: AnnotationShape) => {
    const prev = draftShapesRef.current;
    const nextHist = [...shapeHistoryRef.current.slice(-29), prev];
    shapeHistoryRef.current = nextHist;
    setShapeHistory(nextHist);
    const next = [...prev, shape];
    draftShapesRef.current = next;
    setDraftShapes(next);
  }, []);

  const handleClearDraftShapes = useCallback(() => {
    const prev = draftShapesRef.current;
    if (prev.length === 0) return;
    const nextHist = [...shapeHistoryRef.current.slice(-29), prev];
    shapeHistoryRef.current = nextHist;
    setShapeHistory(nextHist);
    draftShapesRef.current = [];
    setDraftShapes([]);
  }, []);

  const handleUndoDraftShape = useCallback(() => {
    const hist = shapeHistoryRef.current;
    if (hist.length === 0) return;
    const previous = hist[hist.length - 1];
    const nextHist = hist.slice(0, -1);
    shapeHistoryRef.current = nextHist;
    setShapeHistory(nextHist);
    draftShapesRef.current = previous;
    setDraftShapes(previous);
  }, []);

  const resetDraftShapesAndHistory = useCallback(() => {
    shapeHistoryRef.current = [];
    setShapeHistory([]);
    draftShapesRef.current = [];
    setDraftShapes([]);
  }, []);
  const [includeTimestamp, setIncludeTimestamp] = useState(true);
  const [draftText, setDraftText] = useState('');
  const [draftFiles, setDraftFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const attachInputRef = useRef<HTMLInputElement | null>(null);

  // Replies state
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  // Menus & Modals
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [exportIncludeResolved, setExportIncludeResolved] = useState(false);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [lightboxAtt, setLightboxAtt] = useState<CommentAttachment | null>(null);

  // Studio quick version upload inside viewer
  const [showUploadVersion, setShowUploadVersion] = useState(false);
  const [newVersionFile, setNewVersionFile] = useState<File | null>(null);
  const [newVersionNotes, setNewVersionNotes] = useState('');
  const [uploadingVer, setUploadingVer] = useState(false);
  const [versionProgress, setVersionProgress] = useState<UploadProgressInfo | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const loadComments = useCallback(async (versionId: string) => {
    if (!versionId) return;
    setLoadingComments(true);
    try {
      const res = await fetch(`/api/versions/${encodeURIComponent(versionId)}/comments`);
      if (res.ok) {
        const data = await res.json();
        setComments(data.comments || []);
      }
    } finally {
      setLoadingComments(false);
    }
  }, []);

  useEffect(() => {
    if (currentVersion?.id) {
      loadComments(currentVersion.id);
      setActiveCommentId(null);
      setDraftPin(null);
      resetDraftShapesAndHistory();
      setCurrentTime(0);
      setPdfPage(1);
      setFps(currentVersion.fps || 24);
      setTechInfo(null);
      setVideoDimensions(null);

      // Auto-detect real file FPS, resolution, bitrate, and codecs from server metadata parser
      let cancelled = false;
      fetch(`/api/versions/${encodeURIComponent(currentVersion.id)}/info`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { info?: MediaTechInfo } | null) => {
          if (cancelled || !data?.info) return;
          setTechInfo(data.info);
          if (data.info.fps && data.info.fps > 0) {
            setFps(data.info.fps);
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }
  }, [currentVersion?.id, currentVersion?.fps, loadComments]);

  // Frame counter calculations (fixed to video's real FPS)
  const fpsInt = Math.max(1, Math.round(fps));
  const totalFrameNumber = Math.max(0, Math.round(currentTime * fps));
  const frameInSecond = totalFrameNumber % fpsInt;
  const displayFpsLabel = techInfo?.fpsExact || `${Number.isInteger(fps) ? fps : fps.toFixed(2)} fps`;

  // Clear active comment cleanly whenever playhead moves away from its marked frame
  const clearActiveSelection = useCallback(() => {
    setActiveCommentId(null);
  }, []);

  // Clear any abandoned draftPin if user keeps navigating/playing OR clicks anywhere outside overlay & composer
  const clearUnusedDraftPin = useCallback(() => {
    if (!draftText.trim() && draftFiles.length === 0 && draftShapes.length === 0) {
      setDraftPin(null);
    }
  }, [draftText, draftFiles.length, draftShapes.length]);

  useEffect(() => {
    if (!draftPin) return;
    const onGlobalPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      // Keep draftPin alive while clicking inside the video overlay, composer, or drawing toolbar
      if (
        target.closest('[data-pin-stage="true"]') ||
        target.closest('[data-comment-composer="true"]') ||
        target.closest('[data-toolbar-popover="true"]')
      ) {
        return;
      }
      clearUnusedDraftPin();
    };
    document.addEventListener('pointerdown', onGlobalPointerDown);
    return () => document.removeEventListener('pointerdown', onGlobalPointerDown);
  }, [draftPin, clearUnusedDraftPin]);

  const seekTo = useCallback(
    (sec: number, keepActiveComment = false) => {
      const vid = videoRef.current;
      if (!vid) return;
      vid.pause();
      if (!keepActiveComment) {
        setActiveCommentId(null);
      }
      clearUnusedDraftPin();
      const clamped = Math.max(0, Math.min(vid.duration || sec, sec));
      vid.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [clearUnusedDraftPin]
  );

  const togglePlay = useCallback(() => {
    const vid = videoRef.current;
    if (!vid) return;
    clearUnusedDraftPin();
    if (vid.paused) {
      setActiveCommentId(null);
      vid.play();
    } else {
      vid.pause();
    }
  }, [clearUnusedDraftPin]);

  const stepFrame = useCallback(
    (delta: number) => {
      const vid = videoRef.current;
      if (!vid) return;
      vid.pause();
      setActiveCommentId(null);
      clearUnusedDraftPin();
      const next = Math.max(0, Math.min(vid.duration || 0, vid.currentTime + delta / fps));
      vid.currentTime = next;
      setCurrentTime(next);
    },
    [fps, clearUnusedDraftPin]
  );

  // Press-and-hold progressive acceleration on frame-step buttons (tap = 1 frame; hold = ramps up to 1x speed)
  const holdTimerRef = useRef<number | null>(null);
  const holdRafRef = useRef<number | null>(null);

  const stopHoldScrub = useCallback(() => {
    if (holdTimerRef.current != null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (holdRafRef.current != null) {
      window.cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
  }, []);

  const startHoldScrub = useCallback(
    (dir: -1 | 1) => {
      stopHoldScrub();
      stepFrame(dir);
      holdTimerRef.current = window.setTimeout(() => {
        const vid = videoRef.current;
        if (!vid) return;
        vid.pause();
        const holdStart = performance.now();
        let lastTs = holdStart;

        const tick = (now: number) => {
          const dt = Math.min(0.1, (now - lastTs) / 1000);
          lastTs = now;
          const heldSec = (now - holdStart) / 1000;
          // Ramp smoothly from 0.25x (~6 fps) up to 1.0x real-time over ~1.4 seconds
          const speed = Math.min(1.0, 0.25 + (heldSec / 1.4) * 0.75);
          const next = Math.max(0, Math.min(vid.duration || 0, vid.currentTime + dir * dt * speed));
          vid.currentTime = next;
          setCurrentTime(next);
          if ((dir < 0 && next <= 0) || (dir > 0 && vid.duration && next >= vid.duration)) {
            stopHoldScrub();
            return;
          }
          holdRafRef.current = window.requestAnimationFrame(tick);
        };
        holdRafRef.current = window.requestAnimationFrame(tick);
      }, 220);
    },
    [stepFrame, stopHoldScrub]
  );

  useEffect(() => {
    return () => stopHoldScrub();
  }, [stopHoldScrub]);

  // Video keyboard shortcuts
  useEffect(() => {
    if (asset.media_type !== 'video') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const vid = videoRef.current;
      if (!vid) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        stepFrame(-1);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        stepFrame(1);
      } else if (e.key.toLowerCase() === 'j') {
        seekTo(vid.currentTime - 5);
      } else if (e.key.toLowerCase() === 'l') {
        seekTo(vid.currentTime + 5);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [asset.media_type, togglePlay, stepFrame, seekTo]);

  const handleInteractionStart = () => {
    if (asset.media_type === 'video' && videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
    setActiveCommentId(null);
  };

  const handleSetDraftPin = (pt: AnnotationPoint) => {
    setDraftPin(pt);
    // Only auto-focus composer on desktop so mobile tapping never pops the virtual keyboard unexpectedly
    if (!isMobileViewport) {
      setTimeout(() => composerRef.current?.focus(), 40);
    }
  };

  const handleSelectComment = (comment: ReviewComment, scrollToMobileCard = false) => {
    clearUnusedDraftPin();
    setActiveCommentId(comment.id);
    if (asset.media_type === 'video' && comment.timestamp_sec != null) {
      seekTo(comment.timestamp_sec, true);
    } else if (asset.media_type === 'pdf' && comment.page_number != null) {
      setPdfPage(comment.page_number);
    }
    if (comment.resolved && filterTab === 'open') {
      setFilterTab('resolved');
    } else if (!comment.resolved && filterTab === 'resolved') {
      setFilterTab('open');
    }
    if (scrollToMobileCard && isMobileViewport) {
      window.setTimeout(() => {
        mobileFeedAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 80);
    }
  };

  // Frame-exact overlay visibility:
  // - If a specific comment is actively selected: show ONLY that comment (its pin # and its drawings).
  // - Otherwise (playing/scrubbing): show ONLY comments parked on this exact frame (±0.15s) or PDF page.
  const overlayComments = useMemo(() => {
    const pool = filterTab === 'open' ? comments.filter((c) => !c.resolved) : comments;

    if (activeCommentId) {
      const selected = comments.find((c) => c.id === activeCommentId);
      if (!selected) return [];
      if (
        asset.media_type === 'video' &&
        selected.timestamp_sec != null &&
        Math.abs(selected.timestamp_sec - currentTime) > 0.25
      ) {
        return [];
      }
      if (asset.media_type === 'pdf' && selected.page_number != null && selected.page_number !== pdfPage) {
        return [];
      }
      return [selected];
    }

    if (asset.media_type === 'video') {
      // Only show pins/lines on the exact frame where they were created (±0.15s)
      return pool.filter((c) => {
        if (c.timestamp_sec == null) return false;
        return Math.abs(c.timestamp_sec - currentTime) <= 0.15;
      });
    }
    if (asset.media_type === 'pdf') {
      return pool.filter((c) => c.page_number === pdfPage);
    }
    return pool;
  }, [comments, filterTab, asset.media_type, activeCommentId, currentTime, pdfPage]);

  // Mango Intelligence Video Review & Learning Criteria Memory (Studio only)
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiModalTab, setAiModalTab] = useState<'analyze' | 'rules'>('analyze');
  const [showDpGuide, setShowDpGuide] = useState(false);
  const [aiFocusAreas, setAiFocusAreas] = useState<string[]>([
    'Encuadre y rostros',
    'Acción y valor de toma',
    'Cámara, foco y movimiento',
    'Ritmo y duración (~2s / promedio)',
    'Audio y nivel de voces',
    'Ortografía en textos',
    'Color / S-Log3',
  ]);
  // Undo stack (Ctrl+Z) + discreet Studio Trash (Papelera) — zero confirmation popups!
  type UndoEntry =
    | { kind: 'delete'; items: ReviewComment[] }
    | { kind: 'edit'; commentId: string; prevBody: string };
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [trashComments, setTrashComments] = useState<ReviewComment[]>([]);
  const [showTrashPopover, setShowTrashPopover] = useState(false);
  const [undoBusy, setUndoBusy] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentBody, setEditingCommentBody] = useState('');

  useEffect(() => {
    if (!showTrashPopover) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-trash-popover="true"]')) return;
      setShowTrashPopover(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowTrashPopover(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [showTrashPopover]);
  const [aiScriptText, setAiScriptText] = useState('');
  const [aiCustomInstruction, setAiCustomInstruction] = useState('');
  const [aiRunning, setAiRunning] = useState(false);
  const [aiProgress, setAiProgress] = useState<{
    phase?: string;
    step: number;
    totalSteps: number;
    label: string;
    detail?: string;
    percent: number;
  } | null>(null);
  const [aiElapsedSec, setAiElapsedSec] = useState(0);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiRules, setAiRules] = useState<AiReviewRule[]>([]);
  const [loadingAiRules, setLoadingAiRules] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean>(true);
  const [newRuleText, setNewRuleText] = useState('');
  const [newRuleCategory, setNewRuleCategory] = useState('General');
  const [newRuleScope, setNewRuleScope] = useState<'global' | 'client'>('client');
  const [savingRule, setSavingRule] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [editingDraftBody, setEditingDraftBody] = useState('');
  const [learnModalComment, setLearnModalComment] = useState<ReviewComment | null>(null);
  const [learnRuleText, setLearnRuleText] = useState('');
  const [learnRuleCategory, setLearnRuleCategory] = useState('General');
  const [learnRuleScope, setLearnRuleScope] = useState<'global' | 'client'>('client');

  // Soft live background polling so comments from clients/editors appear automatically without reloading!
  useEffect(() => {
    const versionId = currentVersion?.id;
    if (!versionId) return;
    const interval = window.setInterval(() => {
      if (document.hidden || aiRunning || showCompareModal) return;
      if (editingCommentId || editingDraftId) return;
      fetch(`/api/versions/${encodeURIComponent(versionId)}/comments`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { comments?: ReviewComment[] } | null) => {
          if (data?.comments && Array.isArray(data.comments)) {
            setComments(data.comments);
          }
        })
        .catch(() => {});
    }, 10000);
    return () => window.clearInterval(interval);
  }, [currentVersion?.id, aiRunning, showCompareModal, editingCommentId, editingDraftId]);

  const loadAiRules = useCallback(async () => {
    if (!isStudio) return;
    setLoadingAiRules(true);
    try {
      const qs = asset.client_id ? `?clientId=${encodeURIComponent(asset.client_id)}` : '';
      const res = await fetch(`/api/ai-rules${qs}`, { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { rules?: AiReviewRule[]; geminiConfigured?: boolean };
        setAiRules(data.rules || []);
        if (typeof data.geminiConfigured === 'boolean') {
          setGeminiConfigured(data.geminiConfigured);
        }
      }
    } finally {
      setLoadingAiRules(false);
    }
  }, [isStudio, asset.client_id]);

  useEffect(() => {
    if (isStudio) {
      loadAiRules();
    }
  }, [isStudio, loadAiRules]);

  // Lock navigation / warn before closing tab + live elapsed timer while Mango Intelligence is running
  useEffect(() => {
    if (!aiRunning) {
      setAiElapsedSec(0);
      return;
    }
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setAiElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [aiRunning]);

  const handleRunAiReview = async () => {
    if (!currentVersion || aiRunning) return;
    setAiRunning(true);
    setAiError(null);
    setAiSummary(null);
    setAiProgress({
      phase: 'downloading',
      step: 1,
      totalSteps: 5,
      label: 'Conectando con Mango Intelligence',
      detail: 'Preparando sesión segura y cargando tu criterio cinematográfico…',
      percent: 6,
    });

    let completed = false;
    let failed = false;

    try {
      const res = await fetch(
        `/api/versions/${encodeURIComponent(currentVersion.id)}/ai-review`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            focusAreas: aiFocusAreas,
            scriptText: aiScriptText.trim() || undefined,
            customInstruction: aiCustomInstruction.trim() || undefined,
            replaceExistingDrafts: true,
          }),
        }
      );

      const contentType = res.headers.get('content-type') || '';

      if (!res.ok || !contentType.includes('application/x-ndjson') || !res.body) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setAiError(data.error || `No se pudo iniciar Mango Intelligence (código ${res.status}).`);
        failed = true;
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      const processLine = async (rawLine: string) => {
        const line = rawLine.trim();
        if (!line) return;
        let event: Record<string, unknown>;
        try {
          event = JSON.parse(line) as Record<string, unknown>;
        } catch {
          return;
        }

        if (event.type === 'progress') {
          setAiProgress({
            phase: typeof event.phase === 'string' ? event.phase : undefined,
            step: typeof event.step === 'number' ? event.step : 1,
            totalSteps: typeof event.totalSteps === 'number' ? event.totalSteps : 5,
            label: typeof event.label === 'string' ? event.label : 'Procesando entrega…',
            detail: typeof event.detail === 'string' ? event.detail : undefined,
            percent: typeof event.percent === 'number' ? event.percent : 15,
          });
        } else if (event.type === 'done') {
          completed = true;
          setAiProgress({
            phase: 'saving',
            step: 5,
            totalSteps: 5,
            label: 'Análisis completado',
            detail: `${Number(event.findingsCount ?? 0)} hallazgo(s) guardados en borrador privado`,
            percent: 100,
          });
          if (Array.isArray(event.comments)) {
            setComments(event.comments as ReviewComment[]);
          } else {
            await loadComments(currentVersion.id);
          }
          setAiSummary(
            typeof event.summary === 'string' && event.summary
              ? event.summary
              : 'Análisis completado.'
          );
          setFilterTab('open');
          showToast(
            `Mango Intelligence generó ${Number(event.findingsCount ?? 0)} nota(s) privadas para tu visto bueno`
          );
        } else if (event.type === 'error') {
          failed = true;
          setAiError(
            typeof event.error === 'string' && event.error
              ? event.error
              : 'Error inesperado durante el análisis de Mango Intelligence.'
          );
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          await processLine(line);
        }
      }
      if (buffer.trim()) {
        await processLine(buffer);
      }

      if (!completed && !failed) {
        // Connection closed early; refresh comments in case drafts finished saving on server
        await loadComments(currentVersion.id);
        setAiError(
          'La conexión se cerró antes de recibir el resumen final. Recargamos el timeline por si las notas ya se guardaron; si no aparecen, vuelve a ejecutar Mango Intelligence.'
        );
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Error de red al conectar con Mango Intelligence.');
    } finally {
      setAiRunning(false);
    }
  };

  const handlePublishAiDraft = async (commentId: string, bodyOverride?: string) => {
    if (!currentVersion) return;
    const res = await fetch(`/api/versions/${encodeURIComponent(currentVersion.id)}/ai-review`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'publish',
        commentId,
        body: bodyOverride,
        authorName: reviewerName || 'David',
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { comments?: ReviewComment[] };
      if (Array.isArray(data.comments)) setComments(data.comments);
      setEditingDraftId(null);
      setEditingDraftBody('');
      showToast('Comentario publicado ✓');
    }
  };

  const handlePublishAllAiDrafts = async () => {
    if (!currentVersion) return;
    const res = await fetch(`/api/versions/${encodeURIComponent(currentVersion.id)}/ai-review`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'publish_all',
        authorName: reviewerName || 'David',
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { publishedCount?: number; comments?: ReviewComment[] };
      if (Array.isArray(data.comments)) setComments(data.comments);
      showToast(`${data.publishedCount ?? 0} comentario(s) publicados ✓`);
    }
  };

  const restoreCommentToServer = useCallback(
    async (c: ReviewComment) => {
      if (!currentVersion) return;
      await fetch(`/api/versions/${encodeURIComponent(currentVersion.id)}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          author_name: c.author_name || (c.is_ai_draft ? 'Mango Intelligence' : reviewerName || 'David'),
          body: c.body,
          timestamp_sec: c.timestamp_sec,
          page_number: c.page_number,
          pin_x: c.pin_x,
          pin_y: c.pin_y,
          is_ai_draft: Boolean(c.is_ai_draft),
          ai_category: c.ai_category ?? null,
          annotations: c.annotations || [],
        }),
      });
    },
    [currentVersion, reviewerName]
  );

  const handleRestoreFromTrash = async (item: ReviewComment) => {
    if (!currentVersion || undoBusy) return;
    setUndoBusy(true);
    try {
      await restoreCommentToServer(item);
      setTrashComments((prev) => prev.filter((t) => t.id !== item.id));
      await loadComments(currentVersion.id);
      showToast('Comentario restaurado ✓');
    } finally {
      setUndoBusy(false);
    }
  };

  const handleUndo = useCallback(async () => {
    if (!currentVersion || undoBusy || undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setUndoBusy(true);
    try {
      setUndoStack((prev) => prev.slice(0, -1));
      if (last.kind === 'delete') {
        for (const item of last.items) {
          await restoreCommentToServer(item);
        }
        const restoredIds = new Set(last.items.map((i) => i.id));
        setTrashComments((prev) => prev.filter((t) => !restoredIds.has(t.id)));
        await loadComments(currentVersion.id);
        showToast(
          last.items.length > 1
            ? `Deshecho · ${last.items.length} notas restauradas ✓`
            : 'Deshecho · Nota restaurada ✓'
        );
      } else if (last.kind === 'edit') {
        const res = await fetch(`/api/comments/${encodeURIComponent(last.commentId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: last.prevBody }),
        });
        if (res.ok) {
          await loadComments(currentVersion.id);
          showToast('Edición deshecha ✓');
        }
      }
    } finally {
      setUndoBusy(false);
    }
  }, [currentVersion, undoBusy, undoStack, restoreCommentToServer, loadComments, showToast]);

  // Global Ctrl+Z / Cmd+Z undo shortcut: prioritizes local drawing stroke history (for everyone), then Studio comment undo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (shapeHistoryRef.current.length > 0) {
          e.preventDefault();
          handleUndoDraftShape();
          return;
        }
        if (effectiveStudio && undoStack.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [effectiveStudio, undoStack.length, handleUndo, handleUndoDraftShape]);

  const executeDiscardAllAiDrafts = async () => {
    if (!currentVersion || undoBusy) return;
    const draftsToRemove = comments.filter((c) => c.is_ai_draft);
    if (draftsToRemove.length === 0) return;
    setComments((prev) => prev.filter((c) => !c.is_ai_draft));
    setUndoStack((prev) => [...prev.slice(-19), { kind: 'delete', items: draftsToRemove }]);
    setTrashComments((prev) => [...draftsToRemove, ...prev].slice(0, 40));
    const res = await fetch(`/api/versions/${encodeURIComponent(currentVersion.id)}/ai-review`, {
      method: 'DELETE',
    });
    if (res.ok) {
      const data = (await res.json()) as { comments?: ReviewComment[] };
      if (Array.isArray(data.comments)) setComments(data.comments);
      showToast(`${draftsToRemove.length} nota(s) descartadas · Ctrl+Z para deshacer`);
    }
  };

  const handleAddAiRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleText.trim() || savingRule) return;
    setSavingRule(true);
    try {
      const res = await fetch('/api/ai-rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: newRuleScope === 'client' ? asset.client_id || null : null,
          category: newRuleCategory,
          rule_text: newRuleText.trim(),
          created_by: reviewerName || 'David',
        }),
      });
      if (res.ok) {
        setNewRuleText('');
        await loadAiRules();
        showToast('Criterio guardado en memoria de IA ✓');
      }
    } finally {
      setSavingRule(false);
    }
  };

  const handleSaveLearnFromComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!learnModalComment || !learnRuleText.trim() || savingRule) return;
    setSavingRule(true);
    try {
      const res = await fetch('/api/ai-rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: learnRuleScope === 'client' ? asset.client_id || null : null,
          category: learnRuleCategory,
          rule_text: learnRuleText.trim(),
          source_comment_id: learnModalComment.id,
          created_by: reviewerName || 'David',
        }),
      });
      if (res.ok) {
        setLearnModalComment(null);
        setLearnRuleText('');
        await loadAiRules();
        showToast('Criterio aprendido para futuras revisiones ✓');
      }
    } finally {
      setSavingRule(false);
    }
  };

  const handleDeleteAiRule = async (ruleId: string) => {
    const res = await fetch(`/api/ai-rules/${encodeURIComponent(ruleId)}`, { method: 'DELETE' });
    if (res.ok) {
      setAiRules((prev) => prev.filter((r) => r.id !== ruleId));
      showToast('Regla eliminada');
    }
  };

  const visibleComments = useMemo(
    () => (effectiveStudio ? comments : comments.filter((c) => !c.is_ai_draft)),
    [comments, effectiveStudio]
  );
  const aiDraftCount = useMemo(
    () => visibleComments.filter((c) => c.is_ai_draft).length,
    [visibleComments]
  );
  const openCount = useMemo(() => visibleComments.filter((c) => !c.resolved).length, [visibleComments]);
  const resolvedCount = useMemo(() => visibleComments.filter((c) => c.resolved).length, [visibleComments]);

  const filteredComments = useMemo(() => {
    let list = visibleComments;
    if (filterTab === 'open') list = list.filter((c) => !c.resolved);
    if (filterTab === 'resolved') list = list.filter((c) => c.resolved);
    return list;
  }, [visibleComments, filterTab]);

  // Smooth drag scrubber with adaptive precision magnetic snap to ALL comment markers + auto-activate on land!
  const scrubFromClientX = useCallback(
    (clientX: number, disableMagnet = false) => {
      const track = scrubberTrackRef.current;
      if (!track || duration <= 0) return;
      const rect = track.getBoundingClientRect();
      if (rect.width <= 0) return;
      const rawPx = Math.max(0, Math.min(rect.width, clientX - rect.left));
      let targetSec = (rawPx / rect.width) * duration;
      let snappedId: string | null = null;

      if (!disableMagnet) {
        const MAX_SNAP_RADIUS_PX = 11;
        const timedMarkers = visibleComments
          .filter((c) => c.timestamp_sec != null)
          .map((c) => ({
            id: c.id,
            sec: c.timestamp_sec as number,
            px: (Math.max(0, Math.min(duration, c.timestamp_sec as number)) / duration) * rect.width,
          }));

        let best: { id: string; sec: number; px: number; dist: number } | null = null;
        for (const m of timedMarkers) {
          const dist = Math.abs(m.px - rawPx);
          if (dist <= MAX_SNAP_RADIUS_PX && (!best || dist < best.dist)) {
            best = { ...m, dist };
          }
        }
        if (best) {
          // Adaptive radius: every pin (even nearby ones!) gets its own non-overlapping magnetic pull
          let nearestNeighborPx = Infinity;
          for (const m of timedMarkers) {
            if (m.id === best.id) continue;
            const d = Math.abs(m.px - best.px);
            if (d < nearestNeighborPx) nearestNeighborPx = d;
          }
          const adaptiveRadius = Math.min(
            MAX_SNAP_RADIUS_PX,
            Math.max(4, nearestNeighborPx * 0.44)
          );
          if (best.dist <= adaptiveRadius) {
            targetSec = best.sec;
            snappedId = best.id;
          }
        }
      }

      setSnappedMarkerId(snappedId);
      if (snappedId) {
        setActiveCommentId(snappedId);
      } else {
        setActiveCommentId(null);
      }
      seekTo(targetSec, Boolean(snappedId));
    },
    [duration, visibleComments, seekTo]
  );

  // Chronological timeline numbering (1, 2, 3... strictly left-to-right on the timeline!)
  const timelineNumberMap = useMemo(() => {
    const timed = visibleComments
      .filter((c) => !c.is_ai_draft && (c.timestamp_sec != null || c.page_number != null))
      .slice()
      .sort((a, b) => {
        const aVal = a.timestamp_sec ?? (a.page_number != null ? a.page_number * 1000 : 999999);
        const bVal = b.timestamp_sec ?? (b.page_number != null ? b.page_number * 1000 : 999999);
        if (aVal !== bVal) return aVal - bVal;
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      });
    const map: Record<string, number> = {};
    timed.forEach((c, idx) => {
      map[c.id] = idx + 1;
    });
    return map;
  }, [visibleComments]);

  // Filestage-style split: General comments pinned at top; timed comments strictly chronological left-to-right
  const generalComments = useMemo(
    () => filteredComments.filter((c) => !c.is_ai_draft && c.timestamp_sec == null && c.page_number == null),
    [filteredComments]
  );
  const timedComments = useMemo(
    () =>
      filteredComments
        .filter((c) => c.is_ai_draft || c.timestamp_sec != null || c.page_number != null)
        .slice()
        .sort((a, b) => {
          const aVal = a.timestamp_sec ?? (a.page_number != null ? a.page_number * 1000 : 999999);
          const bVal = b.timestamp_sec ?? (b.page_number != null ? b.page_number * 1000 : 999999);
          if (aVal !== bVal) return aVal - bVal;
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        }),
    [filteredComments]
  );

  // Cuadro Sinóptico Timeline Layout:
  // Every timed comment is ALWAYS shown as its own numbered square pin (1..N left-to-right).
  // Nearby pins join side-by-side into neat compact blocks with thin orthogonal leader lines
  // dropping down and routing cleanly to each comment's exact millisecond tick on the track.
  const timelineSynopticLayout = useMemo(() => {
    const empty = {
      width: Math.max(120, trackWidthPx),
      laneHeight: 46,
      chipSize: 24,
      blocks: [] as Array<{
        id: string;
        row: 0 | 1;
        left: number;
        width: number;
        items: Array<{
          comment: ReviewComment;
          rawX: number;
          chipCenterX: number;
          kneeY: number;
          chipBottomY: number;
        }>;
      }>,
      allItems: [] as Array<{
        comment: ReviewComment;
        rawX: number;
        chipCenterX: number;
        kneeY: number;
        chipBottomY: number;
        row: 0 | 1;
      }>,
    };

    if (duration <= 0) return empty;
    const width = Math.max(160, trackWidthPx);
    const sorted = visibleComments
      .filter((c) => c.timestamp_sec != null)
      .slice()
      .sort((a, b) => {
        const dt = (a.timestamp_sec ?? 0) - (b.timestamp_sec ?? 0);
        if (dt !== 0) return dt;
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      });

    if (sorted.length === 0) return empty;

    // Adapt chip size slightly for very dense timelines so every number stays crisp
    const chipSize = isMobileViewport
      ? sorted.length > 10
        ? 22
        : 25
      : sorted.length > 24
        ? 21
        : 24;
    const chipGap = 2;
    const blockPad = 2; // padding inside a multi-chip block container
    const blockGap = 6;
    const margin = 4;

    type WorkItem = { comment: ReviewComment; rawX: number };
    type WorkBlock = {
      items: WorkItem[];
      width: number;
      left: number;
    };

    const blockWidthFor = (count: number) =>
      count === 1
        ? chipSize
        : count * chipSize + (count - 1) * chipGap + blockPad * 2;

    const layoutRow = (rowItems: WorkItem[]): WorkBlock[] => {
      const blocks: WorkBlock[] = rowItems.map((it) => {
        const w = blockWidthFor(1);
        const left = Math.max(margin, Math.min(width - margin - w, it.rawX - w / 2));
        return { items: [it], width: w, left };
      });

      // Iteratively merge any adjacent blocks that collide into a single joined horizontal block
      let merged = true;
      let guard = 0;
      while (merged && guard < 120) {
        merged = false;
        guard++;
        for (let i = 0; i < blocks.length - 1; i++) {
          const a = blocks[i];
          const b = blocks[i + 1];
          if (a.left + a.width + blockGap > b.left) {
            const combinedItems = [...a.items, ...b.items];
            const combinedW = blockWidthFor(combinedItems.length);
            const avgX =
              combinedItems.reduce((acc, it) => acc + it.rawX, 0) / combinedItems.length;
            const left = Math.max(
              margin,
              Math.min(width - margin - combinedW, avgX - combinedW / 2)
            );
            blocks.splice(i, 2, {
              items: combinedItems,
              width: combinedW,
              left,
            });
            merged = true;
            break;
          }
        }
      }

      // Final gentle left-to-right clamp pass so nothing ever overflows right edge
      for (let i = 1; i < blocks.length; i++) {
        const prev = blocks[i - 1];
        if (blocks[i].left < prev.left + prev.width + blockGap) {
          blocks[i].left = prev.left + prev.width + blockGap;
        }
      }
      if (blocks.length > 0) {
        const last = blocks[blocks.length - 1];
        const overflow = last.left + last.width - (width - margin);
        if (overflow > 0) {
          for (let i = blocks.length - 1; i >= 0; i--) {
            blocks[i].left = Math.max(margin, blocks[i].left - overflow);
          }
        }
      }

      return blocks;
    };

    const allWork: WorkItem[] = sorted.map((comment) => ({
      comment,
      rawX: Math.max(
        margin + 2,
        Math.min(width - margin - 2, ((comment.timestamp_sec as number) / duration) * width)
      ),
    }));

    // Check if everything fits comfortably in 1 clean row; otherwise split neatly across 2 rows
    const totalNeeded = sorted.length * (chipSize + chipGap) + 16;
    const useTwoRows = totalNeeded > width - margin * 2;
    const row0Work = useTwoRows ? allWork.filter((_, idx) => idx % 2 === 0) : allWork;
    const row1Work = useTwoRows ? allWork.filter((_, idx) => idx % 2 === 1) : [];

    const stemZone = 18; // vertical space between bottom of bottom-row chip and timeline track
    const row0Top = useTwoRows ? chipSize + 10 : 2;
    const row1Top = 2;
    const laneHeight = row0Top + chipSize + stemZone;

    const finalizeBlocks = (rawBlocks: WorkBlock[], row: 0 | 1) => {
      const chipTopY = row === 0 ? row0Top : row1Top;
      const chipBottomY = chipTopY + chipSize + (row === 0 ? 0 : 0);
      return rawBlocks.map((blk) => {
        const isMulti = blk.items.length > 1;
        const startX = blk.left + (isMulti ? blockPad : 0);
        const withCenters = blk.items.map((it, idx) => ({
          ...it,
          chipCenterX: startX + idx * (chipSize + chipGap) + chipSize / 2,
        }));

        // Assign staggered elbow kneeY inside the stem zone so parallel leader lines never overlap
        const goingLeft = withCenters
          .map((it, idx) => ({ idx, dx: it.rawX - it.chipCenterX }))
          .filter((d) => d.dx < -1.5);
        const goingRight = withCenters
          .map((it, idx) => ({ idx, dx: it.rawX - it.chipCenterX }))
          .filter((d) => d.dx > 1.5);

        const kneeMap = new Map<number, number>();
        const yMin = row === 0 ? chipBottomY + 5 : chipBottomY + 4;
        const yMax = row === 0 ? laneHeight - 4 : row0Top - 3;

        // Going left: rightmost (inner) gets higher knee, leftmost (outer) gets lower knee → zero crossing!
        goingLeft.forEach((entry, order) => {
          const t =
            goingLeft.length <= 1
              ? 0.5
              : (goingLeft.length - 1 - order) / (goingLeft.length - 1);
          kneeMap.set(entry.idx, yMin + t * (yMax - yMin));
        });
        // Going right: leftmost (inner) gets higher knee, rightmost (outer) gets lower knee → zero crossing!
        goingRight.forEach((entry, order) => {
          const t = goingRight.length <= 1 ? 0.5 : order / (goingRight.length - 1);
          kneeMap.set(entry.idx, yMin + t * (yMax - yMin));
        });

        const finalizedItems = withCenters.map((it, idx) => ({
          comment: it.comment,
          rawX: it.rawX,
          chipCenterX: it.chipCenterX,
          chipBottomY,
          kneeY: kneeMap.get(idx) ?? (yMin + yMax) / 2,
        }));

        return {
          id: `blk_${row}_${blk.items[0].comment.id}`,
          row,
          left: blk.left,
          width: blk.width,
          items: finalizedItems,
        };
      });
    };

    const row0Blocks = finalizeBlocks(layoutRow(row0Work), 0);
    const row1Blocks = useTwoRows ? finalizeBlocks(layoutRow(row1Work), 1) : [];
    const blocks = [...row1Blocks, ...row0Blocks];
    const allItems = blocks.flatMap((blk) =>
      blk.items.map((it) => ({ ...it, row: blk.row }))
    );

    return { width, laneHeight, chipSize, blocks, allItems };
  }, [visibleComments, duration, trackWidthPx, isMobileViewport]);

  // Mobile single-comment view: ordered list + currently focused card
  const mobileOrderedComments = useMemo(
    () => [...generalComments, ...timedComments],
    [generalComments, timedComments]
  );
  const activeMobileIndex = useMemo(() => {
    if (mobileOrderedComments.length === 0) return -1;
    if (activeCommentId) {
      const idx = mobileOrderedComments.findIndex((c) => c.id === activeCommentId);
      if (idx >= 0) return idx;
    }
    return 0;
  }, [mobileOrderedComments, activeCommentId]);
  const activeMobileComment =
    activeMobileIndex >= 0 ? mobileOrderedComments[activeMobileIndex] : null;
  const isSingleMobileView = isMobileViewport && mobileCommentsMode === 'single';
  const displayedGeneralComments = useMemo(
    () =>
      isSingleMobileView
        ? generalComments.filter((c) => c.id === activeMobileComment?.id)
        : generalComments,
    [isSingleMobileView, generalComments, activeMobileComment?.id]
  );
  const displayedTimedComments = useMemo(
    () =>
      isSingleMobileView
        ? timedComments.filter((c) => c.id === activeMobileComment?.id)
        : timedComments,
    [isSingleMobileView, timedComments, activeMobileComment?.id]
  );

  const submitCommentWithAuthor = async (author: string) => {
    if (!currentVersion) return;
    if (!draftText.trim() && draftFiles.length === 0 && draftShapes.length === 0) return;

    setSubmitting(true);
    try {
      // Check if direct R2 upload is active for attachments (allows large reference videos on Vercel!)
      let usedDirectR2 = false;
      const r2UploadedAttachments: Array<{
        original_filename: string;
        mime_type: string;
        file_size: number;
        storage_driver: 'r2';
        storage_key: string;
        external_url: string | null;
      }> = [];

      if (draftFiles.length > 0) {
        const probeRes = await fetch('/api/uploads/presign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kind: 'attachments',
            filename: draftFiles[0].name,
            contentType: draftFiles[0].type || 'application/octet-stream',
            subdir: asset.id,
          }),
        });
        if (probeRes.ok) {
          const probe = (await probeRes.json()) as DirectPresignResponse;
          if (probe.direct && probe.uploadUrl && probe.storageKey) {
            usedDirectR2 = true;
            for (let i = 0; i < draftFiles.length; i++) {
              const f = draftFiles[i];
              let uploadUrl = probe.uploadUrl;
              let storageKey = probe.storageKey;
              let publicUrl = probe.publicUrl || null;
              if (i > 0) {
                const nextP = (await (
                  await fetch('/api/uploads/presign', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      kind: 'attachments',
                      filename: f.name,
                      contentType: f.type || 'application/octet-stream',
                      subdir: asset.id,
                    }),
                  })
                ).json()) as DirectPresignResponse;
                uploadUrl = nextP.uploadUrl!;
                storageKey = nextP.storageKey!;
                publicUrl = nextP.publicUrl || null;
              }
              const okPut = await putFileToPresignedUrl(uploadUrl, f);
              if (!okPut) throw new Error(`Error subiendo ${f.name} a R2`);
              r2UploadedAttachments.push({
                original_filename: f.name,
                mime_type: f.type || 'application/octet-stream',
                file_size: f.size,
                storage_driver: 'r2',
                storage_key: storageKey,
                external_url: publicUrl,
              });
            }
          }
        }
      }

      let res: Response;
      if (usedDirectR2 || draftFiles.length === 0) {
        res = await fetch(`/api/versions/${encodeURIComponent(currentVersion.id)}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            author_name: author,
            body: draftText.trim(),
            timestamp_sec:
              asset.media_type === 'video' && includeTimestamp
                ? Number(currentTime.toFixed(2))
                : null,
            page_number: asset.media_type === 'pdf' ? pdfPage : null,
            pin_x: draftPin ? Number(draftPin.x.toFixed(4)) : null,
            pin_y: draftPin ? Number(draftPin.y.toFixed(4)) : null,
            annotations: draftShapes,
            attachments: r2UploadedAttachments,
          }),
        });
      } else {
        const fd = new FormData();
        fd.append('author_name', author);
        fd.append('body', draftText.trim());
        if (asset.media_type === 'video' && includeTimestamp) {
          fd.append('timestamp_sec', String(Number(currentTime.toFixed(2))));
        }
        if (asset.media_type === 'pdf') {
          fd.append('page_number', String(pdfPage));
        }
        if (draftPin) {
          fd.append('pin_x', String(Number(draftPin.x.toFixed(4))));
          fd.append('pin_y', String(Number(draftPin.y.toFixed(4))));
        }
        if (draftShapes.length > 0) {
          fd.append('annotations', JSON.stringify(draftShapes));
        }
        for (const f of draftFiles) {
          fd.append('attachments', f);
        }
        res = await fetch(`/api/versions/${encodeURIComponent(currentVersion.id)}/comments`, {
          method: 'POST',
          body: fd,
        });
      }

      if (res.ok) {
        const { comment } = await res.json();
        setDraftText('');
        if (composerRef.current) composerRef.current.style.height = '';
        composerRef.current?.blur();
        restoreMobileScrollAfterKeyboard();
        setDraftPin(null);
        resetDraftShapesAndHistory();
        setDraftFiles([]);
        setDrawMode('pin');
        await loadComments(currentVersion.id);
        setActiveCommentId(comment.id);
        if (filterTab === 'resolved') setFilterTab('open');
        showToast('Comentario guardado');
      } else {
        const d = await res.json().catch(() => ({}));
        showToast(d.error || 'Error guardando comentario');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitComment = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!draftText.trim() && draftFiles.length === 0 && draftShapes.length === 0) return;
    ensureReviewerName((author) => {
      submitCommentWithAuthor(author);
    });
  };

  const handleReplySubmit = (parentId: string) => {
    if (!replyText.trim() || !currentVersion) return;
    ensureReviewerName(async (author) => {
      const res = await fetch(`/api/versions/${encodeURIComponent(currentVersion.id)}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parent_id: parentId,
          author_name: author,
          body: replyText.trim(),
        }),
      });
      if (res.ok) {
        setReplyText('');
        setReplyingToId(null);
        await loadComments(currentVersion.id);
      }
    });
  };

  const handleToggleResolved = async (comment: ReviewComment) => {
    const actor = reviewerName.trim() || (isStudio ? 'MANGOAMARGO' : 'Editor');
    const nextVal = !comment.resolved;
    const res = await fetch(`/api/comments/${encodeURIComponent(comment.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resolved: nextVal, resolved_by: actor }),
    });
    if (res.ok && currentVersion) {
      await loadComments(currentVersion.id);
      showToast(nextVal ? 'Comentario marcado como resuelto' : 'Comentario reabierto');
    }
  };

  const handleSavePublishedCommentEdit = async (comment: ReviewComment) => {
    const clean = editingCommentBody.trim();
    if (!clean || !currentVersion) return;
    if (clean === comment.body.trim()) {
      setEditingCommentId(null);
      setEditingCommentBody('');
      return;
    }
    const prevBody = comment.body;
    const res = await fetch(`/api/comments/${encodeURIComponent(comment.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: clean }),
    });
    if (res.ok) {
      setUndoStack((prev) => [...prev.slice(-19), { kind: 'edit', commentId: comment.id, prevBody }]);
      setEditingCommentId(null);
      setEditingCommentBody('');
      await loadComments(currentVersion.id);
      showToast('Comentario actualizado · Ctrl+Z para deshacer');
    }
  };

  const executeDeleteComment = async (comment: ReviewComment) => {
    if (!currentVersion) return;
    const isDraft = Boolean(comment.is_ai_draft);
    if (activeCommentId === comment.id) setActiveCommentId(null);
    setComments((prev) => prev.filter((c) => c.id !== comment.id));
    setUndoStack((prev) => [...prev.slice(-19), { kind: 'delete', items: [comment] }]);
    setTrashComments((prev) => [comment, ...prev.filter((t) => t.id !== comment.id)].slice(0, 40));
    const res = await fetch(`/api/comments/${encodeURIComponent(comment.id)}`, { method: 'DELETE' });
    if (res.ok) {
      showToast(
        isDraft
          ? 'Nota descartada · Ctrl+Z para deshacer'
          : 'Comentario eliminado · Ctrl+Z para deshacer'
      );
    } else {
      await loadComments(currentVersion.id);
    }
  };

  const handleStatusChange = (status: AssetStatus) => {
    setShowStatusMenu(false);
    ensureReviewerName(async (author) => {
      const res = await fetch(`/api/review/${encodeURIComponent(shareToken)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, author_name: author }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.asset) setAsset(data.asset);
        const label =
          status === 'approved'
            ? 'Aprobado'
            : status === 'changes_requested'
              ? 'Requiere cambios'
              : 'En revisión';
        showToast(`Estado actualizado: ${label}`);
      }
    });
  };

  const handleQuickUploadVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVersionFile) return;
    setUploadingVer(true);
    setVersionProgress({
      percent: 0,
      loaded: 0,
      total: newVersionFile.size,
      filename: newVersionFile.name,
    });
    try {
      const fd = new FormData();
      fd.append('file', newVersionFile);
      fd.append('notes', newVersionNotes);
      const res = await smartUploadReviewFile<{ version?: AssetVersion; error?: string }>({
        file: newVersionFile,
        kind: 'media',
        subdir: asset.project_id,
        registerUrl: `/api/assets/${encodeURIComponent(asset.id)}/versions`,
        registerJsonBody: { notes: newVersionNotes },
        fallbackFormData: fd,
        onProgress: setVersionProgress,
      });
      if (res.ok && res.data.version) {
        const refreshed = await fetch(`/api/review/${encodeURIComponent(shareToken)}`).then((r) => r.json());
        if (refreshed.asset) {
          setAsset(refreshed.asset);
          setSelectedVersionId(res.data.version.id);
        }
        setShowUploadVersion(false);
        setNewVersionFile(null);
        setNewVersionNotes('');
        showToast(`Subida ${res.data.version.label} correctamente`);
      }
    } finally {
      setUploadingVer(false);
      setVersionProgress(null);
    }
  };

  const copyShareUrl = async () => {
    const publicUrl = buildPublicShareUrl(`${window.location.pathname}${window.location.search}`);
    await navigator.clipboard.writeText(publicUrl);
    showToast('Enlace copiado · Mismo link para Cliente y Editor (comentan y marcan ✓; Mango Intelligence sigue privado)');
  };

  const statusMeta =
    asset.status === 'approved'
      ? {
          label: 'Aprobado',
          cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/25',
          icon: <CheckCircle2 className="w-4 h-4" />,
        }
      : asset.status === 'changes_requested'
        ? {
            label: 'Requiere cambios',
            cls: 'bg-rose-500/15 text-rose-300 border-rose-500/40 hover:bg-rose-500/25',
            icon: <AlertCircle className="w-4 h-4" />,
          }
        : {
            label: 'En revisión',
            cls: 'bg-sky-500/15 text-sky-300 border-sky-500/40 hover:bg-sky-500/25',
            icon: <Clock className="w-4 h-4" />,
          };

  return (
    <div
      className={`${
        immersiveMode
          ? 'fixed inset-0 z-[80] h-[100dvh] w-screen overflow-y-auto lg:overflow-hidden bg-[#07080D]'
          : 'min-h-screen lg:h-screen w-full max-w-full overflow-x-hidden lg:overflow-hidden bg-[#0E1022]'
      } flex flex-col text-white transition-[padding] duration-300 ease-out`}
      style={
        isMobileViewport && mobileKeyboardInset > 0
          ? { paddingBottom: `${Math.min(mobileKeyboardInset, 340)}px` }
          : undefined
      }
    >
      {/* IMMERSIVE FULLSCREEN APP TOP BAR (Big unmistakable "Cerrar" button) */}
      {immersiveMode && (
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-white/10 bg-[#101325] px-3.5 sm:px-5 py-2.5 z-40">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/emblem-7.svg" alt="Mango Review" className="w-5 h-5 shrink-0" />
            <span className="text-sm sm:text-base font-bold text-white truncate">
              {asset.title}
            </span>
            {currentVersion && (
              <span className="rounded-md bg-[#FFC557]/15 border border-[#FFC557]/35 px-2 py-0.5 text-[11px] font-bold text-[#FFC557] shrink-0">
                {currentVersion.label}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={exitImmersiveMode}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF6F57] hover:bg-[#ff826d] active:scale-95 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-[#FF6F57]/30 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
            <span>Cerrar</span>
          </button>
        </div>
      )}

      {/* CLIENT PREVIEW BANNER (only when David toggles preview) */}
      {!immersiveMode && isStudio && clientPreviewMode && (
        <div className="shrink-0 bg-[#FF6F57]/20 border-b border-[#FF6F57]/40 px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-white">
          <span className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#FFC557] shrink-0" />
            <span>
              <strong>Vista de Cliente activa:</strong> así lo ve tu cliente.
            </span>
          </span>
          <button
            onClick={() => setClientPreviewMode(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FF6F57] text-white font-semibold text-xs hover:bg-[#ff826d] cursor-pointer shrink-0"
          >
            <EyeOff className="w-3.5 h-3.5" /> Salir
          </button>
        </div>
      )}

      {/* RESPONSIVE TOP BAR (Hidden in Fullscreen App Mode for maximum canvas space) */}
      {!immersiveMode && (
      <header className="shrink-0 border-b border-white/10 bg-[#1B1F3B] px-3 sm:px-4 lg:px-5 py-2 md:py-0 md:h-14 lg:h-16 flex flex-col md:flex-row md:items-center md:justify-between gap-2 z-30">
        {/* Row 1: Brand/Back + Mango Review app badge + Breadcrumb & Title */}
        <div className="flex items-center justify-between gap-2 min-w-0 md:max-w-[44%] lg:max-w-[46%]">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {effectiveStudio ? (
              <Link
                href="/studio"
                className="flex items-center gap-1.5 text-xs sm:text-sm font-medium text-zinc-200 hover:text-[#FFC557] px-2.5 sm:px-3 py-2 rounded-xl bg-[#2A2F56] hover:bg-[#353b6b] transition shrink-0"
                title="Volver a Mango Admin"
              >
                <ArrowLeft className="w-4 h-4 text-[#FF6F57]" />
                <span className="hidden sm:inline">Admin</span>
              </Link>
            ) : (
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#2A2F56] border border-[#FF6F57]/35 flex items-center justify-center p-2 shrink-0 shadow">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/emblem-7.svg" alt="MANGOAMARGO" className="w-full h-full object-contain" />
              </div>
            )}

            <div className="flex items-center gap-2 rounded-xl border border-[#FF6F57]/35 bg-[#12162A] px-3 py-2 shrink-0 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/emblem-7.svg" alt="" aria-hidden="true" className="w-4 h-4 object-contain shrink-0" />
              <span className="text-xs sm:text-sm font-bold tracking-tight text-white whitespace-nowrap">
                Mango Review
              </span>
              <span className="rounded-md bg-white/[0.08] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#FFC557]">
                v2.4
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-zinc-300 truncate">
                <span
                  className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: asset.client_color || '#FF6F57' }}
                />
                <span className="truncate font-medium text-[#FFC557]">{asset.client_name}</span>
                <span className="text-zinc-500">/</span>
                <span className="truncate text-zinc-300">{asset.project_name}</span>
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <h1 className="text-sm sm:text-base font-bold text-white truncate">{asset.title}</h1>
                {currentVersion && (
                  <div
                    className="relative shrink-0"
                    onMouseEnter={handleInfoEnter}
                    onMouseLeave={handleInfoLeave}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setInfoHoverOpen(false);
                        setShowInfoModal(true);
                      }}
                      aria-label="Ver ficha técnica del archivo"
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-zinc-300 transition hover:border-[#FFC557]/60 hover:bg-[#FFC557]/15 hover:text-[#FFC557] cursor-pointer"
                    >
                      <Info className="h-3 w-3" />
                    </button>

                    {/* Floating Hover Info Bubble (instant glance without opening full modal) */}
                    {infoHoverOpen && !showInfoModal && (
                      <div className="fixed sm:absolute left-3 right-3 sm:left-0 sm:right-auto top-16 sm:top-full sm:mt-2 sm:w-80 rounded-2xl border border-white/15 bg-[#12162A]/98 p-3.5 shadow-2xl backdrop-blur-xl z-50 text-left">
                        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                            <Info className="h-3.5 w-3.5 text-[#FFC557]" />
                            <span>Ficha técnica · {currentVersion.label}</span>
                          </span>
                          <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                            {techInfo?.container || asset.media_type.toUpperCase()}
                          </span>
                        </div>

                        <div className="mt-2.5 space-y-1.5 text-[11.5px]">
                          <div className="truncate font-mono text-[11px] text-zinc-300" title={currentVersion.original_filename}>
                            {currentVersion.original_filename}
                          </div>

                          <div className="grid grid-cols-2 gap-1.5 pt-1">
                            {(techInfo?.width || videoDimensions?.w) && (
                              <div className="rounded-lg bg-white/[0.04] px-2 py-1.5">
                                <div className="text-[9.5px] uppercase tracking-wider text-zinc-400">Resolución</div>
                                <div className="font-mono text-xs font-semibold text-white">
                                  {techInfo?.width || videoDimensions?.w}×{techInfo?.height || videoDimensions?.h}
                                </div>
                              </div>
                            )}
                            {asset.media_type === 'video' && (
                              <div className="rounded-lg bg-white/[0.04] px-2 py-1.5">
                                <div className="text-[9.5px] uppercase tracking-wider text-zinc-400">FPS / Duración</div>
                                <div className="font-mono text-xs font-semibold text-[#FFC557]">
                                  {displayFpsLabel} · {formatTimecode(techInfo?.durationSec || duration || 0)}
                                </div>
                              </div>
                            )}
                            <div className="rounded-lg bg-white/[0.04] px-2 py-1.5">
                              <div className="text-[9.5px] uppercase tracking-wider text-zinc-400">Peso</div>
                              <div className="font-mono text-xs font-semibold text-white">
                                {formatBytes(currentVersion.file_size)}
                              </div>
                            </div>
                            {asset.media_type === 'video' && (
                              <div className="rounded-lg bg-white/[0.04] px-2 py-1.5">
                                <div className="text-[9.5px] uppercase tracking-wider text-zinc-400">Bitrate / Códec</div>
                                <div className="truncate font-mono text-[11px] font-semibold text-zinc-200">
                                  {formatBitrate(
                                    techInfo?.totalBitrateBps ||
                                      ((techInfo?.durationSec || duration) > 0
                                        ? Math.round((currentVersion.file_size * 8) / (techInfo?.durationSec || duration))
                                        : null)
                                  )}
                                  {techInfo?.videoCodec ? ` · ${techInfo.videoCodec}` : ''}
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="pt-1 text-[10.5px] text-zinc-400">
                            Clic en <strong className="text-zinc-200">i</strong> para ficha completa
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Mobile Reviewer Name pill on top-right (portrait only; landscape/desktop uses right cluster) */}
          <button
            onClick={() => {
              setNameInput(reviewerName);
              setShowNameModal(true);
            }}
            title="Cambiar tu nombre de revisor"
            className="md:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-zinc-200 cursor-pointer shrink-0"
          >
            <User className="w-3.5 h-3.5 text-amber-400" />
            <span className="max-w-[85px] truncate">{cleanAuthorName(reviewerName) || 'Nombre'}</span>
          </button>
        </div>

        {/* Row 2 on portrait / Right cluster on landscape & desktop: Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-0.5 md:pb-0 lg:overflow-visible shrink-0">
          {/* Version switcher */}
          <div className="flex items-center bg-[#111428] border border-white/10 rounded-xl p-0.5 sm:p-1 shrink-0">
            {versions.map((v) => (
              <button
                key={v.id}
                onClick={() => setSelectedVersionId(v.id)}
                title={v.notes || v.original_filename}
                className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  currentVersion?.id === v.id
                    ? 'bg-[#FF6F57] text-white shadow'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {v.label}
              </button>
            ))}
            {effectiveStudio && (
              <button
                onClick={() => {
                  setShowUploadVersion(true);
                  setVersionProgress(null);
                }}
                title="Subir nueva versión"
                className="px-2 py-1 text-sm text-zinc-400 hover:text-[#FFC557] transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Client Approval Status Dropdown */}
          <div className="relative shrink-0">
            <button
              onClick={() => setShowStatusMenu((s) => !s)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-xl border text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap ${statusMeta.cls}`}
            >
              {statusMeta.icon}
              <span>{statusMeta.label}</span>
            </button>

            {showStatusMenu && (
              <div className="fixed lg:absolute left-3 right-3 sm:left-auto sm:right-0 top-28 lg:top-auto lg:mt-2 sm:w-60 rounded-xl bg-[#1B1F3B] border border-white/20 shadow-2xl p-2 z-50">
                <div className="px-3 py-1.5 text-xs uppercase tracking-wider text-zinc-400 font-semibold">
                  Cambiar estado
                </div>
                <button
                  onClick={() => handleStatusChange('approved')}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-emerald-300 hover:bg-emerald-500/15 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" /> Aprobar entrega
                </button>
                <button
                  onClick={() => handleStatusChange('changes_requested')}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                >
                  <AlertCircle className="w-4 h-4" /> Solicitar cambios
                </button>
                <button
                  onClick={() => handleStatusChange('in_review')}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-sky-300 hover:bg-sky-500/15 cursor-pointer"
                >
                  <Clock className="w-4 h-4" /> Marcar en revisión
                </button>
              </div>
            )}
          </div>

          {/* Version Compare A/B button (Video deliverables) */}
          {asset.media_type === 'video' && (
            <button
              type="button"
              disabled={versions.length < 2}
              onClick={() => setShowCompareModal(true)}
              title={
                versions.length >= 2
                  ? 'Comparar dos versiones lado a lado o con cortina A/B sincronizada'
                  : 'Sube una segunda versión (V2) para activar la comparativa A/B'
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-xl border text-xs sm:text-sm font-semibold transition whitespace-nowrap shrink-0 ${
                versions.length >= 2
                  ? 'bg-[#12162A] hover:bg-[#1C2342] border-sky-400/45 hover:border-sky-400 text-sky-200 cursor-pointer'
                  : 'bg-white/[0.03] border-white/10 text-zinc-500 opacity-60 cursor-not-allowed'
              }`}
            >
              <GitCompareArrows className="w-4 h-4 text-sky-300" />
              <span className="hidden sm:inline">Comparar</span>
            </button>
          )}

          {/* Export Premiere Pro Markers (Studio only) */}
          {effectiveStudio && asset.media_type === 'video' && currentVersion && (
            <div className="relative shrink-0">
              <button
                onClick={() => setShowExportMenu((s) => !s)}
                title="Exportar marcadores para Adobe Premiere Pro"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs sm:text-sm font-medium text-zinc-200 transition cursor-pointer whitespace-nowrap"
              >
                <FileDown className="w-4 h-4 text-amber-400" />
                <span>Premiere</span>
              </button>

              {showExportMenu && (
                <div className="fixed lg:absolute left-3 right-3 sm:left-auto sm:right-0 top-28 lg:top-auto lg:mt-2 sm:w-72 rounded-xl bg-[#1B1F3B] border border-white/20 shadow-2xl p-4 z-50 space-y-3">
                  <div className="text-sm font-semibold text-white">Exportar a Adobe Premiere Pro</div>
                  <div className="flex items-center justify-between text-xs text-zinc-300">
                    <span>FPS detectados del video:</span>
                    <span className="rounded-lg bg-[#2A2F56] px-2.5 py-1 text-xs font-mono font-semibold text-[#FFC557]">
                      {displayFpsLabel}
                    </span>
                  </div>
                  <label className="flex items-center gap-2 text-sm text-zinc-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={exportIncludeResolved}
                      onChange={(e) => setExportIncludeResolved(e.target.checked)}
                      className="accent-[#FF6F57] w-4 h-4"
                    />
                    Incluir comentarios resueltos
                  </label>
                  <div className="space-y-2 pt-1">
                    <a
                      href={`/api/versions/${encodeURIComponent(currentVersion.id)}/export?format=csv&fps=${fps}&includeResolved=${exportIncludeResolved}`}
                      onClick={() => setShowExportMenu(false)}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#FF6F57] hover:bg-[#ff826d] text-white font-semibold py-2.5 text-sm transition"
                    >
                      <Download className="w-4 h-4" /> Descargar Marcadores (.csv)
                    </a>
                    <a
                      href={`/api/versions/${encodeURIComponent(currentVersion.id)}/export?format=edl&fps=${fps}&includeResolved=${exportIncludeResolved}`}
                      onClick={() => setShowExportMenu(false)}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 py-2.5 text-sm transition"
                    >
                      <Download className="w-4 h-4" /> Descargar EDL (.edl)
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Mango Intelligence (Studio only — NEVER shown in client view) */}
          {effectiveStudio && currentVersion && (
            <button
              type="button"
              disabled={aiRunning}
              onClick={() => {
                setAiError(null);
                setShowAiModal(true);
                loadAiRules();
              }}
              title="Mango Intelligence · Revisión cinematográfica automatizada con tu memoria de criterio MANGOAMARGO"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-xl bg-[#12162A] hover:bg-[#1A203B] border border-[#FFC557]/45 hover:border-[#FFC557] text-xs sm:text-sm font-semibold text-white shadow-sm transition cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {aiRunning ? (
                <Loader2 className="w-4 h-4 text-[#FFC557] animate-spin" />
              ) : (
                <Clapperboard className="w-4 h-4 text-[#FFC557]" />
              )}
              <span className="tracking-tight">{aiRunning ? 'Mango Intelligence…' : 'Mango Intelligence'}</span>
              {aiDraftCount > 0 && (
                <span className="rounded-full bg-[#FFC557] px-1.5 py-0.2 font-mono text-[10px] font-bold text-[#111428]">
                  {aiDraftCount}
                </span>
              )}
            </button>
          )}

          {/* Client Preview toggle (Studio only) */}
          {effectiveStudio && (
            <button
              onClick={() => setClientPreviewMode(true)}
              title="Ver exactamente cómo lo verá tu cliente"
              className="hidden xl:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm text-zinc-300 hover:text-amber-300 transition cursor-pointer shrink-0"
            >
              <Eye className="w-4 h-4" /> Vista cliente
            </button>
          )}

          {/* Download media */}
          {currentVersion && asset.allow_download ? (
            <a
              href={`${currentVersion.media_url}?download=1&name=${encodeURIComponent(currentVersion.original_filename)}`}
              title="Descargar archivo original"
              className="p-2 sm:p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white transition shrink-0"
            >
              <Download className="w-4 h-4" />
            </a>
          ) : (
            <span
              title="Descarga bloqueada por NDA"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs font-medium text-rose-300 shrink-0"
            >
              <Shield className="w-3.5 h-3.5" /> NDA
            </span>
          )}

          {/* Copy link (Link icon only — same URL for Cliente & Editor) */}
          {effectiveStudio && (
            <button
              onClick={copyShareUrl}
              title="Copiar enlace para Cliente y Editor (comentan y marcan ✓ resueltos; Mango Intelligence sigue privado)"
              className="p-2 sm:p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-[#FFC557] transition cursor-pointer shrink-0"
            >
              <Link2 className="w-4 h-4" />
            </button>
          )}

          {/* Undo (Ctrl+Z) button in Studio header */}
          {effectiveStudio && undoStack.length > 0 && (
            <button
              type="button"
              disabled={undoBusy}
              onClick={handleUndo}
              title="Deshacer último cambio (Ctrl+Z)"
              className="p-2 sm:p-2.5 rounded-xl bg-[#1A203A] hover:bg-[#242C4F] border border-[#FFC557]/35 text-[#FFC557] transition cursor-pointer shrink-0 disabled:opacity-40"
            >
              <Undo2 className="w-4 h-4" />
            </button>
          )}

          {/* Discreet Studio Trash (Papelera) moved to top admin header */}
          {effectiveStudio && (
            <div className="relative shrink-0" data-trash-popover="true">
              <button
                type="button"
                onClick={() => setShowTrashPopover((v) => !v)}
                title={
                  trashComments.length > 0
                    ? `Papelera privada (${trashComments.length})`
                    : 'Papelera privada vacía'
                }
                className={`relative p-2 sm:p-2.5 rounded-xl border transition cursor-pointer ${
                  showTrashPopover
                    ? 'bg-white/10 border-white/20 text-zinc-200'
                    : 'bg-white/[0.03] border-white/10 text-zinc-500 hover:text-zinc-200 hover:bg-white/10'
                }`}
              >
                <Trash2 className="w-4 h-4" />
                {trashComments.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-zinc-700 text-[9.5px] font-mono font-bold text-zinc-100 flex items-center justify-center border border-[#1B1F3B]">
                    {trashComments.length}
                  </span>
                )}
              </button>

              {showTrashPopover && (
                <div className="fixed lg:absolute right-3 sm:right-0 top-28 lg:top-auto lg:mt-2 z-50 w-72 max-h-72 overflow-y-auto rounded-2xl border border-white/15 bg-[#111527] p-3 shadow-[0_18px_50px_rgba(0,0,0,0.85)] space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    <span>Papelera ({trashComments.length})</span>
                    {trashComments.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setTrashComments([])}
                        className="text-[10.5px] font-medium normal-case text-zinc-500 hover:text-rose-300 cursor-pointer"
                      >
                        Vaciar
                      </button>
                    )}
                  </div>
                  {trashComments.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-3 text-center">
                      Sin notas descartadas en esta sesión.
                    </p>
                  ) : (
                    trashComments.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-white/8 bg-white/[0.03] p-2.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[10.5px] text-zinc-400">
                          <span className="font-mono text-[#FFC557]">
                            {item.timestamp_sec != null
                              ? formatTimecode(item.timestamp_sec)
                              : 'General'}
                          </span>
                          <button
                            type="button"
                            disabled={undoBusy}
                            onClick={() => handleRestoreFromTrash(item)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300 hover:text-emerald-200 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" /> Restaurar
                          </button>
                        </div>
                        <p className="text-xs text-zinc-300 line-clamp-2">
                          {stripLegacySeverityPrefix(item.body).clean}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {/* Fullscreen App Mode trigger (compact icon-only on mobile & desktop so top bar never crowds) */}
          <button
            type="button"
            onClick={enterImmersiveMode}
            title="Ver en pantalla completa"
            aria-label="Ver en pantalla completa"
            className="inline-flex items-center justify-center p-2 sm:p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 hover:text-[#FFC557] transition cursor-pointer shrink-0"
          >
            <Maximize2 className="w-4 h-4 text-[#FFC557]" />
          </button>

          {/* Desktop / Landscape Reviewer identity pill */}
          <button
            onClick={() => {
              setNameInput(reviewerName);
              setShowNameModal(true);
            }}
            title="Cambiar tu nombre de revisor"
            className="hidden md:inline-flex items-center gap-2 px-2.5 lg:px-3 py-1.5 lg:py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs lg:text-sm text-zinc-200 cursor-pointer shrink-0"
          >
            <User className="w-4 h-4 text-amber-400" />
            <span className="max-w-[100px] lg:max-w-[130px] truncate">{cleanAuthorName(reviewerName) || 'Tu nombre'}</span>
          </button>
        </div>
      </header>
      )}

      {/* MAIN BODY: Natural vertical stack on mobile/tablet, locked split-screen on desktop (lg:) */}
      <div className="flex-1 flex flex-col lg:flex-row w-full max-w-full lg:min-h-0 lg:overflow-hidden">
        {/* LEFT/CENTER MEDIA STAGE */}
        <section className="flex flex-col w-full max-w-full lg:flex-1 min-w-0 lg:min-h-0 bg-[#07080B]">
          {/* Version notes banner if editor wrote changelog */}
          {currentVersion?.notes && (
            <div className="px-3 sm:px-4 py-2 bg-amber-500/10 border-b border-amber-500/20 text-xs sm:text-sm text-amber-200 flex items-center gap-2">
              <Layers className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="font-semibold shrink-0">{currentVersion.label}:</span>
              <span className="truncate">{currentVersion.notes}</span>
            </div>
          )}

          {/* CANVAS VIEWPORT (Zero micro-scroll on desktop; overflow-visible on media wrapper so callout cards never clip on 9:16 vertical videos) */}
          <div className="relative flex items-center justify-center overflow-hidden p-2 sm:p-3 lg:p-3 lg:flex-1 lg:min-h-0">
            {currentVersion && asset.media_type === 'video' && (
              <div
                className={`relative inline-flex items-center justify-center shadow-2xl rounded-lg overflow-visible bg-black lg:max-h-full ${
                  !videoDimensions || videoDimensions.w >= videoDimensions.h
                    ? 'w-full md:w-auto max-w-full'
                    : 'w-auto max-w-full'
                }`}
              >
                <video
                  ref={videoRef}
                  key={currentVersion.media_url}
                  src={currentVersion.media_url}
                  playsInline
                  loop={loop}
                  muted={muted}
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    setDuration(v.duration || 0);
                    v.playbackRate = playbackRate;
                    if (v.videoWidth && v.videoHeight) {
                      setVideoDimensions({ w: v.videoWidth, h: v.videoHeight });
                    }
                  }}
                  onTimeUpdate={(e) => {
                    const t = e.currentTarget.currentTime;
                    setCurrentTime(t);
                    if (activeCommentId) {
                      const active = comments.find((c) => c.id === activeCommentId);
                      if (
                        active &&
                        active.timestamp_sec != null &&
                        Math.abs(active.timestamp_sec - t) > 0.25
                      ) {
                        clearActiveSelection();
                      }
                    }
                  }}
                  onPlay={() => {
                    setIsPlaying(true);
                    setActiveCommentId(null);
                  }}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => setIsPlaying(false)}
                  onError={() => setVideoLoadError(true)}
                  onCanPlay={() => setVideoLoadError(false)}
                  className={`block object-contain rounded-lg ${
                    !videoDimensions
                      ? 'w-full aspect-video max-h-[44dvh] sm:max-h-[54dvh] md:max-h-[64dvh] lg:max-h-[calc(100vh-285px)]'
                      : videoDimensions.w >= videoDimensions.h
                        ? 'w-full md:w-auto h-auto max-w-full max-h-[44dvh] sm:max-h-[54dvh] md:max-h-[64dvh] lg:max-h-[calc(100vh-285px)]'
                        : 'w-auto h-auto max-w-full max-h-[48dvh] sm:max-h-[56dvh] md:max-h-[66dvh] lg:max-h-[calc(100vh-285px)]'
                  }`}
                />
                {videoLoadError && (
                  <div className="absolute inset-0 z-30 flex flex-col items-center justify-center rounded-lg bg-[#0B0E1D]/95 p-5 text-center border border-[#FFC557]/30">
                    <AlertCircle className="w-8 h-8 text-[#FFC557] mb-2" />
                    <p className="text-sm font-bold text-white">
                      No se pudo cargar el video en esta red
                    </p>
                    <p className="mt-1 max-w-sm text-xs text-zinc-300 leading-relaxed">
                      El firewall de tu empresa puede estar bloqueando el servidor externo de video. Prueba abriéndolo en datos móviles / red externa o pídele a MANGOAMARGO el enlace espejo.
                    </p>
                    {currentVersion?.media_url && (
                      <a
                        href={currentVersion.media_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#FF6F57] hover:bg-[#ff826d] px-3.5 py-1.5 text-xs font-semibold text-white"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Abrir archivo directo
                      </a>
                    )}
                  </div>
                )}
                <div data-pin-stage="true" className="contents">
                <AnnotationOverlay
                  mode={drawMode}
                  color={drawColor}
                  strokeWidth={isMobileViewport ? 3.2 : 5}
                  visibleComments={overlayComments}
                  timelineNumbers={timelineNumberMap}
                  activeCommentId={activeCommentId}
                  draftPin={draftPin}
                  draftShapes={draftShapes}
                  onSetDraftPin={handleSetDraftPin}
                  onAddDraftShape={handleAddDraftShape}
                  onSelectComment={(c) => handleSelectComment(c, true)}
                  onInteractionStart={handleInteractionStart}
                />
                </div>
              </div>
            )}

            {currentVersion && asset.media_type === 'image' && (
              <div
                className="relative inline-flex items-center justify-center shadow-2xl rounded-lg overflow-visible bg-black/40 transition-transform"
                style={{ width: zoom === 1 ? 'auto' : `${zoom * 100}%`, maxWidth: zoom === 1 ? '100%' : 'none' }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentVersion.media_url}
                  alt={asset.title}
                  draggable={false}
                  className="block rounded-lg max-h-[54vh] lg:max-h-[calc(100vh-250px)] max-w-full w-auto h-auto object-contain select-none"
                  style={zoom !== 1 ? { maxHeight: 'none', width: '100%' } : undefined}
                />
                <div data-pin-stage="true" className="contents">
                <AnnotationOverlay
                  mode={drawMode}
                  color={drawColor}
                  strokeWidth={isMobileViewport ? 3.2 : 5}
                  visibleComments={overlayComments}
                  timelineNumbers={timelineNumberMap}
                  activeCommentId={activeCommentId}
                  draftPin={draftPin}
                  draftShapes={draftShapes}
                  onSetDraftPin={handleSetDraftPin}
                  onAddDraftShape={handleAddDraftShape}
                  onSelectComment={(c) => handleSelectComment(c, true)}
                  onInteractionStart={handleInteractionStart}
                />
                </div>
              </div>
            )}

            {currentVersion && asset.media_type === 'pdf' && (
              <div className="relative inline-flex items-center justify-center max-w-full">
                <PdfPageCanvas
                  url={currentVersion.media_url}
                  pageNumber={pdfPage}
                  zoom={zoom}
                  onLoaded={(total) => setPdfTotalPages(total)}
                />
                <div data-pin-stage="true" className="contents">
                <AnnotationOverlay
                  mode={drawMode}
                  color={drawColor}
                  strokeWidth={isMobileViewport ? 3.2 : 5}
                  visibleComments={overlayComments}
                  timelineNumbers={timelineNumberMap}
                  activeCommentId={activeCommentId}
                  draftPin={draftPin}
                  draftShapes={draftShapes}
                  onSetDraftPin={handleSetDraftPin}
                  onAddDraftShape={handleAddDraftShape}
                  onSelectComment={(c) => handleSelectComment(c, true)}
                  onInteractionStart={handleInteractionStart}
                />
                </div>
              </div>
            )}
          </div>

          {/* BOTTOM CONTROLS: TIMELINE + TRANSPORT + SINGLE-LINE DRAWING TOOLBAR */}
          <div className="shrink-0 border-t border-white/10 bg-[#1B1F3B] px-3 sm:px-5 py-3 space-y-2.5">
            {/* VIDEO TIMELINE & CENTERED TRANSPORT */}
            {asset.media_type === 'video' && (
              <>
                {/* Draggable Magnetic Scrubber with "Cuadro Sinóptico" Square Pin Blocks & Elbow Leader Lines (strict 1..N chronological order) */}
                <div
                  className="relative pb-2 select-none"
                  style={{ paddingTop: `${timelineSynopticLayout.laneHeight}px` }}
                >
                  {/* Cuadro Sinóptico Marker Lane ABOVE the track */}
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0"
                    style={{ height: `${timelineSynopticLayout.laneHeight}px` }}
                  >
                    {/* Crisp SVG Elbow Leader Lines connecting every square chip to its exact millisecond on the track */}
                    {timelineSynopticLayout.allItems.length > 0 && (
                      <svg
                        width={timelineSynopticLayout.width}
                        height={timelineSynopticLayout.laneHeight}
                        viewBox={`0 0 ${timelineSynopticLayout.width} ${timelineSynopticLayout.laneHeight}`}
                        className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
                      >
                        {timelineSynopticLayout.allItems
                          .slice()
                          .sort((a, b) => {
                            const aHi =
                              a.comment.id === activeCommentId ||
                              a.comment.id === snappedMarkerId ||
                              a.comment.id === hoveredMarkerId
                                ? 1
                                : 0;
                            const bHi =
                              b.comment.id === activeCommentId ||
                              b.comment.id === snappedMarkerId ||
                              b.comment.id === hoveredMarkerId
                                ? 1
                                : 0;
                            return aHi - bHi;
                          })
                          .map((item) => {
                            const c = item.comment;
                            const isHi =
                              c.id === activeCommentId ||
                              c.id === snappedMarkerId ||
                              c.id === hoveredMarkerId;
                            const isDraftMarker = Boolean(c.is_ai_draft);
                            const strokeColor = isHi
                              ? '#FFC557'
                              : c.resolved
                                ? 'rgba(52, 211, 153, 0.55)'
                                : isDraftMarker
                                  ? 'rgba(255, 197, 87, 0.55)'
                                  : 'rgba(255, 111, 87, 0.55)';
                            const x1 = item.chipCenterX;
                            const y1 = item.chipBottomY;
                            const x2 = item.rawX;
                            const y2 = timelineSynopticLayout.laneHeight;
                            const dx = x2 - x1;
                            let d: string;
                            if (Math.abs(dx) < 1.5) {
                              d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
                            } else {
                              const ky = item.kneeY;
                              const dir = dx > 0 ? 1 : -1;
                              const r = Math.min(3.5, Math.abs(dx) / 2, Math.max(1, ky - y1), Math.max(1, y2 - ky));
                              d = [
                                `M ${x1.toFixed(1)} ${y1.toFixed(1)}`,
                                `L ${x1.toFixed(1)} ${(ky - r).toFixed(1)}`,
                                `Q ${x1.toFixed(1)} ${ky.toFixed(1)} ${(x1 + dir * r).toFixed(1)} ${ky.toFixed(1)}`,
                                `L ${(x2 - dir * r).toFixed(1)} ${ky.toFixed(1)}`,
                                `Q ${x2.toFixed(1)} ${ky.toFixed(1)} ${x2.toFixed(1)} ${(ky + r).toFixed(1)}`,
                                `L ${x2.toFixed(1)} ${y2.toFixed(1)}`,
                              ].join(' ');
                            }
                            return (
                              <g key={`stem-${c.id}`}>
                                <path
                                  d={d}
                                  fill="none"
                                  stroke={strokeColor}
                                  strokeWidth={isHi ? 2.1 : 1.3}
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                                <circle
                                  cx={x2}
                                  cy={y2}
                                  r={isHi ? 3 : 2}
                                  fill={isHi ? '#FFFFFF' : strokeColor}
                                />
                              </g>
                            );
                          })}
                      </svg>
                    )}

                    {/* Square Pin Blocks (individual or neatly joined side-by-side when nearby) */}
                    {timelineSynopticLayout.blocks.map((block) => {
                      const isMulti = block.items.length > 1;
                      const hasHi = block.items.some(
                        (it) =>
                          it.comment.id === activeCommentId ||
                          it.comment.id === snappedMarkerId ||
                          it.comment.id === hoveredMarkerId
                      );
                      const topPx =
                        block.row === 1
                          ? 2
                          : timelineSynopticLayout.laneHeight - 18 - timelineSynopticLayout.chipSize;

                      return (
                        <div
                          key={block.id}
                          style={{
                            left: `${block.left}px`,
                            top: `${topPx}px`,
                          }}
                          className={`pointer-events-auto absolute flex items-center ${
                            hasHi ? 'z-30' : 'z-10 hover:z-30'
                          } ${
                            isMulti
                              ? 'gap-[2px] rounded-lg bg-[#0E1226]/95 border border-white/15 p-[2px] shadow-[0_4px_14px_rgba(0,0,0,0.75)]'
                              : ''
                          }`}
                        >
                          {block.items.map((item) => {
                            const c = item.comment;
                            const isActive = c.id === activeCommentId || c.id === snappedMarkerId;
                            const isHovered = c.id === hoveredMarkerId;
                            const isDraftMarker = Boolean(c.is_ai_draft);
                            const cleanTitle = stripLegacySeverityPrefix(c.body).clean;
                            const chronoNum = timelineNumberMap[c.id];
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onMouseEnter={() => setHoveredMarkerId(c.id)}
                                onMouseLeave={() =>
                                  setHoveredMarkerId((prev) => (prev === c.id ? null : prev))
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectComment(c, true);
                                }}
                                style={{
                                  width: `${timelineSynopticLayout.chipSize}px`,
                                  height: `${timelineSynopticLayout.chipSize}px`,
                                }}
                                title={`${chronoNum != null ? `#${chronoNum} · ` : ''}${formatTimecode(c.timestamp_sec as number)} · ${isDraftMarker ? 'Mango Intelligence' : cleanAuthorName(c.author_name)}: ${cleanTitle}`}
                                className={`flex items-center justify-center rounded-[6px] text-[11px] font-extrabold leading-none tabular-nums transition-transform cursor-pointer ${
                                  isActive
                                    ? 'bg-white text-[#111428] ring-2 ring-[#FF6F57] scale-110 shadow-[0_2px_10px_rgba(255,111,87,0.65)] z-20'
                                    : isHovered
                                      ? 'bg-[#FFC557] text-[#111428] scale-110 z-20 shadow-md'
                                      : isDraftMarker
                                        ? 'bg-[#161B33] text-[#FFC557] border border-[#FFC557]/75'
                                        : c.resolved
                                          ? 'bg-emerald-500/90 text-[#071610] border border-emerald-200/50'
                                          : 'bg-[#FF6F57] text-white border border-white/35 shadow-sm'
                                }`}
                              >
                                {isDraftMarker ? (
                                  <Clapperboard className="w-3 h-3" />
                                ) : chronoNum != null ? (
                                  chronoNum
                                ) : (
                                  <MessageSquare className="w-3 h-3" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>

                  {/* Smooth Draggable Scrubber Track (generous vertical hit area for effortless grabbing) */}
                  <div
                    ref={scrubberTrackRef}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setIsScrubbing(true);
                      scrubFromClientX(e.clientX, e.shiftKey);
                    }}
                    onPointerMove={(e) => {
                      if (!isScrubbing) return;
                      scrubFromClientX(e.clientX, e.shiftKey);
                    }}
                    onPointerUp={(e) => {
                      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                        e.currentTarget.releasePointerCapture(e.pointerId);
                      }
                      setIsScrubbing(false);
                      // Lock active selection if we landed on (or right next to) a comment marker so its square stays highlighted white!
                      if (snappedMarkerId) {
                        setActiveCommentId(snappedMarkerId);
                      } else if (videoRef.current) {
                        const landedSec = videoRef.current.currentTime;
                        const match = visibleComments.find(
                          (c) =>
                            c.timestamp_sec != null &&
                            Math.abs((c.timestamp_sec as number) - landedSec) <= 0.15
                        );
                        if (match) setActiveCommentId(match.id);
                      }
                      setSnappedMarkerId(null);
                    }}
                    onPointerCancel={() => {
                      setIsScrubbing(false);
                      setSnappedMarkerId(null);
                    }}
                    className="relative py-2 -my-2 cursor-ew-resize touch-none group"
                    title="Arrastra para recorrer el video (imán suave a marcadores; mantén Shift para arrastre libre)"
                  >
                    <div className="relative h-2.5 bg-[#2A2F56] rounded-full">
                      <div
                        className="h-full bg-gradient-to-r from-[#FF6F57] to-[#FFC557] rounded-full pointer-events-none"
                        style={{ width: `${duration > 0 ? (currentTime / duration) * 100 : 0}%` }}
                      />

                      {/* Subtle vertical ticks inside the bar for exact frame alignment (always BELOW the playhead knob) */}
                      {visibleComments.map((c) => {
                        if (c.timestamp_sec == null || duration <= 0) return null;
                        const pct = Math.max(0, Math.min(100, (c.timestamp_sec / duration) * 100));
                        const isActive = c.id === activeCommentId || c.id === snappedMarkerId;
                        return (
                          <span
                            key={`tick-${c.id}`}
                            style={{ left: `${pct}%` }}
                            className={`pointer-events-none absolute top-0 bottom-0 -translate-x-1/2 ${
                              isActive ? 'w-[2.5px] bg-white/95 z-10' : 'w-[1.5px] bg-[#0B0D18]/70 z-10'
                            }`}
                          />
                        );
                      })}

                      {/* Playhead knob — ALWAYS on top (z-30) and smoothly draggable */}
                      <span
                        style={{ left: `${duration > 0 ? (currentTime / duration) * 100 : 0}%` }}
                        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full bg-white ring-2 ring-[#1B1F3B] z-30 transition-transform ${
                          isScrubbing
                            ? 'w-5 h-5 scale-110 shadow-[0_0_14px_rgba(255,197,87,0.9)]'
                            : 'w-4 h-4 shadow-[0_0_10px_rgba(255,255,255,0.75)] group-hover:scale-115'
                        }`}
                      />
                    </div>
                  </div>
                </div>

                {/* Responsive Transport Bar: Ultra-compact single row on mobile, full 3-column on md+ */}
                <div className="flex items-center justify-between gap-2 md:grid md:grid-cols-3 md:gap-2.5">
                  {/* LEFT: Time (+ Frame Counter & FPS on md+ only to keep mobile ultra clean) */}
                  <div className="flex items-center gap-1.5 sm:gap-2 md:order-1 min-w-0">
                    <span className="font-mono text-sm sm:text-base md:text-lg font-bold text-white tabular-nums whitespace-nowrap tracking-tight">
                      {formatTimecode(currentTime)}
                      <span className="text-zinc-400 font-medium text-xs sm:text-sm md:text-base">
                        {' '}/ {formatTimecode(duration)}
                      </span>
                    </span>
                    <span
                      title={`Cuadro ${frameInSecond} de ${fpsInt} en este segundo (cuadro total #${totalFrameNumber})`}
                      className="hidden md:inline-flex items-center gap-1 rounded-lg bg-[#2A2F56] border border-[#FF6F57]/35 px-2 py-1 font-mono text-xs tabular-nums"
                    >
                      <span className="text-[#FFC557] font-bold">
                        F {String(frameInSecond).padStart(2, '0')}
                      </span>
                      <span className="text-zinc-400">#{totalFrameNumber}</span>
                    </span>
                    <span
                      title="Cuadros por segundo detectados automáticamente del archivo (fijo)"
                      className="hidden md:inline-flex rounded-lg bg-[#111428] border border-white/10 px-2 py-1 text-[11px] font-mono text-zinc-300"
                    >
                      {displayFpsLabel}
                    </span>
                  </div>

                  {/* CENTER TRANSPORT: Compact on mobile, full size on md+ */}
                  <div className="flex items-center justify-center gap-1.5 md:gap-2.5 md:order-2 shrink-0">
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        startHoldScrub(-1);
                      }}
                      onPointerUp={stopHoldScrub}
                      onPointerLeave={stopHoldScrub}
                      onPointerCancel={stopHoldScrub}
                      className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-[#2A2F56] hover:bg-[#363d6e] active:scale-95 border border-white/10 text-white flex items-center justify-center transition cursor-pointer select-none touch-none"
                      title="Clic: retroceder 1 cuadro (←) · Mantener presionado: retroceso progresivo"
                    >
                      <SkipBack className="w-4 h-4 md:w-5 md:h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={togglePlay}
                      className="w-10 h-10 md:w-12 md:h-12 rounded-xl md:rounded-2xl bg-[#FF6F57] hover:bg-[#ff826d] text-white flex items-center justify-center shadow-lg shadow-[#FF6F57]/30 transition cursor-pointer"
                      title="Reproducir / Pausar (Espacio)"
                    >
                      {isPlaying ? <Pause className="w-5 h-5 md:w-6 md:h-6" /> : <Play className="w-5 h-5 md:w-6 md:h-6 ml-0.5" />}
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        startHoldScrub(1);
                      }}
                      onPointerUp={stopHoldScrub}
                      onPointerLeave={stopHoldScrub}
                      onPointerCancel={stopHoldScrub}
                      className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-[#2A2F56] hover:bg-[#363d6e] active:scale-95 border border-white/10 text-white flex items-center justify-center transition cursor-pointer select-none touch-none"
                      title="Clic: avanzar 1 cuadro (→) · Mantener presionado: avance progresivo"
                    >
                      <SkipForward className="w-4 h-4 md:w-5 md:h-5" />
                    </button>
                  </div>

                  {/* RIGHT: Mobile = Pencil toggle (+ Undo if drawing) + Speed | Desktop = Speed, Loop, Mute */}
                  <div className="flex items-center justify-end gap-1.5 md:gap-2 md:order-3 shrink-0">
                    {/* Mobile-only fine finger pencil toggle (no heavy shapes/palette clutter) */}
                    <button
                      type="button"
                      onClick={() => {
                        if (drawMode === 'freehand') {
                          setDrawMode('pin');
                        } else {
                          setDrawColor('#FFC557');
                          setDrawMode('freehand');
                        }
                      }}
                      title={drawMode === 'freehand' ? 'Desactivar lápiz' : 'Dibujar con el dedo sobre el video'}
                      className={`md:hidden inline-flex items-center gap-1 h-9 px-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                        drawMode === 'freehand'
                          ? 'bg-[#FFC557] border-[#FFC557] text-[#111428] shadow'
                          : 'bg-white/10 border-white/10 text-zinc-200'
                      }`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {(draftShapes.length > 0 || shapeHistory.length > 0) && (
                      <button
                        type="button"
                        onClick={handleUndoDraftShape}
                        title="Deshacer último trazo"
                        className="md:hidden h-9 w-9 rounded-xl bg-white/10 border border-white/10 text-zinc-200 flex items-center justify-center cursor-pointer"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      onClick={() => {
                        const idx = SPEEDS.indexOf(playbackRate);
                        const next = SPEEDS[(idx + 1) % SPEEDS.length];
                        setPlaybackRate(next);
                        if (videoRef.current) videoRef.current.playbackRate = next;
                      }}
                      className="h-9 md:h-10 px-2.5 md:px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-zinc-200 font-mono text-xs md:text-sm font-semibold cursor-pointer"
                      title="Velocidad de reproducción"
                    >
                      {playbackRate}x
                    </button>
                    {/* Loop & Mute hidden on mobile (controlled natively by phone hardware / unneeded clutter) */}
                    <button
                      onClick={() => setLoop((l) => !l)}
                      className={`hidden md:flex w-10 h-10 rounded-xl items-center justify-center border cursor-pointer transition ${
                        loop
                          ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                          : 'bg-white/10 border-white/10 text-zinc-300 hover:text-white'
                      }`}
                      title="Repetir en bucle"
                    >
                      <Repeat className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setMuted((m) => !m)}
                      className="hidden md:flex w-10 h-10 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-zinc-200 items-center justify-center cursor-pointer"
                      title={muted ? 'Activar sonido' : 'Silenciar'}
                    >
                      {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* IMAGE / PDF PAGE & ZOOM CONTROLS */}
            {(asset.media_type === 'image' || asset.media_type === 'pdf') && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                {asset.media_type === 'pdf' ? (
                  <div className="flex items-center gap-2">
                    <button
                      disabled={pdfPage <= 1}
                      onClick={() => {
                        setActiveCommentId(null);
                        setPdfPage((p) => Math.max(1, p - 1));
                      }}
                      className="p-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>
                    <span className="font-medium text-zinc-200">
                      Pág. <strong className="text-[#FFC557]">{pdfPage}</strong> / {pdfTotalPages}
                    </span>
                    <button
                      disabled={pdfPage >= pdfTotalPages}
                      onClick={() => {
                        setActiveCommentId(null);
                        setPdfPage((p) => Math.min(pdfTotalPages, p + 1));
                      }}
                      className="p-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>
                  </div>
                ) : (
                  <div className="text-zinc-300">Toca cualquier zona para comentar</div>
                )}

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/15 text-zinc-200 cursor-pointer"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setZoom(1)}
                    className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-zinc-200 font-mono text-xs sm:text-sm cursor-pointer"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <button
                    onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/15 text-zinc-200 cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* COMPACT GROUPED ANNOTATION TOOLBAR (Zero layout shift: Señalar + Dibujar ▾ + Color ▾ fixed left; Undo/Clear cleanly docked right) */}
            {(() => {
              const drawingTools = [
                { id: 'freehand' as const, label: 'Lápiz', icon: <Pencil className="w-3.5 h-3.5" /> },
                { id: 'arrow' as const, label: 'Flecha', icon: <ArrowUpRight className="w-3.5 h-3.5" /> },
                { id: 'rect' as const, label: 'Cuadro', icon: <Square className="w-3.5 h-3.5" /> },
                { id: 'circle' as const, label: 'Círculo', icon: <Circle className="w-3.5 h-3.5" /> },
              ];
              const activeDrawTool = drawingTools.find((t) => t.id === drawMode) || null;
              const activeColorObj = DRAW_COLORS.find((c) => c.value === drawColor) || DRAW_COLORS[0];

              return (
                <div className="hidden md:flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  {/* LEFT FIXED CONTROLS (never shift horizontally) */}
                  <div className="flex items-center gap-2 shrink-0">
                    {/* 1. Primary default tool: Señalar */}
                    <button
                      type="button"
                      onClick={() => {
                        setDrawMode('pin');
                        setShowDrawToolsMenu(false);
                        setShowColorMenu(false);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer whitespace-nowrap ${
                        drawMode === 'pin'
                          ? 'bg-[#FF6F57] text-white font-semibold shadow'
                          : 'bg-[#2A2F56]/70 text-zinc-200 hover:bg-[#2A2F56] border border-white/10'
                      }`}
                    >
                      <MousePointerClick className="w-4 h-4" />
                      <span>Señalar</span>
                    </button>

                    {/* 2. Grouped Drawing Tools Popover: arms Lápiz by default immediately while opening menu! */}
                    <div className="relative" data-toolbar-popover="true">
                      <button
                        type="button"
                        onClick={() => {
                          setShowColorMenu(false);
                          if (drawMode === 'pin') {
                            setDrawMode('freehand');
                            setShowDrawToolsMenu(true);
                          } else {
                            setShowDrawToolsMenu((v) => !v);
                          }
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer whitespace-nowrap border ${
                          activeDrawTool
                            ? 'bg-[#FF6F57] border-[#FF6F57] text-white font-semibold shadow'
                            : showDrawToolsMenu
                              ? 'bg-[#2A2F56] border-[#FFC557]/50 text-white'
                              : 'bg-[#2A2F56]/70 border-white/10 text-zinc-200 hover:bg-[#2A2F56]'
                        }`}
                      >
                        {activeDrawTool ? activeDrawTool.icon : <Pencil className="w-3.5 h-3.5" />}
                        <span>{activeDrawTool ? activeDrawTool.label : 'Dibujar'}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 opacity-80 transition-transform ${
                            showDrawToolsMenu ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {showDrawToolsMenu && (
                        <div className="animate-mango-popover-up absolute bottom-full left-0 mb-2 z-50 flex items-center gap-1 rounded-2xl border border-white/15 bg-[#111529]/98 backdrop-blur-xl p-1.5 shadow-[0_16px_44px_rgba(0,0,0,0.85)]">
                          {drawingTools.map((tool) => {
                            const selected = drawMode === tool.id;
                            return (
                              <button
                                key={tool.id}
                                type="button"
                                onClick={() => {
                                  setDrawMode(tool.id);
                                  setShowDrawToolsMenu(false);
                                }}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                                  selected
                                    ? 'bg-[#FF6F57] text-white font-semibold shadow'
                                    : 'text-zinc-200 hover:bg-white/10'
                                }`}
                              >
                                {tool.icon}
                                <span>{tool.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* 3. Compact Color Picker Popover */}
                    <div className="relative" data-toolbar-popover="true">
                      <button
                        type="button"
                        onClick={() => {
                          setShowColorMenu((v) => !v);
                          setShowDrawToolsMenu(false);
                        }}
                        title={`Color de trazo: ${activeColorObj.name}`}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                          showColorMenu
                            ? 'bg-[#2A2F56] border-[#FFC557]/50 text-white'
                            : 'bg-[#111428] border-white/10 text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full ring-2 ring-white/75 shrink-0"
                          style={{ backgroundColor: drawColor }}
                        />
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${
                            showColorMenu ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {showColorMenu && (
                        <div className="animate-mango-popover-up absolute bottom-full left-0 mb-2 z-50 flex items-center gap-1.5 rounded-2xl border border-white/15 bg-[#111529]/98 backdrop-blur-xl px-2.5 py-2 shadow-[0_16px_44px_rgba(0,0,0,0.85)]">
                          {DRAW_COLORS.map((c) => (
                            <button
                              key={c.value}
                              type="button"
                              onClick={() => {
                                setDrawColor(c.value);
                                setShowColorMenu(false);
                              }}
                              title={c.name}
                              className={`w-6 h-6 rounded-full cursor-pointer transition shrink-0 ${
                                drawColor === c.value
                                  ? 'ring-2 ring-white scale-115'
                                  : 'opacity-80 hover:opacity-100 hover:scale-110'
                              }`}
                              style={{ backgroundColor: c.value }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* RIGHT DEDICATED SLOT FOR STROKE UNDO / CLEAR (zero shift on left buttons; Deshacer also restores Limpiar!) */}
                  <div
                    className={`flex items-center gap-1.5 shrink-0 transition-opacity ${
                      draftShapes.length > 0 || shapeHistory.length > 0
                        ? 'opacity-100 pointer-events-auto'
                        : 'opacity-0 pointer-events-none select-none'
                    }`}
                    aria-hidden={draftShapes.length === 0 && shapeHistory.length === 0}
                  >
                    <span className="text-[11px] font-mono text-zinc-400 mr-1">
                      {draftShapes.length} {draftShapes.length === 1 ? 'trazo' : 'trazos'}
                    </span>
                    <button
                      type="button"
                      disabled={shapeHistory.length === 0}
                      tabIndex={shapeHistory.length > 0 ? 0 : -1}
                      onClick={handleUndoDraftShape}
                      title="Deshacer último cambio de dibujo (también recupera lo limpiado · Ctrl+Z)"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-zinc-200 text-xs font-medium cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      <span>Deshacer</span>
                    </button>
                    <button
                      type="button"
                      disabled={draftShapes.length === 0}
                      tabIndex={draftShapes.length > 0 ? 0 : -1}
                      onClick={handleClearDraftShapes}
                      title="Limpiar dibujo actual (puedes deshacerlo con Deshacer o Ctrl+Z)"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/25 text-rose-300 text-xs font-medium cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      <span>Limpiar</span>
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </section>

        {/* RIGHT SIDEBAR: Adaptive width — narrower for horizontal 16:9 videos (more player room!), roomier for vertical 9:16 */}
        <aside
          className={`w-full shrink-0 border-t lg:border-t-0 lg:border-l border-white/10 bg-[#14172E] flex flex-col lg:min-h-0 transition-[width] duration-300 ${
            asset.media_type === 'video' && videoDimensions && videoDimensions.w > videoDimensions.h
              ? 'lg:w-[345px] xl:w-[375px] 2xl:w-[400px]'
              : 'lg:w-[440px] xl:w-[485px] 2xl:w-[520px]'
          }`}
        >
          {/* Compact, integrated filter tabs (no parentheses, no search bar) */}
          <div className="px-3 py-2 border-b border-white/10 shrink-0">
            <div className="grid grid-cols-3 gap-1 bg-[#101326] p-0.5 rounded-lg border border-white/[0.08] text-xs">
              <button
                onClick={() => setFilterTab('open')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md font-medium transition cursor-pointer ${
                  filterTab === 'open'
                    ? 'bg-[#FF6F57] text-white font-semibold shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <span>Abiertos</span>
                <span
                  className={`font-mono text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                    filterTab === 'open' ? 'bg-black/20 text-white' : 'bg-white/[0.06] text-zinc-400'
                  }`}
                >
                  {openCount}
                </span>
              </button>
              <button
                onClick={() => setFilterTab('resolved')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md font-medium transition cursor-pointer ${
                  filterTab === 'resolved'
                    ? 'bg-emerald-500 text-[#071610] font-semibold shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <span>Resueltos</span>
                <span
                  className={`font-mono text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                    filterTab === 'resolved' ? 'bg-black/15 text-[#071610]' : 'bg-white/[0.06] text-zinc-400'
                  }`}
                >
                  {resolvedCount}
                </span>
              </button>
              <button
                onClick={() => setFilterTab('all')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md font-medium transition cursor-pointer ${
                  filterTab === 'all'
                    ? 'bg-white/15 text-white font-semibold shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <span>Todos</span>
                <span
                  className={`font-mono text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                    filterTab === 'all' ? 'bg-black/25 text-white' : 'bg-white/[0.06] text-zinc-400'
                  }`}
                >
                  {visibleComments.length}
                </span>
              </button>
            </div>
          </div>

          {/* COMMENTS FEED */}
          <div ref={mobileFeedAnchorRef} className="flex-1 overflow-y-auto p-3 sm:p-3.5 space-y-2.5 sm:space-y-3 min-h-0">
            {/* Private Mango Intelligence Drafts Banner (Studio only) */}
            {effectiveStudio && aiDraftCount > 0 && (
              <div className="rounded-2xl border border-[#FFC557]/30 bg-[#13172B] px-3.5 py-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                    <Clapperboard className="w-3.5 h-3.5 text-[#FFC557]" />
                    {aiDraftCount} {aiDraftCount === 1 ? 'nota privada' : 'notas privadas'} · Mango Intelligence
                  </span>
                  <span className="text-[10.5px] text-zinc-400">Solo tú las ves</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePublishAllAiDrafts}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#FFC557] hover:bg-[#ffd075] text-[#111428] text-xs font-bold py-1.5 transition cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" /> Publicar todas
                  </button>
                  <button
                    type="button"
                    onClick={executeDiscardAllAiDrafts}
                    className="px-3 py-1.5 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-rose-500/15 hover:text-rose-200 text-xs text-zinc-300 transition cursor-pointer"
                  >
                    Descartar
                  </button>
                </div>
              </div>
            )}

            {/* Mobile Single-Comment Focus Navigator + Effortless Numbered Jump Chips */}
            {isMobileViewport && mobileOrderedComments.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#101326] border border-white/[0.08] px-2.5 py-1.5">
                  {mobileCommentsMode === 'single' ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={mobileOrderedComments.length <= 1}
                        onClick={() => {
                          const prevIdx =
                            (activeMobileIndex - 1 + mobileOrderedComments.length) %
                            mobileOrderedComments.length;
                          handleSelectComment(mobileOrderedComments[prevIdx]);
                        }}
                        className="p-1.5 rounded-lg bg-white/[0.07] active:scale-95 text-zinc-200 disabled:opacity-30 cursor-pointer"
                        aria-label="Comentario anterior"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="text-xs font-semibold text-zinc-200 tabular-nums px-1">
                        Nota <strong className="text-[#FFC557]">{activeMobileIndex + 1}</strong> / {mobileOrderedComments.length}
                      </span>
                      <button
                        type="button"
                        disabled={mobileOrderedComments.length <= 1}
                        onClick={() => {
                          const nextIdx = (activeMobileIndex + 1) % mobileOrderedComments.length;
                          handleSelectComment(mobileOrderedComments[nextIdx]);
                        }}
                        className="p-1.5 rounded-lg bg-white/[0.07] active:scale-95 text-zinc-200 disabled:opacity-30 cursor-pointer"
                        aria-label="Siguiente comentario"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold text-zinc-300">
                      Viendo los {mobileOrderedComments.length} comentarios
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setMobileCommentsMode((m) => (m === 'single' ? 'all' : 'single'))
                    }
                    className="px-2.5 py-1 rounded-lg bg-white/[0.07] hover:bg-white/15 border border-white/10 text-[11px] font-semibold text-[#FFC557] transition cursor-pointer shrink-0"
                  >
                    {mobileCommentsMode === 'single'
                      ? `Mostrar todos (${mobileOrderedComments.length})`
                      : 'Individual'}
                  </button>
                </div>

                {/* Finger-friendly horizontal jump strip (solves tapping #1 vs #2 when pins are tight on timeline!) */}
                {mobileCommentsMode === 'single' && mobileOrderedComments.length > 1 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {mobileOrderedComments.map((item, idx) => {
                      const selected = idx === activeMobileIndex;
                      const num = timelineNumberMap[item.id];
                      const isGen = !item.is_ai_draft && item.timestamp_sec == null && item.page_number == null;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectComment(item)}
                          className={`inline-flex items-center gap-1 shrink-0 h-8 px-2.5 rounded-lg text-xs font-bold transition cursor-pointer border ${
                            selected
                              ? 'bg-[#FF6F57] border-[#FF6F57] text-white shadow'
                              : item.is_ai_draft
                                ? 'bg-[#12162A] border-[#FFC557]/40 text-[#FFC557]'
                                : item.resolved
                                  ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                                  : 'bg-white/[0.05] border-white/10 text-zinc-300'
                          }`}
                        >
                          {item.is_ai_draft ? (
                            <Clapperboard className="w-3 h-3" />
                          ) : isGen ? (
                            <Pin className="w-3 h-3" />
                          ) : (
                            <span>{num ?? idx + 1}</span>
                          )}
                          {item.timestamp_sec != null && (
                            <span className={`font-mono text-[10px] font-medium ${selected ? 'text-white/90' : 'text-zinc-400'}`}>
                              {formatTimecode(item.timestamp_sec)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {loadingComments ? (
              <div className="text-center text-sm text-zinc-500 py-8">Cargando comentarios...</div>
            ) : filteredComments.length === 0 ? (
              <div className="text-center py-10 px-5">
                <MessageSquare className="w-9 h-9 text-zinc-700 mx-auto mb-2.5" />
                <p className="text-sm font-semibold text-zinc-300">
                  {filterTab === 'resolved'
                    ? 'Aún no hay comentarios marcados como resueltos.'
                    : 'Sin comentarios aquí todavía.'}
                </p>
                <p className="text-sm text-zinc-400 mt-1.5 leading-relaxed">
                  Haz clic en cualquier parte del{' '}
                  {asset.media_type === 'video' ? 'video' : asset.media_type === 'pdf' ? 'PDF' : 'diseño'} o dibuja encima para dejar una nota.
                </p>
              </div>
            ) : (
              <>
                {/* PINNED GENERAL COMMENTS SECTION (Filestage-style, always at the top) */}
                {displayedGeneralComments.length > 0 && (
                  <div className="space-y-2 pb-2 border-b border-white/10">
                    {!isSingleMobileView && (
                      <div className="flex items-center gap-1.5 px-1 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                        <Pin className="w-3 h-3 text-[#FFC557]" />
                        <span>Comentarios generales ({generalComments.length})</span>
                      </div>
                    )}
                    {displayedGeneralComments.map((comment) => {
                      const isActive = comment.id === activeCommentId;
                      const isEditingThis = editingCommentId === comment.id;
                      const showStudioActions = !effectiveStudio || isActive || isEditingThis || replyingToId === comment.id;
                      const seekHandler =
                        asset.media_type === 'video' ? (s: number) => seekTo(s, true) : null;
                      return (
                        <div
                          key={comment.id}
                          onClick={() => handleSelectComment(comment)}
                          className={`rounded-2xl border p-3.5 transition cursor-pointer ${
                            isActive
                              ? 'bg-[#1C223B] border-[#FFC557]/85 ring-1 ring-[#FFC557]/25 shadow-lg shadow-[#FFC557]/10'
                              : comment.resolved
                                ? 'bg-[#11131B]/70 border-white/5 opacity-75 hover:opacity-100'
                                : 'bg-[#161B2E] border-white/10 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-6 h-6 rounded-full bg-[#FFC557]/15 border border-[#FFC557]/35 text-[#FFC557] flex items-center justify-center shrink-0">
                                <Pin className="w-3 h-3" />
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <span className="text-sm font-semibold text-white truncate">
                                  {cleanAuthorName(comment.author_name)}
                                </span>
                                {comment.author_role === 'studio' && (
                                  <span className="text-[9.5px] uppercase font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                                    MANGO
                                  </span>
                                )}
                                <span className="text-[10.5px] font-medium px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-300">
                                  General
                                </span>
                              </div>
                            </div>
                            {showStudioActions && (
                              <div className="flex items-center gap-1 shrink-0">
                                {effectiveStudio && !isEditingThis && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setEditingCommentId(comment.id);
                                      setEditingCommentBody(comment.body);
                                    }}
                                    title="Editar comentario"
                                    className="p-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-zinc-300 hover:text-[#FFC557] transition cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleResolved(comment);
                                  }}
                                  title={comment.resolved ? 'Reabrir comentario' : 'Marcar como resuelto'}
                                  className={`p-1.5 rounded-lg border transition cursor-pointer ${
                                    comment.resolved
                                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30'
                                      : 'bg-white/[0.05] border-white/10 text-zinc-300 hover:text-emerald-300 hover:border-emerald-500/40'
                                  }`}
                                >
                                  {comment.resolved ? (
                                    <RotateCcw className="w-3.5 h-3.5" />
                                  ) : (
                                    <Check className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                {effectiveStudio && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      executeDeleteComment(comment);
                                    }}
                                    title="Eliminar comentario (Ctrl+Z para deshacer)"
                                    className="p-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-zinc-400 hover:text-rose-400 transition cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          {isEditingThis ? (
                            <div onClick={(e) => e.stopPropagation()} className="space-y-2">
                              <AutoGrowTextarea
                                autoFocus
                                value={editingCommentBody}
                                onFocus={(e) => handleMobileFieldFocus(e.currentTarget)}
                                onBlur={restoreMobileScrollAfterKeyboard}
                                onChange={(e) => setEditingCommentBody(e.target.value)}
                                className="w-full rounded-xl bg-[#0B0D12] border border-[#FFC557]/45 p-2.5 text-sm text-white focus:outline-none focus:border-[#FFC557]"
                              />
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCommentId(null);
                                    setEditingCommentBody('');
                                    restoreMobileScrollAfterKeyboard();
                                  }}
                                  className="px-2.5 py-1 rounded-lg text-xs text-zinc-400 hover:text-white cursor-pointer"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleSavePublishedCommentEdit(comment);
                                    restoreMobileScrollAfterKeyboard();
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#FFC557] hover:bg-[#ffd075] text-[#111428] text-xs font-bold cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" /> Guardar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p
                              className={`text-[13.5px] leading-relaxed whitespace-pre-wrap ${
                                comment.resolved ? 'line-through text-zinc-400' : 'text-zinc-100'
                              }`}
                            >
                              {renderCommentBody(comment.body, seekHandler, false)}
                            </p>
                          )}

                          {comment.resolved && (
                            <div className="mt-2 text-xs text-emerald-400/90 flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Resuelto por {comment.resolved_by || 'Editor'}
                            </div>
                          )}

                          {comment.replies && comment.replies.length > 0 && (
                            <div className="mt-2.5 pl-3 border-l-2 border-white/15 space-y-2">
                              {comment.replies.map((rep) => (
                                <div key={rep.id} className="text-sm">
                                  <span className="font-semibold text-zinc-200">{rep.author_name}</span>
                                  {rep.author_role === 'studio' && (
                                    <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                                      MANGO
                                    </span>
                                  )}
                                  <p className="text-zinc-300 mt-0.5 whitespace-pre-wrap">
                                    {renderCommentBody(rep.body, seekHandler, false)}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}

                          {showStudioActions && (
                            <div className="mt-2.5 pt-2 border-t border-white/5 flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setReplyingToId(replyingToId === comment.id ? null : comment.id);
                                  setReplyText('');
                                }}
                                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-amber-300 cursor-pointer"
                              >
                                <Reply className="w-3.5 h-3.5" /> Responder
                              </button>
                              <span className="text-xs text-zinc-500">
                                {new Date(comment.created_at).toLocaleTimeString('es-MX', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                          )}

                          {replyingToId === comment.id && (
                            <div onClick={(e) => e.stopPropagation()} className="mt-2 flex items-center gap-2">
                              <input
                                autoFocus
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleReplySubmit(comment.id);
                                  }
                                }}
                                placeholder="Escribe una respuesta..."
                                className="flex-1 rounded-xl bg-[#0B0D12] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                              />
                              <button
                                type="button"
                                onClick={() => handleReplySubmit(comment.id)}
                                className="p-2.5 rounded-xl bg-amber-500 text-black hover:bg-amber-400 cursor-pointer"
                              >
                                <Send className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* TIMECODED & MANGO AI COMMENTS */}
                {displayedTimedComments.map((comment) => {
                const isActive = comment.id === activeCommentId;
                const isDraft = Boolean(comment.is_ai_draft);
                const isEditingThisDraft = editingDraftId === comment.id;
                const isEditingPublished = editingCommentId === comment.id;
                const showPublishedActions = !effectiveStudio || isActive || isEditingPublished || replyingToId === comment.id;
                const seekHandler =
                  asset.media_type === 'video' ? (s: number) => seekTo(s, true) : null;
                const parsedBody = isDraft
                  ? stripLegacySeverityPrefix(comment.body)
                  : { clean: comment.body, highPriority: false };
                return (
                  <div
                    key={comment.id}
                    onClick={() => handleSelectComment(comment)}
                    className={`rounded-2xl border p-3.5 transition cursor-pointer ${
                      isDraft
                        ? isActive
                          ? 'bg-[#19203B] border-[#FFC557] ring-1 ring-[#FFC557]/30 shadow-lg shadow-[#FFC557]/12'
                          : 'bg-[#111527] border-[#FFC557]/25 hover:border-[#FFC557]/55'
                        : isActive
                          ? 'bg-[#1C223B] border-[#FFC557]/85 ring-1 ring-[#FFC557]/25 shadow-lg shadow-[#FFC557]/10'
                          : comment.resolved
                            ? 'bg-[#11131B]/70 border-white/5 opacity-75 hover:opacity-100'
                            : 'bg-[#141722] border-white/10 hover:border-white/20'
                    }`}
                  >
                    {/* Clean, Uncluttered Header Row */}
                    {isDraft ? (
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <Clapperboard className="w-3.5 h-3.5 text-[#FFC557] shrink-0" />
                          {comment.timestamp_sec != null && (
                            <span className="inline-flex items-center gap-1 font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-[#FFC557]/15 text-[#FFC557]">
                              {formatTimecode(comment.timestamp_sec)}
                            </span>
                          )}
                          {comment.page_number != null && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-300">
                              Pág. {comment.page_number}
                            </span>
                          )}
                          {comment.ai_category && (
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-white/[0.06] text-zinc-300">
                              {comment.ai_category}
                            </span>
                          )}
                          {parsedBody.highPriority && (
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                              Clave
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-500 shrink-0">
                          Privado
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                              comment.resolved
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                : 'bg-amber-500 text-black'
                            }`}
                          >
                            {timelineNumberMap[comment.id] ?? getInitials(cleanAuthorName(comment.author_name))}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold text-white truncate">
                                {cleanAuthorName(comment.author_name)}
                              </span>
                              {comment.author_role === 'studio' && (
                                <span className="text-[9.5px] uppercase font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                                  MANGO
                                </span>
                              )}
                              {comment.timestamp_sec != null && (
                                <span className="font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded bg-white/[0.06] text-[#FFC557]">
                                  {formatTimecode(comment.timestamp_sec)}
                                </span>
                              )}
                              {comment.page_number != null && (
                                <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300">
                                  Pág. {comment.page_number}
                                </span>
                              )}
                              {comment.annotations.length > 0 && (
                                <span
                                  title="Incluye dibujo sobre el cuadro"
                                  className="inline-flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300"
                                >
                                  <Pencil className="w-2.5 h-2.5" />
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Progressive-disclosure controls: revealed on click/selection in Studio view */}
                        {showPublishedActions && (
                          <div className="flex items-center gap-1 shrink-0">
                            {effectiveStudio && !isEditingPublished && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingCommentId(comment.id);
                                  setEditingCommentBody(comment.body);
                                }}
                                title="Editar comentario"
                                className="p-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-zinc-300 hover:text-[#FFC557] transition cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleResolved(comment);
                              }}
                              title={comment.resolved ? 'Reabrir comentario' : 'Marcar como resuelto'}
                              className={`p-1.5 rounded-lg border transition cursor-pointer ${
                                comment.resolved
                                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30'
                                  : 'bg-white/[0.05] border-white/10 text-zinc-300 hover:text-emerald-300 hover:border-emerald-500/40'
                              }`}
                            >
                              {comment.resolved ? (
                                <RotateCcw className="w-3.5 h-3.5" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                            </button>
                            {effectiveStudio && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  executeDeleteComment(comment);
                                }}
                                title="Eliminar comentario (Ctrl+Z para deshacer)"
                                className="p-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-zinc-400 hover:text-rose-400 transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Comment body (or full-height auto-growing inline editor) */}
                    {isEditingThisDraft ? (
                      <div onClick={(e) => e.stopPropagation()} className="space-y-2">
                        <AutoGrowTextarea
                          autoFocus
                          value={editingDraftBody}
                          onFocus={(e) => handleMobileFieldFocus(e.currentTarget)}
                          onBlur={restoreMobileScrollAfterKeyboard}
                          onChange={(e) => setEditingDraftBody(e.target.value)}
                          className="w-full rounded-xl bg-[#0B0D12] border border-[#FFC557]/45 p-2.5 text-sm leading-relaxed text-white focus:outline-none focus:border-[#FFC557]"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingDraftId(null);
                              setEditingDraftBody('');
                              restoreMobileScrollAfterKeyboard();
                            }}
                            className="px-2.5 py-1 rounded-lg text-xs text-zinc-400 hover:text-white cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handlePublishAiDraft(comment.id, editingDraftBody);
                              restoreMobileScrollAfterKeyboard();
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Guardar y publicar
                          </button>
                        </div>
                      </div>
                    ) : isEditingPublished ? (
                      <div onClick={(e) => e.stopPropagation()} className="space-y-2">
                        <AutoGrowTextarea
                          autoFocus
                          value={editingCommentBody}
                          onFocus={(e) => handleMobileFieldFocus(e.currentTarget)}
                          onBlur={restoreMobileScrollAfterKeyboard}
                          onChange={(e) => setEditingCommentBody(e.target.value)}
                          className="w-full rounded-xl bg-[#0B0D12] border border-[#FFC557]/45 p-2.5 text-sm leading-relaxed text-white focus:outline-none focus:border-[#FFC557]"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCommentId(null);
                              setEditingCommentBody('');
                              restoreMobileScrollAfterKeyboard();
                            }}
                            className="px-2.5 py-1 rounded-lg text-xs text-zinc-400 hover:text-white cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleSavePublishedCommentEdit(comment);
                              restoreMobileScrollAfterKeyboard();
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#FFC557] hover:bg-[#ffd075] text-[#111428] text-xs font-bold cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Guardar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p
                        className={`text-[13.5px] leading-relaxed whitespace-pre-wrap ${
                          comment.resolved ? 'line-through text-zinc-400' : 'text-zinc-100'
                        }`}
                      >
                        {renderCommentBody(parsedBody.clean, seekHandler, isDraft)}
                      </p>
                    )}

                    {/* Clean Private Mango Intelligence Draft Action Bar (1-click Discard, Ctrl+Z to undo) */}
                    {isDraft && !isEditingThisDraft && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="mt-3 pt-2.5 border-t border-white/[0.07] flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => handlePublishAiDraft(comment.id, parsedBody.clean)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#09120E] text-xs font-bold transition cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Publicar
                        </button>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingDraftId(comment.id);
                              setEditingDraftBody(parsedBody.clean);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/12 text-zinc-200 text-xs font-medium transition cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" /> Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => executeDeleteComment(comment)}
                            title="Descartar inmediatamente (Ctrl+Z para deshacer)"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-medium transition cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" /> Descartar
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Attachments */}
                    {comment.attachments.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {comment.attachments.map((att) => {
                          const isImg = att.mime_type.startsWith('image/');
                          const isVid = att.mime_type.startsWith('video/');
                          const isPdf = isPdfAttachment(att);
                          return (
                            <div
                              key={att.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                setLightboxAtt(att);
                              }}
                              className="group rounded-xl bg-[#0B0D12] border border-white/10 hover:border-amber-500/50 p-2.5 flex items-center gap-3 transition cursor-pointer"
                            >
                              {isImg ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={att.url}
                                  alt={att.original_filename}
                                  className="w-12 h-12 rounded-lg object-cover shrink-0 bg-black"
                                />
                              ) : (
                                <div className="w-12 h-12 rounded-lg bg-white/5 flex items-center justify-center shrink-0">
                                  {isVid ? (
                                    <Film className="w-5 h-5 text-amber-400" />
                                  ) : isPdf ? (
                                    <FileText className="w-5 h-5 text-rose-400" />
                                  ) : (
                                    <Paperclip className="w-5 h-5 text-sky-400" />
                                  )}
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-semibold text-zinc-100 truncate group-hover:text-amber-300">
                                  {att.original_filename}
                                </div>
                                <div className="flex items-center gap-2 text-xs text-zinc-400 mt-0.5">
                                  <span>{formatBytes(att.file_size)}</span>
                                  {isPdf && <span className="text-rose-300">PDF · Clic para ver</span>}
                                  {att.storage_driver === 'gdrive' && (
                                    <span className="inline-flex items-center gap-1 text-emerald-400">
                                      <Cloud className="w-3 h-3" /> Drive
                                    </span>
                                  )}
                                </div>
                              </div>
                              <ExternalLink className="w-4 h-4 text-zinc-500 group-hover:text-amber-300 shrink-0" />
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Resolved badge */}
                    {comment.resolved && (
                      <div className="mt-2.5 text-xs text-emerald-400/90 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Resuelto por {comment.resolved_by || 'Editor'}
                      </div>
                    )}

                    {/* Replies */}
                    {comment.replies && comment.replies.length > 0 && (
                      <div className="mt-3 pl-3.5 border-l-2 border-white/15 space-y-2.5">
                        {comment.replies.map((rep) => (
                          <div key={rep.id} className="text-sm">
                            <span className="font-semibold text-zinc-200">{rep.author_name}</span>
                            {rep.author_role === 'studio' && (
                              <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                                MANGO
                              </span>
                            )}
                            <p className="text-zinc-300 mt-0.5 whitespace-pre-wrap">{rep.body}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Reply trigger + 1-Click Learn Criterion (revealed on selection in Studio) */}
                    {!isDraft && showPublishedActions && (
                      <div className="mt-2.5 pt-2.5 border-t border-white/5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setReplyingToId(replyingToId === comment.id ? null : comment.id);
                              setReplyText('');
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-amber-300 cursor-pointer"
                          >
                            <Reply className="w-3.5 h-3.5" /> Responder
                          </button>
                          {effectiveStudio && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setLearnModalComment(comment);
                                setLearnRuleText(comment.body);
                                setLearnRuleCategory(comment.ai_category || 'General');
                                setLearnRuleScope(asset.client_id ? 'client' : 'global');
                              }}
                              title="Guardar este comentario como criterio aprendido para que Mango Intelligence revise futuros videos igual que tú"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#FFC557]/80 hover:text-[#FFC557] cursor-pointer"
                            >
                              <Brain className="w-3.5 h-3.5" /> Añadir a Mango Intelligence
                            </button>
                          )}
                        </div>
                        <span className="text-xs text-zinc-500">
                          {new Date(comment.created_at).toLocaleTimeString('es-MX', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    )}

                    {replyingToId === comment.id && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="mt-2.5 flex items-center gap-2"
                      >
                        <input
                          autoFocus
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleReplySubmit(comment.id);
                            }
                          }}
                          placeholder="Escribe una respuesta..."
                          className="flex-1 rounded-xl bg-[#0B0D12] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                        />
                        <button
                          type="button"
                          onClick={() => handleReplySubmit(comment.id)}
                          className="p-2.5 rounded-xl bg-amber-500 text-black hover:bg-amber-400 cursor-pointer"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              </>
            )}
          </div>

          {/* COMMENT COMPOSER */}
          <form
            data-comment-composer="true"
            onSubmit={handleSubmitComment}
            className="p-3.5 border-t border-white/10 bg-[#12141E] space-y-2.5 shrink-0"
          >
            {/* Active context chips: Timecode vs Pinned General Comment (Filestage-style) */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {asset.media_type === 'video' && (
                <div className="inline-flex items-center rounded-full bg-[#0B0D12] border border-white/10 p-0.5">
                  <button
                    type="button"
                    onClick={() => setIncludeTimestamp(true)}
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full transition cursor-pointer ${
                      includeTimestamp
                        ? 'bg-[#FFC557]/20 text-[#FFC557] font-mono font-semibold'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                    title="Anclar comentario a este segundo exacto"
                  >
                    <Clock className="w-3 h-3" /> {formatTimecode(currentTime)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIncludeTimestamp(false)}
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full transition cursor-pointer ${
                      !includeTimestamp
                        ? 'bg-[#FF6F57]/25 text-[#FFB4A6] font-semibold'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                    title="Comentario general fijado arriba (sin marca de tiempo)"
                  >
                    <Pin className="w-3 h-3" /> General
                  </button>
                </div>
              )}
              {asset.media_type === 'pdf' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 font-semibold">
                  Pág. {pdfPage}
                </span>
              )}
              {draftPin && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-200 font-medium">
                  <MapPin className="w-3.5 h-3.5" /> Pin fijado
                  <button
                    type="button"
                    onClick={() => setDraftPin(null)}
                    className="ml-0.5 hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {draftShapes.length > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300 font-medium">
                  <Pencil className="w-3.5 h-3.5" /> {draftShapes.length} trazo(s)
                  <button
                    type="button"
                    onClick={handleClearDraftShapes}
                    className="ml-0.5 hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
            </div>

            {/* Pending file attachments preview */}
            {draftFiles.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {draftFiles.map((f, idx) => (
                  <span
                    key={`${f.name}-${idx}`}
                    className="inline-flex items-center gap-1.5 text-xs bg-[#0B0D12] border border-amber-500/35 rounded-lg px-2.5 py-1.5 text-zinc-100"
                  >
                    {f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf') ? (
                      <FileText className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    ) : (
                      <ImageIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    )}
                    <span className="max-w-[170px] truncate">{f.name}</span>
                    <button
                      type="button"
                      onClick={() => setDraftFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-zinc-400 hover:text-rose-400 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <textarea
              ref={composerRef}
              rows={2}
              value={draftText}
              onChange={(e) => {
                setDraftText(e.target.value);
                e.currentTarget.style.height = 'auto';
                e.currentTarget.style.height = `${Math.min(180, Math.max(58, e.currentTarget.scrollHeight))}px`;
              }}
              onFocus={(e) => {
                if (asset.media_type === 'video' && videoRef.current && !videoRef.current.paused) {
                  videoRef.current.pause();
                }
                handleMobileFieldFocus(e.currentTarget);
              }}
              onBlur={restoreMobileScrollAfterKeyboard}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmitComment();
                }
              }}
              placeholder={
                asset.media_type === 'video' && !includeTimestamp
                  ? 'Escribe un comentario general (se fijará arriba)...'
                  : 'Escribe tu comentario... (Enter para enviar)'
              }
              className="w-full resize-none rounded-xl bg-[#0B0D12] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
            />

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => attachInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-zinc-200 transition cursor-pointer"
                  title="Adjuntar logos, fotos, PDFs o videos de referencia"
                >
                  <Paperclip className="w-4 h-4 text-amber-400" /> Adjuntar archivo
                </button>
                <input
                  ref={attachInputRef}
                  type="file"
                  multiple
                  accept="image/*,video/*,.pdf,.svg,.ai,.eps"
                  className="hidden"
                  onChange={(e) => {
                    // Capture files into a real array BEFORE clearing input value (avoids React 19 live FileList bug!)
                    const picked = e.target.files ? Array.from(e.target.files) : [];
                    e.target.value = '';
                    if (picked.length > 0) {
                      setDraftFiles((prev) => [...prev, ...picked]);
                    }
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={submitting || (!draftText.trim() && draftFiles.length === 0 && draftShapes.length === 0)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF6F57] hover:bg-[#ff826d] text-white font-semibold text-sm transition cursor-pointer disabled:opacity-40"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {submitting ? 'Enviando...' : 'Comentar'}
              </button>
            </div>

            {/* Subtle desktop-mode hint for mobile visitors */}
            <p className="lg:hidden pt-1 text-center text-[10.5px] text-zinc-500 leading-snug">
              Para herramientas avanzadas (cuadros exactos, formas y exportación), realiza la revisión en una pantalla más grande.
            </p>
          </form>
        </aside>
      </div>

      {/* MODAL: NO-ACCOUNT REVIEWER NAME */}
      {showNameModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveName}
            className="w-full max-w-sm rounded-2xl bg-[#151822] border border-white/15 p-6 space-y-4 shadow-2xl"
          >
            <div>
              <h2 className="text-lg font-bold text-white">¿Cómo te llamas?</h2>
              <p className="text-sm text-zinc-400 mt-1">
                No necesitas crear cuenta ni contraseña. Solo escribe tu nombre para identificar tus comentarios.
              </p>
            </div>
            <input
              required
              autoFocus
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Ej. Paola Vázquez"
              className="w-full rounded-xl bg-[#0B0D12] border border-white/15 px-4 py-3 text-base text-white focus:outline-none focus:border-amber-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowNameModal(false);
                  pendingActionRef.current = null;
                }}
                className="px-4 py-2.5 rounded-xl text-sm text-zinc-400 hover:text-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-semibold text-sm cursor-pointer"
              >
                Continuar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: LIGHTBOX FOR COMMENT ATTACHMENTS (IMAGES, VIDEOS & INLINE PDF PREVIEW) */}
      {lightboxAtt && (
        <div
          onClick={() => setLightboxAtt(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-5xl w-full max-h-[92vh] flex flex-col rounded-2xl bg-[#151822] border border-white/15 overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-base font-semibold text-white truncate">
                  {lightboxAtt.original_filename}
                </div>
                <div className="text-xs text-zinc-400">
                  {formatBytes(lightboxAtt.file_size)} ·{' '}
                  {lightboxAtt.storage_driver === 'gdrive' ? 'Guardado en Google Drive' : 'Archivo de referencia'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {lightboxAtt.storage_driver === 'gdrive' && lightboxAtt.external_url && (
                  <a
                    href={lightboxAtt.external_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/20 text-emerald-300 text-sm font-medium"
                  >
                    <Cloud className="w-4 h-4" /> Abrir en Drive
                  </a>
                )}
                <a
                  href={`${lightboxAtt.url}?download=1&name=${encodeURIComponent(lightboxAtt.original_filename)}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 text-black text-sm font-semibold"
                >
                  <Download className="w-4 h-4" /> Descargar
                </a>
                <button
                  onClick={() => setLightboxAtt(null)}
                  className="p-2 text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-4 bg-black flex items-center justify-center max-h-[78vh] overflow-auto">
              {lightboxAtt.mime_type.startsWith('image/') ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={lightboxAtt.url}
                  alt={lightboxAtt.original_filename}
                  className="max-h-[70vh] max-w-full object-contain rounded"
                />
              ) : lightboxAtt.mime_type.startsWith('video/') ? (
                <video
                  src={lightboxAtt.url}
                  controls
                  autoPlay
                  className="max-h-[70vh] max-w-full rounded"
                />
              ) : isPdfAttachment(lightboxAtt) ? (
                <iframe
                  src={lightboxAtt.url}
                  title={lightboxAtt.original_filename}
                  className="w-full h-[72vh] rounded bg-white"
                />
              ) : (
                <div className="py-12 text-center text-sm text-zinc-400">
                  Archivo adjunto listo para descargar con el botón de arriba.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: STUDIO QUICK UPLOAD NEW VERSION WITH PROGRESS */}
      {showUploadVersion && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleQuickUploadVersion}
            className="w-full max-w-md rounded-2xl bg-[#151822] border border-white/15 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                Subir versión V{versions.length + 1}
              </h2>
              <button
                type="button"
                disabled={uploadingVer}
                onClick={() => setShowUploadVersion(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="file"
              required
              disabled={uploadingVer}
              accept={
                asset.media_type === 'video' ? 'video/*' : asset.media_type === 'pdf' ? '.pdf' : 'image/*'
              }
              onChange={(e) => setNewVersionFile(e.target.files?.[0] || null)}
              className="w-full text-sm text-zinc-300 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:bg-amber-500 file:text-black file:font-semibold"
            />
            <textarea
              rows={2}
              disabled={uploadingVer}
              value={newVersionNotes}
              onChange={(e) => setNewVersionNotes(e.target.value)}
              placeholder="¿Qué cambios incluye esta versión?"
              className="w-full rounded-xl bg-[#0B0D12] border border-white/10 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
            />

            {uploadingVer && versionProgress && (
              <div className="rounded-xl bg-[#0B0D12] border border-amber-500/30 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300 flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin" />
                    {versionProgress.percent >= 99 ? 'Procesando versión...' : 'Subiendo archivo...'}
                  </span>
                  <span className="font-mono font-bold text-amber-400">{versionProgress.percent}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-orange-400 transition-all duration-200"
                    style={{ width: `${Math.max(4, versionProgress.percent)}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={uploadingVer}
                onClick={() => setShowUploadVersion(false)}
                className="px-4 py-2.5 rounded-xl text-sm text-zinc-400 hover:text-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={uploadingVer || !newVersionFile}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-semibold text-sm cursor-pointer disabled:opacity-50"
              >
                {uploadingVer ? `Subiendo ${versionProgress?.percent ?? 0}%...` : `Subir V${versions.length + 1}`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: MEDIA TECHNICAL INFO (RESOLUCIÓN, FPS, BITRATE, CÓDEC) */}
      {showInfoModal && currentVersion && (
        <div
          onClick={() => setShowInfoModal(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#1B1F3B] border border-white/15 p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#FFC557]">
                  <Info className="w-4 h-4 text-[#FF6F57]" /> Ficha Técnica · {currentVersion.label}
                </div>
                <h2 className="text-lg font-bold text-white mt-1 break-all">
                  {currentVersion.original_filename}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowInfoModal(false)}
                className="p-1.5 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const w = techInfo?.width || videoDimensions?.w || null;
              const h = techInfo?.height || videoDimensions?.h || null;
              const dur = techInfo?.durationSec || duration || null;
              const totalBps =
                techInfo?.totalBitrateBps ||
                (dur && dur > 0 ? Math.round((currentVersion.file_size * 8) / dur) : null);
              const totalFr =
                techInfo?.totalFrames || (dur && fps > 0 ? Math.round(dur * fps) : null);

              return (
                <div className="grid grid-cols-2 gap-3 text-sm">
                  {asset.media_type === 'video' && (
                    <>
                      <div className="rounded-xl bg-[#111428] border border-white/10 p-3.5">
                        <div className="text-xs text-zinc-400">Resolución exacta</div>
                        <div className="font-bold text-white mt-0.5">
                          {w && h ? `${w} × ${h} px` : '—'}
                        </div>
                        {(techInfo?.resolutionLabel || techInfo?.aspectRatio) && (
                          <div className="text-xs text-[#FFC557] mt-0.5">
                            {[techInfo?.resolutionLabel, techInfo?.aspectRatio].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl bg-[#111428] border border-white/10 p-3.5">
                        <div className="text-xs text-zinc-400">Cuadros por segundo</div>
                        <div className="font-bold font-mono text-[#FFC557] mt-0.5">
                          {displayFpsLabel}
                        </div>
                        {totalFr != null && (
                          <div className="text-xs text-zinc-400 mt-0.5">
                            {totalFr.toLocaleString('es-MX')} cuadros totales
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl bg-[#111428] border border-white/10 p-3.5">
                        <div className="text-xs text-zinc-400">Bitrate total</div>
                        <div className="font-bold font-mono text-white mt-0.5">
                          {formatBitrate(totalBps)}
                        </div>
                        {techInfo?.videoBitrateBps && (
                          <div className="text-xs text-zinc-400 mt-0.5">
                            Video: {formatBitrate(techInfo.videoBitrateBps)}
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl bg-[#111428] border border-white/10 p-3.5">
                        <div className="text-xs text-zinc-400">Duración</div>
                        <div className="font-bold font-mono text-white mt-0.5">
                          {dur ? formatTimecode(dur) : '—'}
                        </div>
                        <div className="text-xs text-zinc-400 mt-0.5">
                          {techInfo?.container || 'Video'}
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#111428] border border-white/10 p-3.5">
                        <div className="text-xs text-zinc-400">Códec de video</div>
                        <div className="font-semibold text-white mt-0.5">
                          {techInfo?.videoCodec || '—'}
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#111428] border border-white/10 p-3.5">
                        <div className="text-xs text-zinc-400">Audio</div>
                        <div className="font-semibold text-white mt-0.5">
                          {techInfo?.audioCodec || 'Sin pista / N/D'}
                        </div>
                        {(techInfo?.audioSampleRate || techInfo?.audioChannels || techInfo?.audioBitrateBps) && (
                          <div className="text-xs text-zinc-400 mt-0.5">
                            {[
                              techInfo?.audioSampleRate
                                ? `${(techInfo.audioSampleRate / 1000).toFixed(1)} kHz`
                                : null,
                              formatAudioChannels(techInfo?.audioChannels),
                              techInfo?.audioBitrateBps ? formatBitrate(techInfo.audioBitrateBps) : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {asset.media_type === 'image' && (
                    <>
                      <div className="rounded-xl bg-[#111428] border border-white/10 p-3.5">
                        <div className="text-xs text-zinc-400">Dimensiones exactas</div>
                        <div className="font-bold text-white mt-0.5">
                          {w && h ? `${w} × ${h} px` : '—'}
                        </div>
                        {techInfo?.resolutionLabel && (
                          <div className="text-xs text-[#FFC557] mt-0.5">{techInfo.resolutionLabel}</div>
                        )}
                      </div>
                      <div className="rounded-xl bg-[#111428] border border-white/10 p-3.5">
                        <div className="text-xs text-zinc-400">Proporción y formato</div>
                        <div className="font-bold text-white mt-0.5">
                          {techInfo?.aspectRatio || '—'}
                        </div>
                        <div className="text-xs text-zinc-400 mt-0.5">{techInfo?.container}</div>
                      </div>
                    </>
                  )}

                  {asset.media_type === 'pdf' && (
                    <>
                      <div className="rounded-xl bg-[#111428] border border-white/10 p-3.5">
                        <div className="text-xs text-zinc-400">Páginas</div>
                        <div className="font-bold text-white mt-0.5">
                          {pdfTotalPages || techInfo?.pdfPages || '—'}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#111428] border border-white/10 p-3.5">
                        <div className="text-xs text-zinc-400">Formato</div>
                        <div className="font-bold text-white mt-0.5">
                          PDF {techInfo?.pdfVersion ? `v${techInfo.pdfVersion}` : ''}
                        </div>
                      </div>
                    </>
                  )}

                  <div className="rounded-xl bg-[#111428] border border-white/10 p-3.5">
                    <div className="text-xs text-zinc-400">Peso del archivo</div>
                    <div className="font-bold text-white mt-0.5">
                      {formatBytes(currentVersion.file_size)}
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#111428] border border-white/10 p-3.5">
                    <div className="text-xs text-zinc-400">Subido el</div>
                    <div className="font-semibold text-white mt-0.5">
                      {new Date(currentVersion.created_at).toLocaleDateString('es-MX', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowInfoModal(false)}
                className="px-5 py-2.5 rounded-xl bg-[#FF6F57] hover:bg-[#ff826d] text-white font-semibold text-sm cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: MANGO AI & LEARNING CRITERIA MEMORY (STUDIO ONLY) */}
      {showAiModal && effectiveStudio && currentVersion && (
        <div
          onClick={() => !aiRunning && setShowAiModal(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden rounded-2xl bg-[#0F1222] border border-[#FFC557]/25 shadow-2xl"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 border-b border-white/10 bg-[#15192E] px-5 py-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FFC557]">
                  <Clapperboard className="w-4 h-4 text-[#FF6F57]" />
                  <span>Mango Intelligence · Dirección de Fotografía & Montaje</span>
                </div>
                <h2 className="text-lg font-bold text-white mt-0.5">
                  {asset.title} · {currentVersion.label}
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Notas directas y cortas sobre rostros, mejor momento del clip, ritmo y audio. Se guardan en <strong>borrador privado</strong>.
                </p>
              </div>
              <button
                type="button"
                disabled={aiRunning}
                onClick={() => setShowAiModal(false)}
                className="p-1.5 text-zinc-400 hover:text-white cursor-pointer disabled:opacity-40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 2 Clean Tabs: Mango Intelligence | Memoria de criterio */}
            <div className="grid grid-cols-2 gap-1.5 bg-[#0B0E1B] px-5 py-2.5 border-b border-white/10">
              <button
                type="button"
                onClick={() => setAiModalTab('analyze')}
                className={`inline-flex items-center justify-center gap-2 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  aiModalTab === 'analyze'
                    ? 'bg-[#1A203B] text-[#FFC557] border border-[#FFC557]/40 shadow-sm'
                    : 'text-zinc-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <Clapperboard className="w-4 h-4" />
                <span>Ejecutar Mango Intelligence</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAiModalTab('rules');
                  loadAiRules();
                }}
                className={`inline-flex items-center justify-center gap-2 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  aiModalTab === 'rules'
                    ? 'bg-[#FFC557] text-[#111428] shadow'
                    : 'text-zinc-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <Brain className="w-4 h-4" />
                <span>Memoria de criterio ({aiRules.length})</span>
              </button>
            </div>

            {/* Tab Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {!geminiConfigured && (
                <div className="rounded-xl border border-amber-400/40 bg-amber-500/12 p-3.5 text-xs text-amber-100 leading-relaxed">
                  <strong>Falta detectar GEMINI_API_KEY:</strong> verifica que la variable esté guardada en Vercel (Settings → Environments) y que se haya completado el Redeploy.
                </div>
              )}

              {aiModalTab === 'analyze' ? (
                <>
                  {/* Active calibration status + Collapsible Cinematographer Prompt Summary */}
                  <div className="rounded-xl border border-white/10 bg-[#15192E] px-3.5 py-2.5 space-y-2 text-xs text-zinc-200">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2">
                        <Brain className="w-4 h-4 text-[#FFC557] shrink-0" />
                        <span>
                          Motor DP activo + <strong>{aiRules.length} regla(s)</strong> (globales + {asset.client_name}).
                        </span>
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setShowDpGuide((v) => !v)}
                          className="text-zinc-300 hover:text-white underline-offset-2 hover:underline cursor-pointer"
                        >
                          {showDpGuide ? 'Ocultar criterio DP' : 'Ver criterio DP'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setAiModalTab('rules')}
                          className="text-[#FFC557] font-semibold hover:underline cursor-pointer"
                        >
                          Ver reglas →
                        </button>
                      </div>
                    </div>
                    {showDpGuide && (
                      <div className="pt-2 border-t border-white/10 text-[11.5px] text-zinc-300 space-y-1 leading-relaxed">
                        <p>• <strong className="text-white">Gente y rostros:</strong> prioriza personas claras, sonrisas, miradas y acción real; detecta tomas muertas o cortes antes del momento bueno.</p>
                        <p>• <strong className="text-white">Encuadre y cámara:</strong> señala cabezas cortadas, aire excesivo, movimientos bruscos de gimbal/paneo y desenfoque evidente.</p>
                        <p>• <strong className="text-white">Ritmo inteligente (~2 s / promedio):</strong> mide el ritmo promedio del video y detecta planos demasiado largos que frenan la energía o flash frames (&lt;0.4 s).</p>
                        <p>• <strong className="text-white">Audio parejo + ortografía real:</strong> vigila que todas las voces tengan volumen homogéneo sin perderse bajo la música y revisa ortografía/acentos sin ser quisquilloso con encimes breves (&lt;1.5 s) ni transiciones festivas.</p>
                      </div>
                    )}
                  </div>

                  {/* Focus areas */}
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
                      Qué revisar en esta pasada
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {AI_FOCUS_PRESETS.map((area) => {
                        const on = aiFocusAreas.includes(area);
                        return (
                          <button
                            key={area}
                            type="button"
                            disabled={aiRunning}
                            onClick={() =>
                              setAiFocusAreas((prev) =>
                                prev.includes(area)
                                  ? prev.filter((a) => a !== area)
                                  : [...prev, area]
                              )
                            }
                            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                              on
                                ? 'border-[#FFC557]/60 bg-[#FFC557]/14 text-[#FFE6A8]'
                                : 'border-white/12 bg-white/[0.03] text-zinc-400 hover:text-white'
                            }`}
                          >
                            {on ? '✓ ' : '+ '}
                            {area}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Optional Script / Brief */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Guion o brief de referencia (opcional)
                    </label>
                    <textarea
                      rows={3}
                      disabled={aiRunning}
                      value={aiScriptText}
                      onChange={(e) => setAiScriptText(e.target.value)}
                      placeholder="Pega aquí el guion aprobado si quieres que Mango Intelligence verifique que las tomas acompañen el mensaje..."
                      className="w-full rounded-xl bg-[#090B14] border border-white/12 px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#FFC557]"
                    />
                  </div>

                  {/* Optional custom note */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Nota puntual para esta revisión (opcional)
                    </label>
                    <input
                      type="text"
                      disabled={aiRunning}
                      value={aiCustomInstruction}
                      onChange={(e) => setAiCustomInstruction(e.target.value)}
                      placeholder="Ej. Es un recap de aniversario festivo; enfócate en que se vean rostros felices y buenos cortes..."
                      className="w-full rounded-xl bg-[#090B14] border border-white/12 px-3.5 py-2 text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#FFC557]"
                    />
                  </div>

                  {aiError && (
                    <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200">
                      {aiError}
                    </div>
                  )}

                  {aiSummary && (
                    <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/12 p-3.5 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                        <CheckCircle2 className="w-4 h-4" /> Análisis listo · Resumen de Dirección
                      </div>
                      <p className="text-xs sm:text-sm text-emerald-50 leading-relaxed">{aiSummary}</p>
                      <button
                        type="button"
                        onClick={() => setShowAiModal(false)}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black px-3 py-1.5 text-xs font-bold cursor-pointer"
                      >
                        Revisar notas en el timeline →
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      disabled={aiRunning}
                      onClick={() => setShowAiModal(false)}
                      className="px-4 py-2.5 rounded-xl border border-white/12 text-xs sm:text-sm text-zinc-300 hover:text-white cursor-pointer disabled:opacity-40"
                    >
                      Cerrar
                    </button>
                    <button
                      type="button"
                      disabled={aiRunning}
                      onClick={handleRunAiReview}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#FF6F57] to-[#FFC557] text-[#111428] font-bold text-xs sm:text-sm shadow-lg transition hover:brightness-105 disabled:opacity-60 cursor-pointer"
                    >
                      <Clapperboard className="w-4 h-4" />
                      <span>Ejecutar Mango Intelligence</span>
                    </button>
                  </div>
                </>
              ) : (
                /* TAB 2: MEMORIA DE CRITERIO (GLOBAL + CLIENTE) */
                <div className="space-y-4">
                  <form onSubmit={handleAddAiRule} className="rounded-xl border border-white/12 bg-[#090B14] p-4 space-y-3">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#FFC557]">
                      Enseñar nueva regla a Mango Intelligence
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        value={newRuleScope}
                        onChange={(e) => setNewRuleScope(e.target.value as 'global' | 'client')}
                        className="rounded-xl bg-[#151829] border border-white/12 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#FFC557]"
                      >
                        {asset.client_id && (
                          <option value="client">Solo para {asset.client_name}</option>
                        )}
                        <option value="global">Global (toda la agencia MANGOAMARGO)</option>
                      </select>
                      <select
                        value={newRuleCategory}
                        onChange={(e) => setNewRuleCategory(e.target.value)}
                        className="rounded-xl bg-[#151829] border border-white/12 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#FFC557]"
                      >
                        {AI_RULE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            Categoría: {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newRuleText}
                        onChange={(e) => setNewRuleText(e.target.value)}
                        placeholder="Ej. Verificar que ningún casco ni camisola muestre el logotipo antiguo..."
                        className="flex-1 rounded-xl bg-[#151829] border border-white/12 px-3.5 py-2 text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#FFC557]"
                      />
                      <button
                        type="submit"
                        disabled={!newRuleText.trim() || savingRule}
                        className="px-4 py-2 rounded-xl bg-[#FFC557] hover:brightness-105 text-[#111428] text-xs font-bold disabled:opacity-40 cursor-pointer"
                      >
                        Guardar
                      </button>
                    </div>
                  </form>

                  <div className="space-y-2">
                    {loadingAiRules ? (
                      <div className="text-center text-xs text-zinc-400 py-6">Cargando memoria…</div>
                    ) : aiRules.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-white/12 p-6 text-center text-xs text-zinc-400">
                        Todavía no has guardado reglas personalizadas. Agrega una arriba o haz clic en{' '}
                        <strong className="text-[#FFC557]">Añadir a Mango Intelligence</strong> en cualquiera de tus comentarios manuales.
                      </div>
                    ) : (
                      aiRules.map((rule) => (
                        <div
                          key={rule.id}
                          className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  rule.client_id
                                    ? 'bg-[#FF6F57]/20 text-[#FFB4A6] border border-[#FF6F57]/40'
                                    : 'bg-sky-500/20 text-sky-200 border border-sky-400/35'
                                }`}
                              >
                                {rule.client_id ? rule.client_name || 'Cliente' : 'Global MANGO'}
                              </span>
                              <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-zinc-300">
                                {rule.category}
                              </span>
                            </div>
                            <p className="text-xs sm:text-sm text-zinc-100 leading-relaxed">
                              {rule.rule_text}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteAiRule(rule.id)}
                            title="Eliminar regla"
                            className="p-1.5 text-zinc-500 hover:text-rose-400 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FULL-SCREEN LOCKED OVERLAY WHILE MANGO AI IS RUNNING */}
      {aiRunning && currentVersion && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mango Intelligence analizando entrega"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#060812]/92 backdrop-blur-xl p-4 select-none"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#FFC557]/30 bg-[#0F1326]/95 p-6 sm:p-7 shadow-[0_30px_90px_rgba(0,0,0,0.85)] space-y-6">
            {/* Top Status & Elapsed Clock */}
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFC557]/30 bg-[#FFC557]/10 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-[#FFC557]">
                <Lock className="w-3 h-3" />
                <span>Sesión protegida</span>
              </span>
              <span className="font-mono text-xs font-semibold text-zinc-300 bg-white/5 border border-white/10 rounded-full px-2.5 py-1">
                {String(Math.floor(aiElapsedSec / 60)).padStart(2, '0')}:
                {String(aiElapsedSec % 60).padStart(2, '0')}
              </span>
            </div>

            {/* Reassuring Cinema Aperture Emblem Animation */}
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="relative flex items-center justify-center w-24 h-24">
                <div className="absolute inset-0 rounded-full bg-[#FFC557]/12 blur-xl animate-pulse" />
                <div
                  className="absolute inset-1 rounded-full border border-[#FFC557]/35 border-t-[#FF6F57] animate-spin"
                  style={{ animationDuration: '4.5s' }}
                />
                <div
                  className="absolute inset-3 rounded-full border border-dashed border-[#FFC557]/30 animate-spin"
                  style={{ animationDuration: '9s', animationDirection: 'reverse' }}
                />
                <div className="relative flex items-center justify-center w-14 h-14 rounded-2xl bg-[#151A33] border border-white/15 shadow-inner">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/emblem-7.svg"
                    alt="MANGOAMARGO"
                    className="w-8 h-8 object-contain animate-pulse"
                  />
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#FFC557]">
                  Mango Intelligence
                </div>
                <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">
                  {aiProgress?.label || 'Analizando entrega…'}
                </h3>
                <p className="text-xs text-zinc-400 mt-1 min-h-[1rem]">
                  {aiProgress?.detail || `${asset.title} · ${currentVersion.label}`}
                </p>
              </div>
            </div>

            {/* Smooth Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-zinc-400">
                  Paso {aiProgress?.step ?? 1} de {aiProgress?.totalSteps ?? 5}
                </span>
                <span className="font-bold text-[#FFC557]">
                  {Math.min(99, Math.max(4, aiProgress?.percent ?? 8))}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FF6F57] via-[#FFC557] to-[#FFE29A] transition-all duration-700 ease-out"
                  style={{ width: `${Math.min(99, Math.max(6, aiProgress?.percent ?? 8))}%` }}
                />
              </div>
            </div>

            {/* Live 5-Step Checklist */}
            <div className="rounded-2xl border border-white/10 bg-[#0A0D1A]/80 p-3.5 space-y-2.5">
              {[
                { n: 1, title: 'Obteniendo archivo maestro' },
                { n: 2, title: 'Transfiriendo a motor Gemini' },
                { n: 3, title: 'Decodificando fotogramas y audio' },
                { n: 4, title: 'Evaluando encuadre, audio y criterio MANGO' },
                { n: 5, title: 'Guardando borradores privados' },
              ].map((st) => {
                const currentStep = aiProgress?.step ?? 1;
                const done = currentStep > st.n;
                const active = currentStep === st.n;
                return (
                  <div
                    key={st.n}
                    className={`flex items-center gap-2.5 text-xs transition ${
                      done
                        ? 'text-emerald-300'
                        : active
                          ? 'text-white font-semibold'
                          : 'text-zinc-500'
                    }`}
                  >
                    <span className="w-4 h-4 flex items-center justify-center shrink-0">
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : active ? (
                        <span className="relative flex h-2.5 w-2.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FFC557] opacity-75" />
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#FFC557]" />
                        </span>
                      ) : (
                        <span className="h-1.5 w-1.5 rounded-full bg-zinc-600" />
                      )}
                    </span>
                    <span className="truncate">{st.title}</span>
                  </div>
                );
              })}
            </div>

            {/* Calm Reassurance Notice */}
            <p className="text-[11px] text-center text-zinc-400 leading-relaxed">
              No cierres ni recargues esta pestaña mientras termina el análisis. Si intentas salir, el navegador te pedirá confirmación para no interrumpir la sesión.
            </p>
          </div>
        </div>
      )}

      {/* MODAL: 1-CLICK LEARN CRITERION FROM MANUAL COMMENT */}
      {learnModalComment && effectiveStudio && (
        <div
          onClick={() => setLearnModalComment(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveLearnFromComment}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#101426] border border-[#FFC557]/30 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FFC557]">
                  <Brain className="w-4 h-4 text-[#FF6F57]" /> Enseñar criterio a Mango Intelligence
                </div>
                <p className="text-xs text-zinc-400 mt-1">
                  Mango Intelligence aplicará este criterio automáticamente en futuros videos.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLearnModalComment(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={learnRuleScope}
                onChange={(e) => setLearnRuleScope(e.target.value as 'global' | 'client')}
                className="rounded-xl bg-[#0B0D18] border border-white/12 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#FFC557]"
              >
                {asset.client_id && (
                  <option value="client">Solo {asset.client_name}</option>
                )}
                <option value="global">Global MANGOAMARGO</option>
              </select>
              <select
                value={learnRuleCategory}
                onChange={(e) => setLearnRuleCategory(e.target.value)}
                className="rounded-xl bg-[#0B0D18] border border-white/12 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#FFC557]"
              >
                {AI_RULE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                Regla a recordar (puedes ajustarla para hacerla más general)
              </label>
              <textarea
                rows={3}
                required
                value={learnRuleText}
                onChange={(e) => setLearnRuleText(e.target.value)}
                className="w-full rounded-xl bg-[#0B0D18] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FFC557]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLearnModalComment(null)}
                className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!learnRuleText.trim() || savingRule}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF6F57] to-[#FFC557] text-[#111428] text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                <Brain className="w-3.5 h-3.5" /> Guardar criterio
              </button>
            </div>
          </form>
        </div>
      )}

      {/* VERSION COMPARE A/B MODAL */}
      {showCompareModal && asset.media_type === 'video' && versions.length >= 2 && (
        <VersionCompareModal
          versions={versions}
          initialRightVersionId={currentVersion?.id}
          fps={fps}
          reviewerName={reviewerName}
          isVerticalVideo={Boolean(videoDimensions && videoDimensions.h > videoDimensions.w)}
          onEnsureAuthor={(cb) => ensureReviewerName(cb)}
          onCommentCreated={(vid) => {
            if (currentVersion?.id === vid) {
              void loadComments(vid);
            }
            showToast('Comentario guardado desde comparativa ✓');
          }}
          onClose={() => setShowCompareModal(false)}
        />
      )}

      {/* TOAST */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl bg-zinc-900 border border-amber-500/40 px-4 py-3 text-sm font-medium text-white shadow-2xl">
          <Check className="w-4 h-4 text-amber-400" />
          {toast}
        </div>
      )}
    </div>
  );
}
