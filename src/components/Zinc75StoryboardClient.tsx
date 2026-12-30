'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Ban,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Film,
  Flag,
  FolderOpen,
  GalleryHorizontalEnd,
  GripVertical,
  History,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Link2,
  Lock,
  MapPin,
  Maximize2,
  MessageSquare,
  Mic,
  Monitor,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Table2,
  Tag,
  Trash2,
  Undo2,
  User,
  Wand2,
  X,
} from 'lucide-react';
import {
  shotHasPeople,
  type PeopleFilterType,
} from '@/lib/catalogs/types';
import { triggerGlobalFullscreen } from './GlobalFullscreenControl';
import {
  ENVIRONMENT_TYPES,
  LIGHTING_TYPES,
  PRODUCTION_TAGS,
  SHOT_TYPES,
  ZINC_CATALOG_LOCATIONS,
  ZINC_CATALOG_TIERS,
  type EnvironmentType,
  type LightingType,
  type OrientationType,
  type ShotType,
  type TierId,
} from '@/lib/catalogs/zinc-nacional-data';
import MangoSplash from './MangoSplash';
import {
  MESSAGE_PILLARS,
  PREP_GUIDE_SECTIONS,
  SHOOT_DAYS,
  STORYBOARD_META,
  STORYBOARD_SCENES,
  STORYBOARD_SHOTS,
  type MessagePillar,
  type SceneThemeId,
  type ShotVisualOption,
  type StoryboardShot,
  type VisualRole,
} from '@/lib/storyboards/zinc-nacional-75-data';
import { exportStyledEscaletaXlsx } from '@/lib/storyboards/export-escaleta-xlsx';

type ViewMode = 'guion' | 'storyboard' | 'escaleta' | 'rodaje';
type PrintTarget = 'storyboard' | 'escaleta' | 'rodaje' | 'guia';
type ApprovalStatus = 'pending' | 'approved' | 'changes';

const PRIVACY_ACCEPTED_KEY = `mango_privacy_accepted_${STORYBOARD_META.slug}_v1`;

function renderRichText(text: string, strongClass = 'font-semibold text-white') {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <React.Fragment>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={i} className={strongClass}>
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </React.Fragment>
  );
}

type CameraMovementKind = 'push-in' | 'pull-out' | 'track-right' | 'tilt-up' | 'orbit' | 'static';

interface CinematographySpec {
  shotScale: string;
  movementKind: CameraMovementKind;
  movementLabel: string;
}

/**
 * Derives authentic cinematographic framing & camera-movement notation directly from each shot's
 * real visualAction and visualRole (never random or decorative).
 */
function getCinematographySpec(shot: StoryboardShot): CinematographySpec {
  const txt = `${shot.title} ${shot.visualAction}`.toLowerCase();

  let shotScale = 'PM';
  if (shot.visualRole === 'Aérea / Dron' || /aéreo|aérea|dron|panorámic/.test(txt)) {
    shotScale = 'PGA';
  } else if (/sobre el hombro/.test(txt)) {
    shotScale = 'OTS';
  } else if (/detalle|macro|frasco|microscopio|muestra|pipeta|manos|textura|sello/.test(txt)) {
    shotScale = 'PD';
  } else if (
    shot.visualRole === 'Entrevista' ||
    /rostro|sonrisa|mirando directo a cámara|primer plano|entrevista/.test(txt)
  ) {
    shotScale = 'PM / PP';
  } else if (/amplio|explanada|exterior|nave|patio|campos|general|escala/.test(txt)) {
    shotScale = 'PG';
  }

  let movementKind: CameraMovementKind = 'static';
  let movementLabel = 'Estático · Trípode';

  if (/acercamiento|push|avanza|acerca|profundidad/.test(txt)) {
    movementKind = 'push-in';
    movementLabel = 'Dolly In';
  } else if (/alejamiento|retroceso|pull|abre/.test(txt)) {
    movementKind = 'pull-out';
    movementLabel = 'Dolly Out';
  } else if (
    /caminata|recorrido|paneo|desplaza|avanzando|lateral|seguimiento|locomotora|tren|corredor|pasillo|grúa|montaje/.test(
      txt
    )
  ) {
    movementKind = 'track-right';
    movementLabel = 'Tracking';
  } else if (/vaciado|horno|sube|vertical|altura|silos/.test(txt)) {
    movementKind = 'tilt-up';
    movementLabel = 'Tilt Up';
  } else if (shot.visualRole === 'Aérea / Dron' || /aéreo|aérea|dron|panorámic/.test(txt)) {
    movementKind = 'orbit';
    movementLabel = 'Dron Orbital';
  }

  return { shotScale, movementKind, movementLabel };
}

/**
 * Cleans individual Toma scriptLine strings so consecutive shots in a scene flow naturally
 * as one seamless prose paragraph while preserving each Toma as an interactive inline span.
 */
function formatInlineScriptPhrase(
  rawText: string,
  isFirstInScene: boolean,
  isLastInScene: boolean,
  sceneStartsWithEllipsis: boolean,
  sceneEndsWithEllipsis: boolean
): string {
  const trimmed = rawText.trim();
  if (trimmed.startsWith('[')) return trimmed;
  let core = trimmed.replace(/^«\s*/, '').replace(/\s*»$/, '');
  if (!isFirstInScene) {
    core = core.replace(/^\.\.\.\s*/, '');
  } else if (!sceneStartsWithEllipsis) {
    core = core.replace(/^\.\.\.\s*/, '');
  }
  if (!isLastInScene) {
    core = core.replace(/\s*\.\.\.$/, '');
  } else if (!sceneEndsWithEllipsis) {
    core = core.replace(/\s*\.\.\.$/, '');
  }
  const openQ = isFirstInScene ? '«' : '';
  const closeQ = isLastInScene ? '»' : '';
  return `${openQ}${core}${closeQ}`;
}

interface ShotState {
  selectedOptionIdx: number;
  approvalStatus: ApprovalStatus;
  updatedBy: string | null;
  updatedAt: string;
}

interface ShotComment {
  id: string;
  shotId: string;
  authorName: string;
  body: string;
  createdAt: string;
}

interface EditorNote {
  note: string;
  updatedBy: string | null;
  updatedAt: string;
}

interface ActivityEntry {
  id: string;
  shotId: string;
  actorName: string;
  actionType: string;
  summary: string;
  createdAt: string;
}

interface ShotExtrasState {
  addedCatalogIds: number[];
  excludedOptionIds: string[];
  sequenceOptionIds?: string[] | null;
  updatedBy: string | null;
  updatedAt: string;
}

interface ShotTextOverrideState {
  title?: string;
  scriptLine?: string;
  visualAction?: string;
  locationName?: string;
  catalogSectionId?: string;
  updatedBy?: string | null;
  updatedAt?: string;
}

// Runs the subtle mobile horizontal swipe-peek hint once AFTER MangoSplash finishes (never on desktop!)
let mobileCarouselHintPlayed = false;
const mobileMountTs = Date.now();

/** Smooth Drag-to-Scroll Carousel (hand cursor on background/photos, never hijacks buttons!) + left/right arrows + mobile swipe peek */
function DragCarousel({ children }: { children: React.ReactNode }) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const startXRef = useRef(0);
  const startScrollLeftRef = useRef(0);
  const movedPxRef = useRef(0);
  const suppressClickRef = useRef(false);

  const [isDragging, setIsDragging] = useState(false);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const updateEdges = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 8);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    updateEdges();
    const el = scrollerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(updateEdges);
    ro.observe(el);
    window.addEventListener('resize', updateEdges);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateEdges);
    };
  }, [updateEdges, children]);

  // Mobile-only gentle horizontal swipe-peek nudge (0 → 96px → 0) strictly AFTER MangoSplash clears
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || typeof window === 'undefined') return;
    if (window.innerWidth >= 768) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (mobileCarouselHintPlayed) return;

    let rafId: number | null = null;
    let delayTimer: number | null = null;
    let cancelled = false;

    const cancelHint = () => {
      cancelled = true;
      if (delayTimer !== null) window.clearTimeout(delayTimer);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };

    const runPeek = () => {
      if (cancelled || mobileCarouselHintPlayed) return;
      if (el.scrollWidth <= el.clientWidth + 24 || el.scrollLeft > 4) return;
      mobileCarouselHintPlayed = true;

      const peekPx = 96;
      const outMs = 440;
      const pauseMs = 190;
      const backMs = 520;
      const startTs = performance.now();

      const easeInOut = (t: number) =>
        t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

      const step = (now: number) => {
        if (cancelled) return;
        const elapsed = now - startTs;
        if (elapsed <= outMs) {
          el.scrollLeft = peekPx * easeInOut(elapsed / outMs);
          rafId = window.requestAnimationFrame(step);
        } else if (elapsed <= outMs + pauseMs) {
          el.scrollLeft = peekPx;
          rafId = window.requestAnimationFrame(step);
        } else if (elapsed <= outMs + pauseMs + backMs) {
          const backT = (elapsed - outMs - pauseMs) / backMs;
          el.scrollLeft = peekPx * (1 - easeInOut(backT));
          rafId = window.requestAnimationFrame(step);
        } else {
          el.scrollLeft = 0;
        }
      };
      rafId = window.requestAnimationFrame(step);
    };

    el.addEventListener('touchstart', cancelHint, { passive: true });
    el.addEventListener('pointerdown', cancelHint, { passive: true });

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !mobileCarouselHintPlayed) {
          // Wait until MangoSplash (~1820ms) has completely exited before nudging!
          const sinceMount = Date.now() - mobileMountTs;
          const waitMs = Math.max(320, 2150 - sinceMount);
          delayTimer = window.setTimeout(runPeek, waitMs);
          observer.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    observer.observe(el);

    return () => {
      cancelHint();
      observer.disconnect();
      el.removeEventListener('touchstart', cancelHint);
      el.removeEventListener('pointerdown', cancelHint);
    };
  }, []);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target) {
      if (target.closest('[data-no-drag="true"]')) {
        return;
      }
      // Let interactive buttons/links/inputs work 100% natively (only allow dragging over photo stage)
      const interactive = target.closest('button, a, input, select, textarea');
      if (interactive && !interactive.hasAttribute('data-allow-drag')) {
        return;
      }
    }
    const el = scrollerRef.current;
    if (!el) return;
    draggingRef.current = true;
    startXRef.current = e.clientX;
    startScrollLeftRef.current = el.scrollLeft;
    movedPxRef.current = 0;
    suppressClickRef.current = false;
    setIsDragging(true);
  };

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!draggingRef.current || !scrollerRef.current) return;
      const dx = e.clientX - startXRef.current;
      movedPxRef.current = Math.max(movedPxRef.current, Math.abs(dx));
      if (movedPxRef.current > 6) {
        suppressClickRef.current = true;
      }
      scrollerRef.current.scrollLeft = startScrollLeftRef.current - dx;
    };
    const onUp = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      setIsDragging(false);
      if (suppressClickRef.current) {
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 60);
      }
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  const scrollByCards = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 510, behavior: 'smooth' });
  };

  return (
    <div className="relative">
      {canLeft && (
        <button
          type="button"
          onClick={() => scrollByCards(-1)}
          aria-label="Desplazar a la izquierda"
          className="absolute top-[42%] -left-2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-[#0B0D14]/92 text-white shadow-xl backdrop-blur transition hover:scale-105 hover:border-[#FFC557] hover:bg-[#FFC557] hover:text-[#111428] sm:flex cursor-pointer"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}
      {canRight && (
        <>
          <button
            type="button"
            onClick={() => scrollByCards(1)}
            aria-label="Desplazar a la derecha"
            className="absolute top-[42%] -right-2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-[#0B0D14]/92 text-white shadow-xl backdrop-blur transition hover:scale-105 hover:border-[#FFC557] hover:bg-[#FFC557] hover:text-[#111428] sm:flex cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          {/* Subtle mobile-only right-edge swipe indicator so users immediately spot extra tomas */}
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 flex w-10 items-center justify-end bg-gradient-to-l from-[#08090E]/85 to-transparent pr-1 sm:hidden">
            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#FFC557]/45 bg-[#101426]/90 text-[#FFC557] shadow-lg">
              <ChevronRight className="h-4 w-4" />
            </span>
          </div>
        </>
      )}
      <div
        ref={scrollerRef}
        onScroll={updateEdges}
        onMouseDown={handleMouseDown}
        onClickCapture={(e) => {
          if (suppressClickRef.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        className={`flex items-stretch gap-5 overflow-x-auto pb-3 pt-1 ${
          isDragging ? 'cursor-grabbing select-none' : 'cursor-grab'
        }`}
      >
        {children}
      </div>
    </div>
  );
}

interface EffectiveShotOption extends ShotVisualOption {
  isCustomAdded?: boolean;
}

const CATALOG_SHOT_INDEX = new Map<
  number,
  {
    id: number;
    locId: string;
    locIndex: number;
    locTitle: string;
    src: string;
    clipName: string;
    shotKey: string;
    environment: string;
    defaultShotType: string;
  }
>();

for (const loc of ZINC_CATALOG_LOCATIONS) {
  for (const s of loc.shots) {
    CATALOG_SHOT_INDEX.set(s.id, {
      id: s.id,
      locId: loc.id,
      locIndex: loc.index,
      locTitle: loc.defaultTitle,
      src: s.src,
      clipName: s.clipName,
      shotKey: `${loc.id}:${s.id}`,
      environment: s.environment,
      defaultShotType: s.defaultShotType,
    });
  }
}

const EDITOR_QUICK_CHIPS = [
  'Shape gráfico de Zinc Nacional en pantalla',
  'Shape pasando por detrás del sujeto (profundidad / máscara)',
  'Palabras clave / texto en pantalla',
  'Pleca / Lower third (Nombre y puesto)',
  'Sellos de certificaciones (ISO / Normativa)',
  'Logo / Sello conmemorativo 75 Años',
];

const ROLE_BADGE_STYLES: Record<VisualRole, string> = {
  Entrevista: 'border-[#FF6F57]/40 bg-[#FF6F57]/15 text-[#FFB4A6]',
  'Aérea / Dron': 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  'Operación / Planta': 'border-sky-400/35 bg-sky-500/15 text-sky-200',
  'Comunidad / Entorno': 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200',
  'Recurso / Stock': 'border-violet-400/35 bg-violet-500/15 text-violet-200',
};

const SCENE_THEMES: Record<
  SceneThemeId,
  {
    wrapperBorder: string;
    headerBg: string;
    badgeBg: string;
    quoteBorder: string;
    accentText: string;
    chipActive: string;
    cardHover: string;
    stickyBg: string;
    stickyBorder: string;
    scriptPhraseActive: string;
    scriptSceneTint: string;
  }
> = {
  amber: {
    wrapperBorder: 'border-amber-400/25',
    headerBg: 'from-amber-500/[0.09] via-white/[0.03] to-transparent',
    badgeBg: 'bg-amber-400 text-[#111428]',
    quoteBorder: 'border-amber-400',
    accentText: 'text-amber-300',
    chipActive: 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/50',
    cardHover: 'hover:border-amber-400/40',
    stickyBg: 'from-amber-950/92 via-[#17120A]/92 to-[#0A0B10]/94',
    stickyBorder: 'border-amber-400/40',
    scriptPhraseActive:
      'bg-amber-400/22 text-white underline decoration-amber-400 decoration-2 underline-offset-[5px] ring-1 ring-amber-400/45',
    scriptSceneTint: 'bg-amber-400/[0.06] ring-1 ring-amber-400/22',
  },
  coral: {
    wrapperBorder: 'border-[#FF6F57]/28',
    headerBg: 'from-[#FF6F57]/[0.1] via-white/[0.03] to-transparent',
    badgeBg: 'bg-[#FF6F57] text-white',
    quoteBorder: 'border-[#FF6F57]',
    accentText: 'text-[#FFB4A6]',
    chipActive: 'bg-[#FF6F57]/20 text-[#FFB4A6] ring-1 ring-[#FF6F57]/50',
    cardHover: 'hover:border-[#FF6F57]/45',
    stickyBg: 'from-[#2E1210]/94 via-[#1C0E10]/92 to-[#0A0B10]/94',
    stickyBorder: 'border-[#FF6F57]/45',
    scriptPhraseActive:
      'bg-[#FF6F57]/22 text-white underline decoration-[#FF6F57] decoration-2 underline-offset-[5px] ring-1 ring-[#FF6F57]/45',
    scriptSceneTint: 'bg-[#FF6F57]/[0.07] ring-1 ring-[#FF6F57]/24',
  },
  sky: {
    wrapperBorder: 'border-sky-400/25',
    headerBg: 'from-sky-500/[0.09] via-white/[0.03] to-transparent',
    badgeBg: 'bg-sky-400 text-[#0B1220]',
    quoteBorder: 'border-sky-400',
    accentText: 'text-sky-300',
    chipActive: 'bg-sky-400/20 text-sky-200 ring-1 ring-sky-400/50',
    cardHover: 'hover:border-sky-400/40',
    stickyBg: 'from-sky-950/92 via-[#0B1522]/92 to-[#0A0B10]/94',
    stickyBorder: 'border-sky-400/40',
    scriptPhraseActive:
      'bg-sky-400/22 text-white underline decoration-sky-400 decoration-2 underline-offset-[5px] ring-1 ring-sky-400/45',
    scriptSceneTint: 'bg-sky-400/[0.06] ring-1 ring-sky-400/22',
  },
  emerald: {
    wrapperBorder: 'border-emerald-400/25',
    headerBg: 'from-emerald-500/[0.09] via-white/[0.03] to-transparent',
    badgeBg: 'bg-emerald-400 text-[#071912]',
    quoteBorder: 'border-emerald-400',
    accentText: 'text-emerald-300',
    chipActive: 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-400/50',
    cardHover: 'hover:border-emerald-400/40',
    stickyBg: 'from-emerald-950/92 via-[#0A1914]/92 to-[#0A0B10]/94',
    stickyBorder: 'border-emerald-400/40',
    scriptPhraseActive:
      'bg-emerald-400/22 text-white underline decoration-emerald-400 decoration-2 underline-offset-[5px] ring-1 ring-emerald-400/45',
    scriptSceneTint: 'bg-emerald-400/[0.06] ring-1 ring-emerald-400/22',
  },
  violet: {
    wrapperBorder: 'border-violet-400/25',
    headerBg: 'from-violet-500/[0.1] via-white/[0.03] to-transparent',
    badgeBg: 'bg-violet-400 text-[#120B24]',
    quoteBorder: 'border-violet-400',
    accentText: 'text-violet-300',
    chipActive: 'bg-violet-400/20 text-violet-200 ring-1 ring-violet-400/50',
    cardHover: 'hover:border-violet-400/40',
    stickyBg: 'from-violet-950/92 via-[#150E24]/92 to-[#0A0B10]/94',
    stickyBorder: 'border-violet-400/40',
    scriptPhraseActive:
      'bg-violet-400/22 text-white underline decoration-violet-400 decoration-2 underline-offset-[5px] ring-1 ring-violet-400/45',
    scriptSceneTint: 'bg-violet-400/[0.07] ring-1 ring-violet-400/24',
  },
  gold: {
    wrapperBorder: 'border-[#FFC557]/30',
    headerBg: 'from-[#FFC557]/[0.1] via-white/[0.03] to-transparent',
    badgeBg: 'bg-gradient-to-r from-[#FF6F57] to-[#FFC557] text-[#111428]',
    quoteBorder: 'border-[#FFC557]',
    accentText: 'text-[#FFE09A]',
    chipActive: 'bg-[#FFC557]/20 text-[#FFE09A] ring-1 ring-[#FFC557]/50',
    cardHover: 'hover:border-[#FFC557]/45',
    stickyBg: 'from-[#2A1D0A]/94 via-[#1C140A]/92 to-[#0A0B10]/94',
    stickyBorder: 'border-[#FFC557]/45',
    scriptPhraseActive:
      'bg-[#FFC557]/22 text-white underline decoration-[#FFC557] decoration-2 underline-offset-[5px] ring-1 ring-[#FFC557]/45',
    scriptSceneTint: 'bg-[#FFC557]/[0.07] ring-1 ring-[#FFC557]/24',
  },
};

const SPEAKER_ACCENT: Record<string, string> = {
  'Voz en Off': 'border-white/15 bg-white/[0.06] text-zinc-200',
  'Entrevista 1': 'border-[#FF6F57]/40 bg-[#FF6F57]/15 text-[#FFB4A6]',
  'Entrevista 2': 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
  'Cierre · 3 Colaboradores': 'border-[#FFC557]/45 bg-[#FFC557]/15 text-[#FFE09A]',
};

const REVIEWER_NAME_KEY = 'mango_storyboard_reviewer_name';
const LOCAL_STATE_KEY = `mango_storyboard_state_${STORYBOARD_META.slug}`;
const EMPTY_PLANO_ID = '__EMPTY__';

function formatShortDate(iso: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleString('es-MX', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function Zinc75StoryboardClient({
  initialIsStudioAdmin = false,
}: {
  initialIsStudioAdmin?: boolean;
}) {
  const [isVerifiedAdmin, setIsVerifiedAdmin] = useState<boolean>(initialIsStudioAdmin);
  const [adminLoginMode, setAdminLoginMode] = useState<boolean>(false);
  const [adminPasswordDraft, setAdminPasswordDraft] = useState<string>('');
  const [adminLoginError, setAdminLoginError] = useState<string>('');
  const [verifyingAdmin, setVerifyingAdmin] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<ViewMode>('storyboard');
  const [activeSource, setActiveSource] = useState<string>('ALL');
  const [activeScene, setActiveScene] = useState<string>('ALL');
  const [activePillar, setActivePillar] = useState<MessagePillar | 'ALL'>('ALL');
  const [pillarsOpen, setPillarsOpen] = useState<boolean>(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState<boolean>(false);
  const [sceneMenuOpen, setSceneMenuOpen] = useState<boolean>(false);
  const [onlyFeedbackShots, setOnlyFeedbackShots] = useState<boolean>(false);
  const [showPillarsOnCards, setShowPillarsOnCards] = useState<boolean>(true);
  const [prepGuideOpen, setPrepGuideOpen] = useState<boolean>(false);
  const [pdfMenuOpen, setPdfMenuOpen] = useState<boolean>(false);
  const [printTarget, setPrintTarget] = useState<PrintTarget | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  // One-time Privacy Acceptance Gate (shown once per browser/person, right after splash)
  const [privacyModalOpen, setPrivacyModalOpen] = useState<boolean>(false);
  // Interactive Script ("Guion") clean sheet toggles + hover preparation bar + quick Toma pop-up
  const [showScriptSpeakers, setShowScriptSpeakers] = useState<boolean>(true);
  const [showScriptCodes, setShowScriptCodes] = useState<boolean>(false);
  const [hoveredScriptShotId, setHoveredScriptShotId] = useState<string | null>(null);
  const hoverClearTimerRef = useRef<number | null>(null);
  const [scriptPreviewShotId, setScriptPreviewShotId] = useState<string | null>(null);
  const [previewNavDir, setPreviewNavDir] = useState<'next' | 'prev' | null>(null);

  const navigatePreviewShot = useCallback(
    (targetShotId: string, dir: 'next' | 'prev') => {
      if (!targetShotId || targetShotId === scriptPreviewShotId) return;
      setPreviewNavDir(dir);
      setScriptPreviewShotId(targetShotId);
    },
    [scriptPreviewShotId]
  );

  const handleScriptPhraseEnter = useCallback((shotId: string) => {
    if (hoverClearTimerRef.current !== null) {
      window.clearTimeout(hoverClearTimerRef.current);
      hoverClearTimerRef.current = null;
    }
    setHoveredScriptShotId(shotId);
  }, []);

  const handleScriptPhraseLeave = useCallback(() => {
    if (hoverClearTimerRef.current !== null) {
      window.clearTimeout(hoverClearTimerRef.current);
    }
    // Smooth grace delay so moving between lines or over to the side preview card never flickers
    hoverClearTimerRef.current = window.setTimeout(() => {
      setHoveredScriptShotId(null);
      hoverClearTimerRef.current = null;
    }, 320);
  }, []);

  useEffect(() => {
    return () => {
      if (hoverClearTimerRef.current !== null) {
        window.clearTimeout(hoverClearTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    try {
      // Handled globally by GlobalPrivacyGate across the entire MANGOAMARGO app
      const globalAccepted = window.localStorage.getItem('mango_app_privacy_accepted_v1');
      const accepted = globalAccepted || window.localStorage.getItem(PRIVACY_ACCEPTED_KEY);
      if (!accepted) {
        // GlobalPrivacyGate handles the one-time notice; do not stack a duplicate modal
        setPrivacyModalOpen(false);
      }
    } catch {}
  }, []);

  const acceptPrivacyNotice = useCallback(() => {
    setPrivacyModalOpen(false);
    try {
      window.localStorage.setItem(PRIVACY_ACCEPTED_KEY, new Date().toISOString());
    } catch {}
  }, []);

  // Cloud-synced state (option index, approvals, discrete comments, editor notes, shot extras, text overrides, audit log)
  const [shotStates, setShotStates] = useState<Record<string, ShotState>>({});
  const [shotExtras, setShotExtras] = useState<Record<string, ShotExtrasState>>({});
  const [shotOverrides, setShotOverrides] = useState<Record<string, ShotTextOverrideState>>({});
  const [commentsByShot, setCommentsByShot] = useState<Record<string, ShotComment[]>>({});
  const [editorNotesByShot, setEditorNotesByShot] = useState<Record<string, EditorNote>>({});
  const [activityLog, setActivityLog] = useState<ActivityEntry[]>([]);
  const [catalogShotMeta, setCatalogShotMeta] = useState<
    Record<string, Record<string, unknown> & { doNotUse?: boolean; doNotUseBy?: string }>
  >({});
  const [syncState, setSyncState] = useState<'loading' | 'cloud' | 'local'>('loading');

  // Unified Split-Screen Toma Studio (Planos + Textos/Gráficos + Comentarios + Full Filtered Catalog; mobile adds Catalog tab)
  const [catalogPickerShotId, setCatalogPickerShotId] = useState<string | null>(null);
  const [studioTab, setStudioTab] = useState<'planos' | 'catalogo' | 'textos' | 'comentarios'>('planos');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftScript, setDraftScript] = useState('');
  const [draftVisualAction, setDraftVisualAction] = useState('');
  const [draftLocationName, setDraftLocationName] = useState('');
  const [draftCatalogSectionId, setDraftCatalogSectionId] = useState('');
  const [savingShotTexts, setSavingShotTexts] = useState(false);

  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerJumpSectionId, setPickerJumpSectionId] = useState<string>('');
  const [pickerTier, setPickerTier] = useState<'ALL' | TierId>('ALL');
  const [pickerOrientation, setPickerOrientation] = useState<'ALL' | OrientationType>('ALL');
  const [pickerPeople, setPickerPeople] = useState<PeopleFilterType>('all');
  const [generatingAiStill, setGeneratingAiStill] = useState(false);
  const [generatingAiBeatIdx, setGeneratingAiBeatIdx] = useState<number | null>(null);
  const [hoveredBeatIdx, setHoveredBeatIdx] = useState<number | null>(null);
  const [draggingAiOptionId, setDraggingAiOptionId] = useState<string | null>(null);
  const [aiStillNotice, setAiStillNotice] = useState<string | null>(null);
  const [pickerEnv, setPickerEnv] = useState<'ALL' | EnvironmentType>('ALL');
  const [pickerShotType, setPickerShotType] = useState<'ALL' | ShotType>('ALL');
  const [pickerLighting, setPickerLighting] = useState<'ALL' | LightingType>('ALL');
  const [pickerTags, setPickerTags] = useState<string[]>([]);
  const [pickerAdvancedOpen, setPickerAdvancedOpen] = useState<boolean>(false);
  const pickerScrollRef = useRef<HTMLDivElement | null>(null);
  // Split-Screen Editor drag state (dragging a photo from the Right Catalog into Left Slots 1–3)
  const [draggingCatalogId, setDraggingCatalogId] = useState<number | null>(null);
  const [dragOverSlotIdx, setDragOverSlotIdx] = useState<number | null>(null);
  const [exportingXlsx, setExportingXlsx] = useState<boolean>(false);
  // Multi-step Undo stack for Take Editor
  const [undoStack, setUndoStack] = useState<
    Array<{
      label: string;
      shotId: string;
      prevExtras?: ShotExtrasState;
      prevOverride?: ShotTextOverrideState;
      prevEditorNote?: EditorNote;
    }>
  >([]);

  // Scroll-aware active Scene for animated sticky top bar
  const [visibleSceneId, setVisibleSceneId] = useState<string | null>(null);

  // Storyboard layout: Horizontal Drag Carousel (default) OR 2/3-Column Grid
  const [storyboardLayout, setStoryboardLayout] = useState<'timeline' | 'grid'>('timeline');
  // Drag-and-drop reorder state for Sequence plano chips
  const [draggingSeqChip, setDraggingSeqChip] = useState<{ shotId: string; fromIdx: number } | null>(null);
  const [dragOverSeqChip, setDragOverSeqChip] = useState<{ shotId: string; toIdx: number } | null>(null);

  // Reviewer identity: Sara / David / Invitado (asked once, stored locally)
  const [reviewerName, setReviewerName] = useState<string>('');
  const [nameModalOpen, setNameModalOpen] = useState(false);
  const [guestMode, setGuestMode] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [pendingAction, setPendingAction] = useState<((name: string) => void) | null>(null);

  // Discrete Side Drawer (Comments + Editor Graphics Notes) & Audit History Modal
  const [activeCommentShotId, setActiveCommentShotId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<'comments' | 'editor'>('comments');
  const [commentDraft, setCommentDraft] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [editorNoteDraft, setEditorNoteDraft] = useState('');
  const [savingEditorNote, setSavingEditorNote] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  // Lightweight feedback toast
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  // Lock background page scroll whenever ANY modal/overlay is open (prevents scrolling the storyboard behind popups!)
  const hasAnyModalOpen = Boolean(
    scriptPreviewShotId ||
      catalogPickerShotId ||
      activeCommentShotId ||
      prepGuideOpen ||
      historyOpen ||
      lightboxIdx !== null ||
      nameModalOpen
  );

  useEffect(() => {
    if (!hasAnyModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [hasAnyModalOpen]);

  // Load saved reviewer name (enforcing cryptographic Studio session for David!) + local cache + live Supabase state
  useEffect(() => {
    try {
      const savedName = window.localStorage.getItem(REVIEWER_NAME_KEY);
      const claimsAdmin = Boolean(savedName && /\b(david|mangoamargo|mango\s*amargo)\b/i.test(savedName));
      if (initialIsStudioAdmin) {
        setReviewerName(savedName || 'David (MANGOAMARGO)');
      } else if (savedName && !claimsAdmin) {
        setReviewerName(savedName);
      } else if (claimsAdmin) {
        // Prevent unauthenticated browsers from spoofing David's identity
        window.localStorage.removeItem(REVIEWER_NAME_KEY);
        setReviewerName('');
      }
      const cached = window.localStorage.getItem(LOCAL_STATE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as {
          shots?: Record<string, ShotState>;
          shotExtras?: Record<string, ShotExtrasState>;
          shotOverrides?: Record<string, ShotTextOverrideState>;
          comments?: Record<string, ShotComment[]>;
          editorNotes?: Record<string, EditorNote>;
          activity?: ActivityEntry[];
        };
        if (parsed.shots) setShotStates(parsed.shots);
        if (parsed.shotExtras) setShotExtras(parsed.shotExtras);
        if (parsed.shotOverrides) setShotOverrides(parsed.shotOverrides);
        if (parsed.comments) setCommentsByShot(parsed.comments);
        if (parsed.editorNotes) setEditorNotesByShot(parsed.editorNotes);
        if (parsed.activity) setActivityLog(parsed.activity);
      }
    } catch {}

    fetch(`/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/state`, {
      cache: 'no-store',
    })
      .then((r) => r.json())
      .then(
        (data: {
          shots?: Record<string, ShotState>;
          shotExtras?: Record<string, ShotExtrasState>;
          shotOverrides?: Record<string, ShotTextOverrideState>;
          comments?: Record<string, ShotComment[]>;
          editorNotes?: Record<string, EditorNote>;
          activity?: ActivityEntry[];
          offline?: boolean;
        }) => {
          if (!data.offline) {
            setShotStates(data.shots || {});
            setShotExtras(data.shotExtras || {});
            setShotOverrides(data.shotOverrides || {});
            setCommentsByShot(data.comments || {});
            setEditorNotesByShot(data.editorNotes || {});
            setActivityLog(data.activity || []);
            setSyncState('cloud');
            try {
              window.localStorage.setItem(
                LOCAL_STATE_KEY,
                JSON.stringify({
                  shots: data.shots || {},
                  shotExtras: data.shotExtras || {},
                  shotOverrides: data.shotOverrides || {},
                  comments: data.comments || {},
                  editorNotes: data.editorNotes || {},
                  activity: data.activity || [],
                })
              );
            } catch {}
          } else {
            setSyncState('local');
          }
        }
      )
      .catch(() => setSyncState('local'));

    // Also load synced "No usar" flags from the Zinc Nacional catalog
    fetch('/api/catalogs/zinc-nacional/overrides', { cache: 'no-store' })
      .then((r) => r.json())
      .then(
        (data: {
          shotMeta?: Record<string, Record<string, unknown> & { doNotUse?: boolean; doNotUseBy?: string }>;
        }) => {
          if (data.shotMeta) setCatalogShotMeta(data.shotMeta);
        }
      )
      .catch(() => {});
  }, []);

  const persistLocalCache = useCallback(
    (
      nextShots: Record<string, ShotState>,
      nextComments: Record<string, ShotComment[]>,
      nextEditorNotes?: Record<string, EditorNote>,
      nextActivity?: ActivityEntry[],
      nextShotExtras?: Record<string, ShotExtrasState>,
      nextShotOverrides?: Record<string, ShotTextOverrideState>
    ) => {
      try {
        window.localStorage.setItem(
          LOCAL_STATE_KEY,
          JSON.stringify({
            shots: nextShots,
            shotExtras: nextShotExtras ?? shotExtras,
            shotOverrides: nextShotOverrides ?? shotOverrides,
            comments: nextComments,
            editorNotes: nextEditorNotes ?? editorNotesByShot,
            activity: nextActivity ?? activityLog,
          })
        );
      } catch {}
    },
    [activityLog, editorNotesByShot, shotExtras, shotOverrides]
  );

  const requireReviewerName = useCallback(
    (action: (name: string) => void) => {
      if (reviewerName.trim()) {
        action(reviewerName.trim());
        return;
      }
      setPendingAction(() => action);
      setGuestMode(false);
      setNameDraft('');
      setNameModalOpen(true);
    },
    [reviewerName]
  );

  const selectProfileIdentity = useCallback(
    (chosenName: string) => {
      const clean = chosenName.trim();
      if (!clean) return;
      setReviewerName(clean);
      try {
        window.localStorage.setItem(REVIEWER_NAME_KEY, clean);
      } catch {}
      setNameModalOpen(false);
      setGuestMode(false);
      const fn = pendingAction;
      setPendingAction(null);
      if (fn) fn(clean);
    },
    [pendingAction]
  );

  const confirmReviewerName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameDraft.trim()) return;
    selectProfileIdentity(`Invitado: ${nameDraft.trim()}`);
  };

  const getEffectiveEditorNote = useCallback(
    (shot: StoryboardShot) => {
      const saved = editorNotesByShot[shot.id];
      return saved ? saved.note : shot.defaultEditorNote;
    },
    [editorNotesByShot]
  );

  const getEffectiveShot = useCallback(
    (shot: StoryboardShot): StoryboardShot => {
      const ov = shotOverrides[shot.id];
      if (!ov) return shot;
      return {
        ...shot,
        title: ov.title || shot.title,
        scriptLine: ov.scriptLine || shot.scriptLine,
        // If user edited scriptLine manually, show their edited script cleanly
        scriptBeats: ov.scriptLine ? undefined : shot.scriptBeats,
        visualAction: ov.visualAction || shot.visualAction,
        locationName: ov.locationName || shot.locationName,
        catalogSectionId: ov.catalogSectionId || shot.catalogSectionId,
      };
    },
    [shotOverrides]
  );

  const openShotDrawer = useCallback(
    (shotId: string, tab: 'comments' | 'editor' = 'comments') => {
      setActiveCommentShotId(shotId);
      setDrawerTab(shotId === '__GLOBAL__' ? 'comments' : tab);
      setCommentDraft('');
      const shotObj = STORYBOARD_SHOTS.find((s) => s.id === shotId);
      const saved = editorNotesByShot[shotId]?.note;
      setEditorNoteDraft(saved !== undefined ? saved : shotObj?.defaultEditorNote || '');
    },
    [editorNotesByShot]
  );

  const getEffectiveOptions = useCallback(
    (shot: StoryboardShot): EffectiveShotOption[] => {
      const base: EffectiveShotOption[] = [...shot.options];
      const addedIds = shotExtras[shot.id]?.addedCatalogIds || [];
      const existingCatIds = new Set(base.map((o) => o.catalogId).filter(Boolean));
      for (const cid of addedIds) {
        if (existingCatIds.has(cid)) continue;
        const found = CATALOG_SHOT_INDEX.get(cid);
        if (!found) continue;
        existingCatIds.add(cid);
        base.push({
          id: `custom-${cid}`,
          label: `#${cid} · ${found.locTitle}`,
          src: found.src,
          catalogId: cid,
          catalogShotKey: found.shotKey,
          isCustomAdded: true,
        });
      }
      // Also resolve any AI-recreated cinematic video stills stored in sequenceOptionIds OR project-wide __AI_CATALOG__
      const savedSeq = shotExtras[shot.id]?.sequenceOptionIds || [];
      const catalogAiIds = shotExtras['__AI_CATALOG__']?.sequenceOptionIds || [];
      const existingIds = new Set(base.map((o) => o.id));
      let aiCounter = 1;
      for (const seqId of [...savedSeq, ...catalogAiIds]) {
        if (seqId.startsWith('ai-still::') && !existingIds.has(seqId)) {
          const url = seqId.slice('ai-still::'.length);
          if (!url) continue;
          existingIds.add(seqId);
          base.push({
            id: seqId,
            label: `Recreación IA · #${aiCounter++}`,
            src: url,
            isCustomAdded: true,
          });
        }
      }
      return base;
    },
    [shotExtras]
  );

  const getActiveOption = useCallback(
    (shot: StoryboardShot) => {
      const allOpts = getEffectiveOptions(shot);
      const idx = shotStates[shot.id]?.selectedOptionIdx ?? 0;
      const safeIdx = idx >= 0 && idx < allOpts.length ? idx : 0;
      return { idx: safeIdx, option: allOpts[safeIdx] || allOpts[0], allOptions: allOpts };
    },
    [getEffectiveOptions, shotStates]
  );

  // Editor slot resolver: preserves explicit empty placeholders ("__EMPTY__") left by clicking "No aquí"
  const getEditorSlots = useCallback(
    (shot: StoryboardShot): Array<EffectiveShotOption | null> => {
      const allOpts = getEffectiveOptions(shot);
      const savedSeq = shotExtras[shot.id]?.sequenceOptionIds;
      if (Array.isArray(savedSeq) && savedSeq.length > 0) {
        return savedSeq
          .slice(0, 3)
          .map((id) => (id === EMPTY_PLANO_ID ? null : allOpts.find((o) => o.id === id) || null));
      }
      const defIds = shot.defaultSequenceIds || [];
      if (defIds.length > 0) {
        const resolved = defIds
          .map((id) => allOpts.find((o) => o.id === id) || null)
          .filter((o): o is EffectiveShotOption => Boolean(o))
          .slice(0, 3);
        if (resolved.length > 0) return resolved;
      }
      const { option: singleOpt } = getActiveOption(shot);
      return singleOpt ? [singleOpt] : allOpts.slice(0, 1);
    },
    [getActiveOption, getEffectiveOptions, shotExtras]
  );

  // Always-On Sequence resolver: every Toma naturally has 1, 2, or 3 ordered planos (filters out empty placeholders for Storyboard/PDF views)
  const getActiveSequence = useCallback(
    (
      shot: StoryboardShot
    ): {
      isSequence: boolean;
      sequenceOptions: EffectiveShotOption[];
      activePlanos: EffectiveShotOption[];
    } => {
      const allOpts = getEffectiveOptions(shot);
      const savedSeq = shotExtras[shot.id]?.sequenceOptionIds;
      const rawIds =
        savedSeq !== undefined && savedSeq !== null
          ? savedSeq
          : shot.defaultSequenceIds || [];
      const hasExplicitEmpty = Array.isArray(savedSeq) && savedSeq.includes(EMPTY_PLANO_ID);
      const resolved = rawIds
        .filter((id) => id !== EMPTY_PLANO_ID)
        .map((id) => allOpts.find((o) => o.id === id))
        .filter((o): o is EffectiveShotOption => Boolean(o))
        .slice(0, 3);
      if (resolved.length >= 2) {
        return { isSequence: true, sequenceOptions: resolved, activePlanos: resolved };
      }
      if (resolved.length === 1) {
        return { isSequence: false, sequenceOptions: resolved, activePlanos: resolved };
      }
      if (hasExplicitEmpty) {
        return { isSequence: false, sequenceOptions: [], activePlanos: [] };
      }
      const { option: singleOpt } = getActiveOption(shot);
      const fallback = singleOpt ? [singleOpt] : allOpts.slice(0, 1);
      return { isSequence: false, sequenceOptions: fallback, activePlanos: fallback };
    },
    [getActiveOption, getEffectiveOptions, shotExtras]
  );

  const pushUndoSnapshot = useCallback(
    (shotId: string, label: string) => {
      setUndoStack((prev) => [
        ...prev.slice(-19),
        {
          label,
          shotId,
          prevExtras: shotExtras[shotId]
            ? {
                ...shotExtras[shotId],
                addedCatalogIds: [...shotExtras[shotId].addedCatalogIds],
                excludedOptionIds: [...shotExtras[shotId].excludedOptionIds],
                sequenceOptionIds: shotExtras[shotId].sequenceOptionIds
                  ? [...shotExtras[shotId].sequenceOptionIds]
                  : shotExtras[shotId].sequenceOptionIds,
              }
            : undefined,
          prevOverride: shotOverrides[shotId] ? { ...shotOverrides[shotId] } : undefined,
          prevEditorNote: editorNotesByShot[shotId] ? { ...editorNotesByShot[shotId] } : undefined,
        },
      ]);
    },
    [editorNotesByShot, shotExtras, shotOverrides]
  );

  const handleUndoStep = useCallback(() => {
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));

    const nextExtrasMap = { ...shotExtras };
    if (last.prevExtras) nextExtrasMap[last.shotId] = last.prevExtras;
    else delete nextExtrasMap[last.shotId];

    const nextOverridesMap = { ...shotOverrides };
    if (last.prevOverride) nextOverridesMap[last.shotId] = last.prevOverride;
    else delete nextOverridesMap[last.shotId];

    const nextEditorMap = { ...editorNotesByShot };
    if (last.prevEditorNote) nextEditorMap[last.shotId] = last.prevEditorNote;
    else delete nextEditorMap[last.shotId];

    setShotExtras(nextExtrasMap);
    setShotOverrides(nextOverridesMap);
    setEditorNotesByShot(nextEditorMap);
    persistLocalCache(shotStates, commentsByShot, nextEditorMap, undefined, nextExtrasMap, nextOverridesMap);

    // Refresh form drafts if currently viewing this shot in Take Editor
    if (catalogPickerShotId === last.shotId) {
      const baseShot = STORYBOARD_SHOTS.find((s) => s.id === last.shotId);
      if (baseShot) {
        setDraftTitle(last.prevOverride?.title || baseShot.title);
        setDraftScript(last.prevOverride?.scriptLine || baseShot.scriptLine);
        setDraftVisualAction(last.prevOverride?.visualAction || baseShot.visualAction);
        setDraftLocationName(last.prevOverride?.locationName || baseShot.locationName);
        setDraftCatalogSectionId(last.prevOverride?.catalogSectionId || baseShot.catalogSectionId || '');
        setEditorNoteDraft(last.prevEditorNote?.note ?? baseShot.defaultEditorNote);
      }
    }

    showToast(`Deshecho: ${last.label}`);

    // Sync restored state to Supabase
    const actor = reviewerName || 'Usuario';
    void fetch(`/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/state`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        shotId: last.shotId,
        addedCatalogIds: last.prevExtras?.addedCatalogIds || [],
        excludedOptionIds: last.prevExtras?.excludedOptionIds || [],
        sequenceOptionIds: last.prevExtras?.sequenceOptionIds ?? null,
        extraActionSummary: `Deshizo: ${last.label}`,
        updatedBy: actor,
      }),
    }).catch(() => {});

    if (last.prevOverride || last.prevEditorNote) {
      void fetch(`/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/state`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shotId: last.shotId,
          textOverrides: last.prevOverride || {},
          editorNote: last.prevEditorNote?.note ?? '',
          updatedBy: actor,
        }),
      }).catch(() => {});
    }
  }, [
    catalogPickerShotId,
    commentsByShot,
    editorNotesByShot,
    persistLocalCache,
    reviewerName,
    shotExtras,
    shotOverrides,
    shotStates,
    showToast,
    undoStack,
  ]);

  const saveShotSequence = useCallback(
    (
      shot: StoryboardShot,
      nextSeqIds: string[],
      summary: string,
      toastMsg: string,
      fallbackSelectedIdx?: number
    ) => {
      pushUndoSnapshot(shot.id, summary);
      requireReviewerName(async (author) => {
        const now = new Date().toISOString();
        const curExtra = shotExtras[shot.id] || {
          addedCatalogIds: [],
          excludedOptionIds: [],
          sequenceOptionIds: null,
          updatedBy: author,
          updatedAt: now,
        };
        const nextExtrasMap = {
          ...shotExtras,
          [shot.id]: {
            ...curExtra,
            sequenceOptionIds: nextSeqIds,
            updatedBy: author,
            updatedAt: now,
          },
        };
        setShotExtras(nextExtrasMap);

        let nextStates = shotStates;
        if (typeof fallbackSelectedIdx === 'number') {
          const curSt = shotStates[shot.id] || {
            selectedOptionIdx: 0,
            approvalStatus: 'pending' as ApprovalStatus,
            updatedBy: author,
            updatedAt: now,
          };
          nextStates = {
            ...shotStates,
            [shot.id]: {
              ...curSt,
              selectedOptionIdx: fallbackSelectedIdx,
              updatedBy: author,
              updatedAt: now,
            },
          };
          setShotStates(nextStates);
        }
        persistLocalCache(nextStates, commentsByShot, undefined, undefined, nextExtrasMap);
        showToast(toastMsg);

        try {
          const res = await fetch(
            `/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/state`,
            {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                shotId: shot.id,
                sequenceOptionIds: nextSeqIds,
                ...(typeof fallbackSelectedIdx === 'number'
                  ? { selectedOptionIdx: fallbackSelectedIdx }
                  : {}),
                extraActionSummary: summary,
                updatedBy: author,
              }),
            }
          );
          if (res.ok) {
            const data = (await res.json()) as { logEntry?: ActivityEntry };
            if (data.logEntry) {
              setActivityLog((prev) => [data.logEntry!, ...prev]);
            }
            setSyncState('cloud');
          }
        } catch {
          setSyncState('local');
        }
      });
    },
    [commentsByShot, persistLocalCache, pushUndoSnapshot, requireReviewerName, shotExtras, shotStates, showToast]
  );

  const handleSelectOption = useCallback(
    (shotId: string, optionIdx: number, optionLabel: string) => {
      requireReviewerName(async (author) => {
        const now = new Date().toISOString();
        setShotStates((prev) => {
          const current = prev[shotId] || {
            selectedOptionIdx: 0,
            approvalStatus: 'pending' as ApprovalStatus,
            updatedBy: author,
            updatedAt: now,
          };
          const next = {
            ...prev,
            [shotId]: {
              ...current,
              selectedOptionIdx: optionIdx,
              updatedBy: author,
              updatedAt: now,
            },
          };
          persistLocalCache(next, commentsByShot);
          return next;
        });
        showToast(`${shotId}: guardada opción "${optionLabel}"`);

        try {
          const res = await fetch(
            `/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/state`,
            {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                shotId,
                selectedOptionIdx: optionIdx,
                optionLabel,
                updatedBy: author,
              }),
            }
          );
          if (res.ok) {
            const data = (await res.json()) as { logEntry?: ActivityEntry };
            if (data.logEntry) {
              setActivityLog((prev) => [data.logEntry!, ...prev]);
            }
            setSyncState('cloud');
          }
        } catch {
          setSyncState('local');
        }
      });
    },
    [commentsByShot, persistLocalCache, requireReviewerName, showToast]
  );

  const handleSetApproval = useCallback(
    (shotId: string, targetStatus: ApprovalStatus) => {
      const currentStatus = shotStates[shotId]?.approvalStatus || 'pending';
      const nextStatus: ApprovalStatus = currentStatus === targetStatus ? 'pending' : targetStatus;

      requireReviewerName(async (author) => {
        if (shotId !== '__GLOBAL__' && nextStatus === 'changes' && catalogPickerShotId !== shotId) {
          openShotDrawer(shotId, 'comments');
        }
        const now = new Date().toISOString();
        setShotStates((prev) => {
          const current = prev[shotId] || {
            selectedOptionIdx: 0,
            approvalStatus: 'pending' as ApprovalStatus,
            updatedBy: author,
            updatedAt: now,
          };
          const next = {
            ...prev,
            [shotId]: {
              ...current,
              approvalStatus: nextStatus,
              updatedBy: author,
              updatedAt: now,
            },
          };
          persistLocalCache(next, commentsByShot);
          return next;
        });

        const label =
          shotId === '__GLOBAL__'
            ? nextStatus === 'approved'
              ? 'Storyboard aprobado por ' + author
              : nextStatus === 'changes'
                ? 'Avisaremos al equipo de MANGOAMARGO que el storyboard requiere ajustes'
                : 'Estado general reiniciado'
            : nextStatus === 'approved'
              ? `${shotId} aprobada ✓`
              : nextStatus === 'changes'
                ? `Avisaremos al equipo de MANGOAMARGO que ${shotId} requiere ajustes`
                : `${shotId} pendiente`;
        showToast(label);

        try {
          const res = await fetch(
            `/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/state`,
            {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                shotId,
                approvalStatus: nextStatus,
                updatedBy: author,
              }),
            }
          );
          if (res.ok) {
            const data = (await res.json()) as { logEntry?: ActivityEntry };
            if (data.logEntry) {
              setActivityLog((prev) => [data.logEntry!, ...prev]);
            }
            setSyncState('cloud');
          }
        } catch {
          setSyncState('local');
        }
      });
    },
    [catalogPickerShotId, commentsByShot, openShotDrawer, persistLocalCache, requireReviewerName, shotStates, showToast]
  );

  const handleSaveEditorNote = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!activeCommentShotId || activeCommentShotId === '__GLOBAL__') return;
      const targetShot = activeCommentShotId;
      const text = editorNoteDraft.trim();

      requireReviewerName(async (author) => {
        setSavingEditorNote(true);
        try {
          const res = await fetch(
            `/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/state`,
            {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                shotId: targetShot,
                editorNote: text,
                updatedBy: author,
              }),
            }
          );
          const now = new Date().toISOString();
          setEditorNotesByShot((prev) => {
            const next = { ...prev };
            if (!text) {
              delete next[targetShot];
            } else {
              next[targetShot] = { note: text, updatedBy: author, updatedAt: now };
            }
            persistLocalCache(shotStates, commentsByShot, next);
            return next;
          });
          if (res.ok) {
            const data = (await res.json()) as { logEntry?: ActivityEntry };
            if (data.logEntry) {
              setActivityLog((prev) => [data.logEntry!, ...prev]);
            }
            setSyncState('cloud');
          }
          showToast(
            text ? `Nota para editor guardada en ${targetShot}` : `Nota de editor eliminada en ${targetShot}`
          );
        } catch {
          setSyncState('local');
        } finally {
          setSavingEditorNote(false);
        }
      });
    },
    [activeCommentShotId, commentsByShot, editorNoteDraft, persistLocalCache, requireReviewerName, shotStates, showToast]
  );

  const handleAddComment = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!activeCommentShotId || !commentDraft.trim()) return;
      const text = commentDraft.trim();
      const targetShot = activeCommentShotId;

      requireReviewerName(async (author) => {
        setSubmittingComment(true);
        try {
          const res = await fetch(
            `/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/state`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                shotId: targetShot,
                authorName: author,
                body: text,
              }),
            }
          );
          let created: ShotComment = {
            id: `local-${Date.now()}`,
            shotId: targetShot,
            authorName: author,
            body: text,
            createdAt: new Date().toISOString(),
          };
          if (res.ok) {
            const data = (await res.json()) as {
              comment?: ShotComment;
              logEntry?: ActivityEntry;
            };
            if (data.comment) created = data.comment;
            if (data.logEntry) {
              setActivityLog((prev) => [data.logEntry!, ...prev]);
            }
            setSyncState('cloud');
          }
          setCommentsByShot((prev) => {
            const list = [...(prev[targetShot] || []), created];
            const next = { ...prev, [targetShot]: list };
            persistLocalCache(shotStates, next);
            return next;
          });
          setCommentDraft('');
          showToast('Comentario guardado');
        } catch {
          setSyncState('local');
        } finally {
          setSubmittingComment(false);
        }
      });
    },
    [activeCommentShotId, commentDraft, persistLocalCache, requireReviewerName, shotStates, showToast]
  );

  const handleDeleteComment = useCallback(
    async (shotId: string, commentId: string) => {
      setCommentsByShot((prev) => {
        const list = (prev[shotId] || []).filter((c) => c.id !== commentId);
        const next = { ...prev, [shotId]: list };
        persistLocalCache(shotStates, next);
        return next;
      });
      try {
        await fetch(
          `/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/state?commentId=${encodeURIComponent(commentId)}&shotId=${encodeURIComponent(shotId)}&actor=${encodeURIComponent(reviewerName || 'Usuario')}`,
          { method: 'DELETE' }
        );
      } catch {}
    },
    [persistLocalCache, reviewerName, shotStates]
  );

  const formatHistoryPlainText = useCallback(() => {
    const lines = [
      `HISTORIAL DE CAMBIOS — ${STORYBOARD_META.heroMainTitle} (${STORYBOARD_META.proposalName})`,
      `Generado: ${new Date().toLocaleString('es-MX')}`,
      '======================================================================',
      '',
    ];
    if (activityLog.length === 0) {
      lines.push('Sin movimientos registrados todavía.');
    } else {
      activityLog.forEach((entry) => {
        lines.push(`[${formatShortDate(entry.createdAt)}] ${entry.actorName} — ${entry.summary}`);
      });
    }
    return lines.join('\n');
  }, [activityLog]);

  const downloadHistoryTxt = useCallback(() => {
    const content = formatHistoryPlainText();
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'HISTORIAL_STORYBOARD_ZINC_NACIONAL_75_ANOS.txt';
    a.click();
    URL.revokeObjectURL(url);
  }, [formatHistoryPlainText]);

  const isOptionExcludedHere = useCallback(
    (shotId: string, opt?: ShotVisualOption) => {
      if (!opt) return false;
      return (shotExtras[shotId]?.excludedOptionIds || []).includes(opt.id);
    },
    [shotExtras]
  );

  const isOptionCatalogVetoed = useCallback(
    (opt?: ShotVisualOption) => {
      if (!opt) return false;
      const key = opt.catalogShotKey || `concept:${opt.id}`;
      return Boolean(catalogShotMeta[key]?.doNotUse);
    },
    [catalogShotMeta]
  );

  const findNextCleanOptionIndex = useCallback(
    (
      shot: StoryboardShot,
      opts: EffectiveShotOption[],
      nextExcludedIds: string[],
      extraVetoedKey?: string
    ): number | null => {
      for (let i = 0; i < opts.length; i++) {
        const o = opts[i];
        if (nextExcludedIds.includes(o.id)) continue;
        const key = o.catalogShotKey || `concept:${o.id}`;
        if (key === extraVetoedKey || Boolean(catalogShotMeta[key]?.doNotUse)) continue;
        return i;
      }
      return null;
    },
    [catalogShotMeta]
  );

  const handleToggleExcludeHere = useCallback(
    (shot: StoryboardShot, opt?: EffectiveShotOption, slotIdx?: number) => {
      if (!opt) return;
      pushUndoSnapshot(shot.id, `Quitó "${opt.label}" en ${shot.id}`);
      requireReviewerName(async (author) => {
        const now = new Date().toISOString();
        const curExtra = shotExtras[shot.id] || {
          addedCatalogIds: [],
          excludedOptionIds: [],
          updatedBy: author,
          updatedAt: now,
        };
        const alreadyExcluded = curExtra.excludedOptionIds.includes(opt.id);
        const nextExcluded = alreadyExcluded
          ? curExtra.excludedOptionIds
          : [...curExtra.excludedOptionIds, opt.id];

        // Replace this exact slot with an empty dropzone placeholder ("Arrastra aquí desde el catálogo")!
        const curSlots = getEditorSlots(shot);
        const curIds = curSlots.map((s) => (s ? s.id : EMPTY_PLANO_ID));
        const targetPos =
          typeof slotIdx === 'number' && slotIdx >= 0 && slotIdx < curIds.length
            ? slotIdx
            : curIds.indexOf(opt.id);
        const nextSeqIds =
          targetPos >= 0
            ? curIds.map((id, idx) => (idx === targetPos ? EMPTY_PLANO_ID : id))
            : curIds.length > 0
              ? curIds
              : [EMPTY_PLANO_ID];

        const nextExtrasMap = {
          ...shotExtras,
          [shot.id]: {
            ...curExtra,
            excludedOptionIds: nextExcluded,
            sequenceOptionIds: nextSeqIds,
            updatedBy: author,
            updatedAt: now,
          },
        };
        setShotExtras(nextExtrasMap);
        persistLocalCache(shotStates, commentsByShot, undefined, undefined, nextExtrasMap);

        const summary = `Quitó "${opt.label}" del Plano ${targetPos >= 0 ? targetPos + 1 : 1} en ${shot.id} (No usar aquí)`;
        showToast(
          `Toma quitada del Plano ${targetPos >= 0 ? targetPos + 1 : 1} · Arrastra una nueva desde el catálogo`
        );

        try {
          const res = await fetch(
            `/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/state`,
            {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                shotId: shot.id,
                addedCatalogIds: curExtra.addedCatalogIds,
                excludedOptionIds: nextExcluded,
                sequenceOptionIds: nextSeqIds,
                extraActionSummary: summary,
                updatedBy: author,
              }),
            }
          );
          if (res.ok) {
            const data = (await res.json()) as { logEntry?: ActivityEntry };
            if (data.logEntry) {
              setActivityLog((prev) => [data.logEntry!, ...prev]);
            }
            setSyncState('cloud');
          }
        } catch {
          setSyncState('local');
        }
      });
    },
    [
      commentsByShot,
      getEditorSlots,
      persistLocalCache,
      pushUndoSnapshot,
      requireReviewerName,
      shotExtras,
      shotStates,
      showToast,
    ]
  );

  const handleToggleCatalogVeto = useCallback(
    (shot: StoryboardShot, opt?: EffectiveShotOption) => {
      if (!opt) return;
      requireReviewerName(async (author) => {
        const now = new Date().toISOString();
        const key = opt.catalogShotKey || `concept:${opt.id}`;
        const existing = catalogShotMeta[key] || {};
        const nextVal = !Boolean(existing.doNotUse);
        const nextMeta = { ...existing };
        if (nextVal) {
          nextMeta.doNotUse = true;
          nextMeta.doNotUseBy = author;
        } else {
          delete nextMeta.doNotUse;
          delete nextMeta.doNotUseBy;
        }

        setCatalogShotMeta((prev) => ({ ...prev, [key]: nextMeta }));

        // Auto-switch to next clean option when removing from catalog
        const allOpts = getEffectiveOptions(shot);
        const curExcluded = shotExtras[shot.id]?.excludedOptionIds || [];
        const nextIdx = nextVal
          ? findNextCleanOptionIndex(shot, allOpts, curExcluded, key)
          : null;

        if (nextIdx !== null) {
          setShotStates((prev) => {
            const curSt = prev[shot.id] || {
              selectedOptionIdx: 0,
              approvalStatus: 'pending' as ApprovalStatus,
              updatedBy: author,
              updatedAt: now,
            };
            const nextMap = {
              ...prev,
              [shot.id]: {
                ...curSt,
                selectedOptionIdx: nextIdx,
                updatedBy: author,
                updatedAt: now,
              },
            };
            persistLocalCache(nextMap, commentsByShot);
            return nextMap;
          });
        }

        showToast(
          nextVal
            ? nextIdx !== null
              ? `${opt.label} quitada del catálogo · cambió a ${allOpts[nextIdx]?.label}`
              : `${opt.label} quitada del catálogo (visible para ti en Studio / Organizar)`
            : `${opt.label} restaurada al catálogo`
        );

        try {
          await fetch('/api/catalogs/zinc-nacional/overrides', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ shotKey: key, shotMeta: nextMeta }),
          });
          const res = await fetch(
            `/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/state`,
            {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                shotId: shot.id,
                ...(nextIdx !== null ? { selectedOptionIdx: nextIdx } : {}),
                addedCatalogIds: shotExtras[shot.id]?.addedCatalogIds || [],
                excludedOptionIds: curExcluded,
                extraActionSummary: nextVal
                  ? `Quitó del catálogo "${opt.label}" desde ${shot.id} (ocultada visualmente, recuperable en Studio)`
                  : `Restauró al catálogo "${opt.label}" desde ${shot.id}`,
                updatedBy: author,
              }),
            }
          );
          if (res.ok) {
            const data = (await res.json()) as { logEntry?: ActivityEntry };
            if (data.logEntry) {
              setActivityLog((prev) => [data.logEntry!, ...prev]);
            }
          }
        } catch {}
      });
    },
    [
      catalogShotMeta,
      commentsByShot,
      findNextCleanOptionIndex,
      getEffectiveOptions,
      persistLocalCache,
      requireReviewerName,
      shotExtras,
      showToast,
    ]
  );

  const openCatalogPickerForShot = useCallback(
    (shot: StoryboardShot, initialTab: 'planos' | 'catalogo' | 'textos' | 'comentarios' = 'planos') => {
      const eff = getEffectiveShot(shot);
      setCatalogPickerShotId(shot.id);
      setStudioTab(initialTab);
      setDraftTitle(eff.title);
      setDraftScript(eff.scriptLine);
      setDraftVisualAction(eff.visualAction);
      setDraftLocationName(eff.locationName);
      setDraftCatalogSectionId(eff.catalogSectionId || '');
      setEditorNoteDraft(getEffectiveEditorNote(shot));
      setCommentDraft('');
      setPickerSearch('');
      setPickerJumpSectionId(eff.catalogSectionId || '');
      setPickerTier('ALL');
      setPickerOrientation('ALL');
      setPickerPeople('all');
      setHoveredBeatIdx(null);
      setAiStillNotice(null);
      setPickerEnv('ALL');
      setPickerShotType('ALL');
      setPickerLighting('ALL');
      setPickerTags([]);
      setPickerAdvancedOpen(false);
    },
    [getEffectiveEditorNote, getEffectiveShot]
  );

  // Persistent AI Recreations stored in the right-side Catalog (__AI_CATALOG__)
  const aiCatalogStills = useMemo(() => {
    const raw = shotExtras['__AI_CATALOG__']?.sequenceOptionIds || [];
    const seen = new Set<string>();
    const items: Array<{ id: string; url: string; index: number }> = [];
    for (const id of raw) {
      if (!id.startsWith('ai-still::') || seen.has(id)) continue;
      const url = id.slice('ai-still::'.length);
      if (!url) continue;
      seen.add(id);
      items.push({ id, url, index: items.length + 1 });
    }
    return items;
  }, [shotExtras]);

  // Pick / Drop an AI-recreated still from the Catalog into Plano 1, 2, or 3 (fills empty slots first!)
  const handlePickAiStill = useCallback(
    (shot: StoryboardShot, aiOptionId: string, targetSlotIdx?: number) => {
      if (!aiOptionId.startsWith('ai-still::')) return;
      const curIds = getEditorSlots(shot).map((p) => (p ? p.id : EMPTY_PLANO_ID));
      let nextSeq: string[];
      if (typeof targetSlotIdx === 'number' && targetSlotIdx >= 0 && targetSlotIdx < 3) {
        nextSeq = [...curIds];
        if (targetSlotIdx < nextSeq.length) {
          nextSeq[targetSlotIdx] = aiOptionId;
        } else {
          nextSeq.push(aiOptionId);
        }
      } else if (curIds.includes(aiOptionId)) {
        showToast('Esa recreación IA ya está en esta toma');
        return;
      } else {
        const firstEmpty = curIds.indexOf(EMPTY_PLANO_ID);
        if (firstEmpty >= 0) {
          nextSeq = [...curIds];
          nextSeq[firstEmpty] = aiOptionId;
        } else if (curIds.length < 3) {
          nextSeq = [...curIds, aiOptionId];
        } else {
          nextSeq = [aiOptionId, ...curIds.slice(1, 3)];
        }
      }
      saveShotSequence(
        shot,
        nextSeq.slice(0, 3),
        `Asignó Recreación IA en ${shot.id}`,
        `Recreación IA colocada en ${shot.id} ✓`
      );
    },
    [getEditorSlots, saveShotSequence, showToast]
  );

  // Remove an AI-recreated still from the persistent Catalog (__AI_CATALOG__)
  const handleDeleteAiCatalogStill = useCallback(
    (aiOptionId: string) => {
      requireReviewerName(async (author) => {
        const now = new Date().toISOString();
        const curCat = shotExtras['__AI_CATALOG__'] || {
          addedCatalogIds: [],
          excludedOptionIds: [],
          sequenceOptionIds: [],
          updatedBy: author,
          updatedAt: now,
        };
        const nextList = (curCat.sequenceOptionIds || []).filter((id) => id !== aiOptionId);
        const nextExtrasMap = {
          ...shotExtras,
          __AI_CATALOG__: {
            ...curCat,
            sequenceOptionIds: nextList,
            updatedBy: author,
            updatedAt: now,
          },
        };
        setShotExtras(nextExtrasMap);
        persistLocalCache(shotStates, commentsByShot, undefined, undefined, nextExtrasMap);
        showToast('Recreación IA eliminada del catálogo');
        await fetch(`/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/state`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            shotId: '__AI_CATALOG__',
            addedCatalogIds: [],
            excludedOptionIds: [],
            sequenceOptionIds: nextList,
            extraActionSummary: 'Eliminó una recreación IA del catálogo',
            updatedBy: author,
          }),
        }).catch(() => {});
      });
    },
    [commentsByShot, persistLocalCache, requireReviewerName, shotExtras, shotStates, showToast]
  );

  // Recreate a realistic 16:9 cinema video still with Gemini AI (text-only context, NO source still sent!)
  // Always saves permanently in the Right Catalog (__AI_CATALOG__) and optionally assigns directly to targetSlotIdx.
  const handleRecreateShotWithAi = useCallback(
    async (
      shot: StoryboardShot,
      options?: { targetSlotIdx?: number; beatText?: string; assignToShot?: boolean }
    ) => {
      if (generatingAiStill) return;
      const eff = getEffectiveShot(shot);
      const parentScene = STORYBOARD_SCENES.find((sc) => sc.id === shot.sceneId);
      const edNote = getEffectiveEditorNote(shot);
      const targetSlotIdx = options?.targetSlotIdx;
      const beatText = options?.beatText?.trim() || '';
      const assignToShot = options?.assignToShot !== false;

      setGeneratingAiStill(true);
      setGeneratingAiBeatIdx(typeof targetSlotIdx === 'number' ? targetSlotIdx : null);
      setAiStillNotice(
        typeof targetSlotIdx === 'number'
          ? `Recreando Plano ${targetSlotIdx + 1} con IA (10–25 s)…`
          : 'Creando still cinematográfico en el catálogo IA (10–25 s)…'
      );

      try {
        const res = await fetch(
          `/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/generate-still`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              shotId: shot.id,
              title: eff.title,
              sceneTitle: parentScene ? `${parentScene.number}: ${parentScene.chapterName}` : '',
              scriptLine: beatText || eff.scriptLine,
              visualAction: eff.visualAction,
              locationName: eff.locationName,
              visualRole: shot.visualRole,
              editorNote: edNote || '',
              customDirection: beatText
                ? `Focus this exact film frame specifically on the moment accompanying this line of voiceover: "${beatText}"`
                : '',
            }),
          }
        );
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          optionId?: string;
          error?: string;
        };
        if (!res.ok || !data.optionId) {
          setAiStillNotice(data.error || 'No se pudo recrear la toma con IA.');
          return;
        }

        const newOptId = data.optionId;
        const author = reviewerName || 'David';
        const now = new Date().toISOString();

        // 1. Always save permanently into persistent Catalog (__AI_CATALOG__)
        const curAiCat = shotExtras['__AI_CATALOG__'] || {
          addedCatalogIds: [],
          excludedOptionIds: [],
          sequenceOptionIds: [],
          updatedBy: author,
          updatedAt: now,
        };
        const nextAiCatalogList = [
          newOptId,
          ...(curAiCat.sequenceOptionIds || []).filter((id) => id !== newOptId),
        ];

        const nextExtrasMap: Record<string, ShotExtrasState> = {
          ...shotExtras,
          __AI_CATALOG__: {
            ...curAiCat,
            sequenceOptionIds: nextAiCatalogList,
            updatedBy: author,
            updatedAt: now,
          },
        };

        // 2. If triggered from a specific script beat / plano, also place it cleanly in that Plano slot
        let nextSeq: string[] | null = null;
        if (assignToShot) {
          pushUndoSnapshot(shot.id, `Recreación IA en ${shot.id}`);
          const { activePlanos } = getActiveSequence(shot);
          const currentIds = activePlanos.map((p) => p.id);
          if (typeof targetSlotIdx === 'number' && targetSlotIdx >= 0 && targetSlotIdx < 3) {
            nextSeq = [...currentIds];
            if (targetSlotIdx < nextSeq.length) {
              nextSeq[targetSlotIdx] = newOptId;
            } else {
              nextSeq.push(newOptId);
            }
          } else {
            nextSeq =
              currentIds.length < 3
                ? [...currentIds, newOptId]
                : [newOptId, ...currentIds.slice(1, 3)];
          }
          const curExtra = shotExtras[shot.id] || {
            addedCatalogIds: [],
            excludedOptionIds: [],
            updatedBy: author,
            updatedAt: now,
          };
          nextExtrasMap[shot.id] = {
            ...curExtra,
            sequenceOptionIds: nextSeq.slice(0, 3),
            updatedBy: author,
            updatedAt: now,
          };
        }

        setShotExtras(nextExtrasMap);
        persistLocalCache(shotStates, commentsByShot, undefined, undefined, nextExtrasMap);
        setAiStillNotice(null);
        showToast(
          assignToShot && typeof targetSlotIdx === 'number'
            ? `Plano ${targetSlotIdx + 1} recreado con IA y guardado en el Catálogo IA ✓`
            : 'Still recreado con IA guardado en "Recreaciones IA" del catálogo ✓'
        );

        // Persist persistent catalog list to Supabase
        void fetch(`/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/state`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            shotId: '__AI_CATALOG__',
            addedCatalogIds: [],
            excludedOptionIds: [],
            sequenceOptionIds: nextAiCatalogList,
            extraActionSummary: `Guardó nueva recreación IA desde ${shot.id}`,
            updatedBy: author,
          }),
        }).catch(() => {});

        if (assignToShot && nextSeq) {
          const curExtra = shotExtras[shot.id];
          void fetch(`/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/state`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              shotId: shot.id,
              addedCatalogIds: curExtra?.addedCatalogIds || [],
              excludedOptionIds: curExtra?.excludedOptionIds || [],
              sequenceOptionIds: nextSeq.slice(0, 3),
              extraActionSummary: `Recreó toma de video con IA en ${shot.id}`,
              updatedBy: author,
            }),
          }).catch(() => {});
        }
      } catch (err) {
        setAiStillNotice(
          err instanceof Error ? err.message : 'Error de conexión al recrear imagen con IA.'
        );
      } finally {
        setGeneratingAiStill(false);
        setGeneratingAiBeatIdx(null);
      }
    },
    [
      commentsByShot,
      generatingAiStill,
      getActiveSequence,
      getEffectiveEditorNote,
      getEffectiveShot,
      persistLocalCache,
      pushUndoSnapshot,
      reviewerName,
      shotExtras,
      shotStates,
      showToast,
    ]
  );

  const handleSaveUnifiedShotTexts = useCallback(
    (e: React.FormEvent, targetShot: StoryboardShot) => {
      e.preventDefault();
      const textPayload: ShotTextOverrideState = {
        title: draftTitle.trim() || targetShot.title,
        scriptLine: draftScript.trim() || targetShot.scriptLine,
        visualAction: draftVisualAction.trim() || targetShot.visualAction,
        locationName: draftLocationName.trim() || targetShot.locationName,
        catalogSectionId: draftCatalogSectionId.trim() || targetShot.catalogSectionId || '',
      };
      const cleanEditorNote = editorNoteDraft.trim();
      pushUndoSnapshot(targetShot.id, `Edición de ficha en ${targetShot.id}`);

      requireReviewerName(async (author) => {
        setSavingShotTexts(true);
        const now = new Date().toISOString();
        const nextOverridesMap: Record<string, ShotTextOverrideState> = {
          ...shotOverrides,
          [targetShot.id]: { ...textPayload, updatedBy: author, updatedAt: now },
        };
        const nextEditorMap: Record<string, EditorNote> = { ...editorNotesByShot };
        if (!cleanEditorNote) {
          delete nextEditorMap[targetShot.id];
        } else {
          nextEditorMap[targetShot.id] = {
            note: cleanEditorNote,
            updatedBy: author,
            updatedAt: now,
          };
        }

        setShotOverrides(nextOverridesMap);
        setEditorNotesByShot(nextEditorMap);
        persistLocalCache(shotStates, commentsByShot, nextEditorMap, undefined, undefined, nextOverridesMap);
        showToast(`Cambios guardados en ${targetShot.id} ✓`);

        try {
          const res = await fetch(
            `/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/state`,
            {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                shotId: targetShot.id,
                textOverrides: textPayload,
                editorNote: cleanEditorNote,
                updatedBy: author,
              }),
            }
          );
          if (res.ok) {
            const data = (await res.json()) as { logEntry?: ActivityEntry };
            if (data.logEntry) {
              setActivityLog((prev) => [data.logEntry!, ...prev]);
            }
            setSyncState('cloud');
          }
        } catch {
          setSyncState('local');
        } finally {
          setSavingShotTexts(false);
        }
      });
    },
    [
      commentsByShot,
      draftCatalogSectionId,
      draftLocationName,
      draftScript,
      draftTitle,
      draftVisualAction,
      editorNoteDraft,
      editorNotesByShot,
      persistLocalCache,
      pushUndoSnapshot,
      requireReviewerName,
      shotOverrides,
      shotStates,
      showToast,
    ]
  );

  // Auto-save any unsaved Ficha / Notas edits when closing Take Editor (clicking X, outside, Esc, or stepping ‹/›)
  const savePendingTextsIfDirty = useCallback(
    (targetShot: StoryboardShot | null) => {
      if (!targetShot) return;
      const eff = getEffectiveShot(targetShot);
      const savedNote = getEffectiveEditorNote(targetShot) || '';
      const nextTitle = draftTitle.trim() || targetShot.title;
      const nextScript = draftScript.trim() || targetShot.scriptLine;
      const nextAction = draftVisualAction.trim() || targetShot.visualAction;
      const nextLoc = draftLocationName.trim() || targetShot.locationName;
      const nextSecId = draftCatalogSectionId.trim() || targetShot.catalogSectionId || '';
      const nextNote = editorNoteDraft.trim();

      const isDirty =
        nextTitle !== eff.title ||
        nextScript !== eff.scriptLine ||
        nextAction !== eff.visualAction ||
        nextLoc !== eff.locationName ||
        nextSecId !== (eff.catalogSectionId || '') ||
        nextNote !== savedNote.trim();

      if (!isDirty) return;

      const author = reviewerName.trim() || 'David (MANGOAMARGO)';
      const now = new Date().toISOString();
      const textPayload: ShotTextOverrideState = {
        title: nextTitle,
        scriptLine: nextScript,
        visualAction: nextAction,
        locationName: nextLoc,
        catalogSectionId: nextSecId,
      };
      pushUndoSnapshot(targetShot.id, `Auto-guardado en ${targetShot.id}`);

      const nextOverridesMap: Record<string, ShotTextOverrideState> = {
        ...shotOverrides,
        [targetShot.id]: { ...textPayload, updatedBy: author, updatedAt: now },
      };
      const nextEditorMap: Record<string, EditorNote> = { ...editorNotesByShot };
      if (!nextNote) {
        delete nextEditorMap[targetShot.id];
      } else {
        nextEditorMap[targetShot.id] = { note: nextNote, updatedBy: author, updatedAt: now };
      }

      setShotOverrides(nextOverridesMap);
      setEditorNotesByShot(nextEditorMap);
      persistLocalCache(shotStates, commentsByShot, nextEditorMap, undefined, undefined, nextOverridesMap);
      showToast(`Cambios guardados automáticamente en ${targetShot.id} ✓`);

      fetch(`/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/state`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shotId: targetShot.id,
          textOverrides: textPayload,
          editorNote: nextNote,
          updatedBy: author,
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { logEntry?: ActivityEntry } | null) => {
          if (data?.logEntry) setActivityLog((prev) => [data.logEntry!, ...prev]);
          setSyncState('cloud');
        })
        .catch(() => setSyncState('local'));
    },
    [
      commentsByShot,
      draftCatalogSectionId,
      draftLocationName,
      draftScript,
      draftTitle,
      draftVisualAction,
      editorNoteDraft,
      editorNotesByShot,
      getEffectiveEditorNote,
      getEffectiveShot,
      persistLocalCache,
      pushUndoSnapshot,
      reviewerName,
      shotOverrides,
      shotStates,
      showToast,
    ]
  );

  const closeTakeEditor = useCallback(() => {
    if (catalogPickerShotId) {
      const current = STORYBOARD_SHOTS.find((s) => s.id === catalogPickerShotId) || null;
      savePendingTextsIfDirty(current);
    }
    setCatalogPickerShotId(null);
  }, [catalogPickerShotId, savePendingTextsIfDirty]);

  const handleAddStudioComment = useCallback(
    (e: React.FormEvent, targetShotId: string) => {
      e.preventDefault();
      if (!commentDraft.trim()) return;
      const text = commentDraft.trim();

      requireReviewerName(async (author) => {
        setSubmittingComment(true);
        try {
          const res = await fetch(
            `/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/state`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                shotId: targetShotId,
                authorName: author,
                body: text,
              }),
            }
          );
          let created: ShotComment = {
            id: `local-${Date.now()}`,
            shotId: targetShotId,
            authorName: author,
            body: text,
            createdAt: new Date().toISOString(),
          };
          if (res.ok) {
            const data = (await res.json()) as {
              comment?: ShotComment;
              logEntry?: ActivityEntry;
            };
            if (data.comment) created = data.comment;
            if (data.logEntry) {
              setActivityLog((prev) => [data.logEntry!, ...prev]);
            }
            setSyncState('cloud');
          }
          setCommentsByShot((prev) => {
            const list = [...(prev[targetShotId] || []), created];
            const next = { ...prev, [targetShotId]: list };
            persistLocalCache(shotStates, next);
            return next;
          });
          setCommentDraft('');
          showToast('Comentario guardado');
        } catch {
          setSyncState('local');
        } finally {
          setSubmittingComment(false);
        }
      });
    },
    [commentDraft, persistLocalCache, requireReviewerName, shotStates, showToast]
  );

  // Auto-scroll to the active Toma's suggested location inside the full Catalog Pop-up when opened
  useEffect(() => {
    if (!catalogPickerShotId) return;
    const shot = STORYBOARD_SHOTS.find((s) => s.id === catalogPickerShotId);
    const targetSecId = shot?.catalogSectionId;
    if (!targetSecId) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`picker-sec-${targetSecId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [catalogPickerShotId]);

  const jumpToPickerSection = useCallback((secId: string) => {
    setPickerJumpSectionId(secId);
    if (!secId) {
      pickerScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    requestAnimationFrame(() => {
      const el = document.getElementById(`picker-sec-${secId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }, []);

  const handleReorderSequence = useCallback(
    (shot: StoryboardShot, fromIdx: number, toIdx: number) => {
      if (fromIdx === toIdx) return;
      const { activePlanos } = getActiveSequence(shot);
      const ids = activePlanos.map((o) => o.id);
      if (fromIdx < 0 || fromIdx >= ids.length || toIdx < 0 || toIdx >= ids.length) return;
      const [moved] = ids.splice(fromIdx, 1);
      ids.splice(toIdx, 0, moved);
      const movedOpt = activePlanos[fromIdx];
      saveShotSequence(
        shot,
        ids,
        `Reordenó planos en ${shot.id}: movió "${movedOpt?.label || moved}" al Plano ${toIdx + 1}`,
        `${shot.id}: movido al Plano ${toIdx + 1}`
      );
    },
    [getActiveSequence, saveShotSequence]
  );

  const handleRemoveFromSequence = useCallback(
    (shot: StoryboardShot, optId: string) => {
      const { activePlanos } = getActiveSequence(shot);
      if (activePlanos.length <= 1) return;
      const remaining = activePlanos.map((o) => o.id).filter((id) => id !== optId);
      const firstIdx = getEffectiveOptions(shot).findIndex((o) => o.id === remaining[0]);
      saveShotSequence(
        shot,
        remaining,
        `Quitó un plano en ${shot.id} (${remaining.length} ${remaining.length === 1 ? 'plano' : 'planos'})`,
        `${shot.id}: ${remaining.length} ${remaining.length === 1 ? 'plano activo' : 'planos en secuencia'}`,
        firstIdx >= 0 ? firstIdx : 0
      );
    },
    [getActiveSequence, getEffectiveOptions, saveShotSequence]
  );

  const handleAddToSequence = useCallback(
    (shot: StoryboardShot, opt: EffectiveShotOption) => {
      const { activePlanos } = getActiveSequence(shot);
      const curIds = activePlanos.map((o) => o.id);
      if (curIds.includes(opt.id)) return;
      if (curIds.length >= 3) {
        showToast('Máximo 3 planos por toma · quita uno con × para agregar otro');
        return;
      }
      const nextIds = [...curIds, opt.id];
      saveShotSequence(
        shot,
        nextIds,
        `Agregó "${opt.label}" como Plano ${nextIds.length} en ${shot.id}`,
        `${opt.label} agregada como Plano ${nextIds.length}`
      );
    },
    [getActiveSequence, saveShotSequence, showToast]
  );

  const handleOptionPillClick = useCallback(
    (shot: StoryboardShot, opt: EffectiveShotOption) => {
      const { activePlanos } = getActiveSequence(shot);
      const curIds = activePlanos.map((o) => o.id);
      if (curIds.includes(opt.id)) {
        if (curIds.length > 1) handleRemoveFromSequence(shot, opt.id);
      } else {
        handleAddToSequence(shot, opt);
      }
    },
    [getActiveSequence, handleAddToSequence, handleRemoveFromSequence]
  );

  const handlePickCatalogPhoto = useCallback(
    (shot: StoryboardShot, catalogId: number, targetSlotIdx?: number) => {
      const found = CATALOG_SHOT_INDEX.get(catalogId);
      if (!found) return;
      pushUndoSnapshot(shot.id, `Cambio de plano #${catalogId} en ${shot.id}`);

      requireReviewerName(async (author) => {
        const now = new Date().toISOString();
        const curExtra = shotExtras[shot.id] || {
          addedCatalogIds: [],
          excludedOptionIds: [],
          sequenceOptionIds: null,
          updatedBy: author,
          updatedAt: now,
        };

        const existingOpts = getEffectiveOptions(shot);
        const existingIdx = existingOpts.findIndex((o) => o.catalogId === catalogId);

        let nextAdded = curExtra.addedCatalogIds;
        let nextExcluded = curExtra.excludedOptionIds;
        let pickedOptId = `custom-${catalogId}`;
        let targetIdx = existingIdx;

        if (existingIdx >= 0) {
          pickedOptId = existingOpts[existingIdx].id;
          nextExcluded = nextExcluded.filter((id) => id !== pickedOptId);
        } else {
          nextAdded = [...curExtra.addedCatalogIds, catalogId];
          targetIdx = existingOpts.length;
        }

        // Always-on Sequence: support dropping directly into Slot 1, 2, or 3 OR clicking to fill first empty slot / append
        const curSeqIds = getEditorSlots(shot).map((o) => (o ? o.id : EMPTY_PLANO_ID));
        let nextSeqIds: string[];

        if (typeof targetSlotIdx === 'number' && targetSlotIdx >= 0 && targetSlotIdx < 3) {
          if (targetSlotIdx < curSeqIds.length) {
            const copy = [...curSeqIds];
            const prevPos = copy.indexOf(pickedOptId);
            if (prevPos >= 0 && prevPos !== targetSlotIdx) {
              copy[prevPos] = copy[targetSlotIdx];
              copy[targetSlotIdx] = pickedOptId;
            } else {
              copy[targetSlotIdx] = pickedOptId;
            }
            nextSeqIds = copy.slice(0, 3);
          } else {
            const filtered = curSeqIds.filter((id) => id !== pickedOptId);
            nextSeqIds = [...filtered, pickedOptId].slice(0, 3);
          }
        } else if (curSeqIds.includes(pickedOptId)) {
          nextSeqIds = curSeqIds;
        } else {
          const firstEmpty = curSeqIds.indexOf(EMPTY_PLANO_ID);
          if (firstEmpty >= 0) {
            const copy = [...curSeqIds];
            copy[firstEmpty] = pickedOptId;
            nextSeqIds = copy.slice(0, 3);
          } else if (curSeqIds.length < 3) {
            nextSeqIds = [...curSeqIds, pickedOptId];
          } else {
            nextSeqIds = [curSeqIds[0], curSeqIds[1], pickedOptId];
          }
        }

        const nextExtrasMap = {
          ...shotExtras,
          [shot.id]: {
            addedCatalogIds: nextAdded,
            excludedOptionIds: nextExcluded,
            sequenceOptionIds: nextSeqIds,
            updatedBy: author,
            updatedAt: now,
          },
        };
        setShotExtras(nextExtrasMap);

        const curSt = shotStates[shot.id] || {
          selectedOptionIdx: 0,
          approvalStatus: 'pending' as ApprovalStatus,
          updatedBy: author,
          updatedAt: now,
        };
        const nextShotStatesMap = {
          ...shotStates,
          [shot.id]: {
            ...curSt,
            selectedOptionIdx: targetIdx,
            updatedBy: author,
            updatedAt: now,
          },
        };
        setShotStates(nextShotStatesMap);
        persistLocalCache(nextShotStatesMap, commentsByShot, undefined, undefined, nextExtrasMap);

        const slotNum = Math.max(1, nextSeqIds.indexOf(pickedOptId) + 1);
        showToast(`#${catalogId} asignada al Plano ${slotNum} de ${shot.id}`);

        try {
          const res = await fetch(
            `/api/storyboards/${encodeURIComponent(STORYBOARD_META.slug)}/state`,
            {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                shotId: shot.id,
                addedCatalogIds: nextAdded,
                excludedOptionIds: nextExcluded,
                sequenceOptionIds: nextSeqIds,
                selectedOptionIdx: targetIdx,
                extraActionSummary: `Asignó foto #${catalogId} (${found.locTitle}) al Plano ${slotNum} de ${shot.id}`,
                updatedBy: author,
              }),
            }
          );
          if (res.ok) {
            const data = (await res.json()) as { logEntry?: ActivityEntry };
            if (data.logEntry) {
              setActivityLog((prev) => [data.logEntry!, ...prev]);
            }
            setSyncState('cloud');
          }
        } catch {
          setSyncState('local');
        }
      });
    },
    [
      commentsByShot,
      getActiveSequence,
      getEditorSlots,
      getEffectiveOptions,
      persistLocalCache,
      pushUndoSnapshot,
      requireReviewerName,
      shotExtras,
      shotStates,
      showToast,
    ]
  );

  // Global map of every Catalog #ID currently used in ANY Toma of the Storyboard (e.g. 141 -> ['T11', 'T20'])
  const catalogUsageMap = useMemo(() => {
    const map = new Map<number, string[]>();
    for (const s of STORYBOARD_SHOTS) {
      const { activePlanos } = getActiveSequence(s);
      for (const p of activePlanos) {
        if (!p.catalogId) continue;
        const list = map.get(p.catalogId) || [];
        if (!list.includes(s.id)) {
          list.push(s.id);
          map.set(p.catalogId, list);
        }
      }
    }
    return map;
  }, [getActiveSequence]);

  // Accurate viewport-area Scene tracker: always selects whichever Scene occupies the MOST screen height
  useEffect(() => {
    if (viewMode !== 'storyboard') {
      setVisibleSceneId(null);
      return;
    }

    let rafId: number | null = null;

    const computeDominantScene = () => {
      rafId = null;
      if (window.scrollY < 240) {
        setVisibleSceneId(null);
        return;
      }

      const els = Array.from(document.querySelectorAll<HTMLElement>('[data-scene-section]'));
      if (els.length === 0) {
        setVisibleSceneId(null);
        return;
      }

      const headerH = 72;
      const vh = window.innerHeight;
      let bestId: string | null = null;
      let bestVisiblePx = 0;

      for (const el of els) {
        const rect = el.getBoundingClientRect();
        const visibleTop = Math.max(rect.top, headerH);
        const visibleBottom = Math.min(rect.bottom, vh);
        const visiblePx = Math.max(0, visibleBottom - visibleTop);
        if (visiblePx > bestVisiblePx) {
          bestVisiblePx = visiblePx;
          bestId = el.getAttribute('data-scene-section');
        }
      }

      setVisibleSceneId(bestVisiblePx > 40 ? bestId : null);
    };

    const scheduleCompute = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(computeDominantScene);
    };

    computeDominantScene();
    window.addEventListener('scroll', scheduleCompute, { passive: true });
    window.addEventListener('resize', scheduleCompute, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleCompute);
      window.removeEventListener('resize', scheduleCompute);
    };
  }, [viewMode, activeScene, activeSource, activePillar, onlyFeedbackShots]);

  const scrollToScene = useCallback((sceneId: string) => {
    setActiveScene('ALL');
    setViewMode('storyboard');
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(`[data-scene-section="${sceneId}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }, []);

  const filteredShots = useMemo(() => {
    const allowedScenesByPillar =
      activePillar === 'ALL'
        ? null
        : new Set(
            STORYBOARD_SCENES.filter((sc) => sc.messagePillars.includes(activePillar)).map(
              (sc) => sc.id
            )
          );
    return STORYBOARD_SHOTS.filter((s) => {
      if (activeSource !== 'ALL' && s.visualRole !== activeSource) return false;
      if (activeScene !== 'ALL' && s.sceneId !== activeScene) return false;
      if (allowedScenesByPillar && !allowedScenesByPillar.has(s.sceneId)) return false;
      if (onlyFeedbackShots) {
        const hasChanges = shotStates[s.id]?.approvalStatus === 'changes';
        const hasComments = (commentsByShot[s.id] || []).length > 0;
        if (!hasChanges && !hasComments) return false;
      }
      return true;
    });
  }, [activeSource, activeScene, activePillar, onlyFeedbackShots, shotStates, commentsByShot]);

  const feedbackShotCount = useMemo(() => {
    return STORYBOARD_SHOTS.filter(
      (s) =>
        shotStates[s.id]?.approvalStatus === 'changes' || (commentsByShot[s.id] || []).length > 0
    ).length;
  }, [shotStates, commentsByShot]);

  const lightboxItems = useMemo(() => {
    return filteredShots.map((shot) => {
      const { option } = getActiveOption(shot);
      return { shot, option };
    });
  }, [filteredShots, getActiveOption]);

  useEffect(() => {
    if (!scriptPreviewShotId) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'Escape') {
        setScriptPreviewShotId(null);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const idx = STORYBOARD_SHOTS.findIndex((s) => s.id === scriptPreviewShotId);
        if (idx >= 0) {
          const nextId = STORYBOARD_SHOTS[(idx + 1) % STORYBOARD_SHOTS.length].id;
          navigatePreviewShot(nextId, 'next');
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const idx = STORYBOARD_SHOTS.findIndex((s) => s.id === scriptPreviewShotId);
        if (idx >= 0) {
          const prevId =
            STORYBOARD_SHOTS[(idx - 1 + STORYBOARD_SHOTS.length) % STORYBOARD_SHOTS.length].id;
          navigatePreviewShot(prevId, 'prev');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [scriptPreviewShotId, navigatePreviewShot]);

  useEffect(() => {
    if (!activeCommentShotId && !prepGuideOpen && !pdfMenuOpen && !catalogPickerShotId && !pillarsOpen && !roleMenuOpen && !sceneMenuOpen && !scriptPreviewShotId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (catalogPickerShotId) {
          closeTakeEditor();
        }
        setActiveCommentShotId(null);
        setPrepGuideOpen(false);
        setPdfMenuOpen(false);
        setPillarsOpen(false);
        setRoleMenuOpen(false);
        setSceneMenuOpen(false);
        setScriptPreviewShotId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeCommentShotId, prepGuideOpen, pdfMenuOpen, catalogPickerShotId, closeTakeEditor, pillarsOpen, roleMenuOpen, sceneMenuOpen, scriptPreviewShotId]);

  // Global Ctrl+Z / Cmd+Z shortcut for multi-step Undo (never interferes with native text input undo)
  useEffect(() => {
    const onUndoKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      if (e.key.toLowerCase() !== 'z') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (undoStack.length > 0) {
        e.preventDefault();
        handleUndoStep();
      }
    };
    window.addEventListener('keydown', onUndoKey);
    return () => window.removeEventListener('keydown', onUndoKey);
  }, [undoStack.length, handleUndoStep]);

  useEffect(() => {
    if (!pdfMenuOpen && !pillarsOpen && !roleMenuOpen && !sceneMenuOpen) return;
    const closeAllMenus = () => {
      setPdfMenuOpen(false);
      setPillarsOpen(false);
      setRoleMenuOpen(false);
      setSceneMenuOpen(false);
    };
    window.addEventListener('click', closeAllMenus);
    return () => window.removeEventListener('click', closeAllMenus);
  }, [pdfMenuOpen, pillarsOpen, roleMenuOpen, sceneMenuOpen]);

  useEffect(() => {
    const onAfterPrint = () => setPrintTarget(null);
    window.addEventListener('afterprint', onAfterPrint);
    return () => window.removeEventListener('afterprint', onAfterPrint);
  }, []);

  const triggerPdf = useCallback((target: PrintTarget) => {
    setPdfMenuOpen(false);
    setPrintTarget(target);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
  }, []);

  const pillarCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: STORYBOARD_SCENES.length };
    STORYBOARD_SCENES.forEach((sc) => {
      sc.messagePillars.forEach((p) => {
        counts[p] = (counts[p] || 0) + 1;
      });
    });
    return counts;
  }, []);

  const copyPrepGuideText = () => {
    const lines: string[] = [
      '*GUÍA DE PREPARACIÓN Y CONSIDERACIONES DE RODAJE — 75 AÑOS ZINC NACIONAL*',
      '_Documento privado de uso exclusivo de MANGOAMARGO y Zinc Nacional._',
      '',
    ];
    PREP_GUIDE_SECTIONS.forEach((sec) => {
      lines.push(`*${sec.title}*`);
      sec.items.forEach((it) => {
        const waFormatted = it.replace(/\*\*([^*]+)\*\*/g, '*$1*');
        lines.push(`• ${waFormatted}`);
      });
      lines.push('');
    });
    navigator.clipboard
      .writeText(lines.join('\n'))
      .then(() => showToast('Guía de rodaje copiada para WhatsApp / correo'))
      .catch(() => showToast('No se pudo copiar automáticamente'));
  };

  const approvalStats = useMemo(() => {
    let approved = 0;
    let changes = 0;
    let totalComments = 0;
    STORYBOARD_SHOTS.forEach((s) => {
      const st = shotStates[s.id]?.approvalStatus;
      if (st === 'approved') approved++;
      if (st === 'changes') changes++;
      totalComments += (commentsByShot[s.id] || []).length;
    });
    totalComments += (commentsByShot['__GLOBAL__'] || []).length;
    return { approved, changes, total: STORYBOARD_SHOTS.length, totalComments };
  }, [shotStates, commentsByShot]);

  const sourceCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: STORYBOARD_SHOTS.length };
    STORYBOARD_SHOTS.forEach((s) => {
      counts[s.visualRole] = (counts[s.visualRole] || 0) + 1;
    });
    return counts;
  }, []);

  const exportStyledExcel = async () => {
    if (exportingXlsx) return;
    setExportingXlsx(true);
    showToast('Generando Excel (.xlsx) con imágenes y formato...');
    try {
      const payload = STORYBOARD_SHOTS.map((rawShot) => {
        const s = getEffectiveShot(rawShot);
        const { activePlanos } = getActiveSequence(rawShot);
        const st = shotStates[s.id]?.approvalStatus || 'pending';
        const cmts = (commentsByShot[s.id] || [])
          .map((c) => `${c.authorName}: ${c.body}`)
          .join('\n');
        return {
          shot: s,
          activePlanos,
          editorNote: getEffectiveEditorNote(rawShot),
          approvalStatus: st,
          commentsText: cmts,
        };
      });
      await exportStyledEscaletaXlsx(payload);
      showToast('Excel (.xlsx) descargado con diseño e imágenes ✓');
    } catch (err) {
      console.error('[exportStyledExcel]', err);
      showToast('Error al generar Excel; intenta nuevamente');
    } finally {
      setExportingXlsx(false);
    }
  };

  const currentLb = lightboxIdx !== null ? lightboxItems[lightboxIdx] : null;
  const activePrintDoc: PrintTarget = printTarget ?? (viewMode === 'guion' ? 'storyboard' : viewMode);
  const globalState = shotStates['__GLOBAL__'];
  const globalComments = commentsByShot['__GLOBAL__'] || [];
  const activeDrawerShot =
    activeCommentShotId && activeCommentShotId !== '__GLOBAL__'
      ? STORYBOARD_SHOTS.find((s) => s.id === activeCommentShotId) || null
      : null;
  const activePickerShot = catalogPickerShotId
    ? STORYBOARD_SHOTS.find((s) => s.id === catalogPickerShotId) || null
    : null;
  const activeScrollScene = visibleSceneId
    ? STORYBOARD_SCENES.find((sc) => sc.id === visibleSceneId) || null
    : null;
  const activeScrollTheme = activeScrollScene ? SCENE_THEMES[activeScrollScene.theme] : null;

  return (
    <div className="min-h-screen bg-[#08090E] text-white print:min-h-0 print:bg-white print:text-zinc-900">
      {/* ==================== INTERACTIVE SCREEN APP ==================== */}
      <div className="print:hidden">
      <MangoSplash
        clientName={STORYBOARD_META.clientName}
        clientLogoSrc={STORYBOARD_META.clientLogo}
        subtitle="75 Años · Escaleta y Storyboard Visual"
      />

      {/* Floating feedback toast */}
      {toast && (
        <div className="animate-mango-toast fixed bottom-5 right-5 z-50 rounded-xl border border-[#FFC557]/35 bg-[#121521]/95 px-4 py-2.5 text-xs font-medium text-[#FFE09A] shadow-2xl backdrop-blur print:hidden">
          {toast}
        </div>
      )}

      {/* Top sticky navigation bar — fluidly animates to match active Scene color on scroll */}
      <header
        className={`sticky top-0 z-40 border-b bg-gradient-to-r backdrop-blur-xl transition-all duration-700 ease-out print:hidden ${
          activeScrollTheme
            ? `${activeScrollTheme.stickyBg} ${activeScrollTheme.stickyBorder} shadow-lg shadow-black/40`
            : 'from-[#08090E]/92 via-[#08090E]/90 to-[#08090E]/92 border-white/10'
        }`}
      >
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2.5 sm:px-6 sm:py-3">
          <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-start sm:gap-3.5">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={STORYBOARD_META.agencyLogo}
                alt="MANGOAMARGO"
                className="h-2.5 w-auto shrink-0 sm:h-4"
              />
              <span className="h-3.5 w-px shrink-0 bg-white/20 sm:h-4" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={STORYBOARD_META.clientLogo}
                alt="Zinc Nacional"
                className="h-3.5 w-auto shrink-0 sm:h-5"
              />
            </div>

            {/* Always-available Scene Selector + Fluidly Morphing Active Scene Badge */}
            <div className="relative flex shrink-0 items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
              <span className="hidden h-4 w-px shrink-0 bg-white/20 sm:inline-block" />
              <button
                type="button"
                onClick={() => {
                  setSceneMenuOpen((v) => !v);
                  setPdfMenuOpen(false);
                  setPillarsOpen(false);
                  setRoleMenuOpen(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em] transition-all duration-300 active:scale-[0.97] cursor-pointer ${
                  activeScrollScene && activeScrollTheme
                    ? `${activeScrollTheme.badgeBg} shadow-sm`
                    : activeScene !== 'ALL'
                      ? 'bg-[#FFC557] text-[#111428] shadow-sm'
                      : 'border border-white/14 bg-white/[0.05] text-zinc-200 hover:border-white/30 hover:text-white'
                }`}
                title="Ir directo a cualquier escena o filtrar por escena"
              >
                <span>
                  {activeScrollScene
                    ? activeScrollScene.number
                    : activeScene !== 'ALL'
                      ? STORYBOARD_SCENES.find((sc) => sc.id === activeScene)?.number || 'Escena'
                      : 'Escenas'}
                </span>
                <ChevronDown
                  className={`h-3 w-3 transition-transform duration-200 ${
                    sceneMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {activeScrollScene && (
                <div className="hidden items-center gap-1 pl-0.5 xl:flex">
                  {STORYBOARD_SCENES.map((sc, i) => {
                    const isCur = sc.id === activeScrollScene.id;
                    const scTh = SCENE_THEMES[sc.theme];
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => scrollToScene(sc.id)}
                        title={`${sc.number}: ${sc.chapterName} (${sc.shotsRange})`}
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold transition-all duration-300 active:scale-95 cursor-pointer ${
                          isCur
                            ? `${scTh.badgeBg} scale-105 shadow`
                            : 'bg-white/[0.06] text-zinc-400 hover:bg-white/15 hover:text-white'
                        }`}
                      >
                        E{i + 1}
                      </button>
                    );
                  })}
                </div>
              )}

              {sceneMenuOpen && (
                <div className="animate-mango-pop absolute top-full left-0 z-50 mt-2 w-72 overflow-hidden rounded-xl border border-white/15 bg-[#111522]/98 p-1.5 shadow-2xl backdrop-blur-xl">
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Ir a una escena
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveScene('ALL');
                      setSceneMenuOpen(false);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                      activeScene === 'ALL'
                        ? 'bg-white/12 font-semibold text-white'
                        : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <span>Todas las escenas (6)</span>
                    <span className="font-mono text-[10px] text-zinc-400">T01–T26</span>
                  </button>
                  <div className="my-1 border-t border-white/10" />
                  {STORYBOARD_SCENES.map((sc) => {
                    const scTh = SCENE_THEMES[sc.theme];
                    const isCur = activeScrollScene?.id === sc.id || activeScene === sc.id;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => {
                          setSceneMenuOpen(false);
                          scrollToScene(sc.id);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                          isCur
                            ? 'bg-white/10 font-semibold text-white'
                            : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-bold ${scTh.badgeBg}`}
                          >
                            {sc.number.replace('Escena ', 'E')}
                          </span>
                          <span className="truncate">{sc.chapterName}</span>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] text-zinc-400">
                          {sc.shotsRange}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {!activeScrollScene && (
              <div className="hidden items-center gap-1.5 lg:inline-flex">
                <span className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
                  <Lock className="h-3 w-3 text-[#FFC557]" />
                  <span>App de Uso Privado</span>
                </span>
                <span
                  title="Versión de la plataforma MANGOAMARGO"
                  className="inline-flex items-center rounded-full border border-white/12 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-400"
                >
                  App {STORYBOARD_META.appVersion}
                </span>
              </div>
            )}
          </div>

          <div className="flex w-full items-center justify-between gap-1.5 sm:ml-auto sm:w-auto sm:justify-end sm:gap-2">
            {/* Active User Indicator */}
            <button
              type="button"
              onClick={() => {
                setGuestMode(false);
                setNameDraft('');
                setPendingAction(null);
                setNameModalOpen(true);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition active:scale-[0.97] sm:px-2.5 sm:text-xs cursor-pointer ${
                reviewerName
                  ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-100 hover:border-emerald-400/60'
                  : 'border-white/15 bg-white/[0.05] text-zinc-300 hover:border-[#FFC557]/50 hover:text-white'
              }`}
              title="Cambiar perfil activo (Sara / David / Invitado)"
            >
              <User className="h-3.5 w-3.5 text-[#FFC557]" />
              <span className="max-w-[72px] truncate sm:max-w-none">
                {reviewerName ? reviewerName.split(' (')[0] : 'Usuario'}
              </span>
            </button>

            {/* Audit History — ONLY visible when cryptographically verified as David (Studio Admin) */}
            {isVerifiedAdmin && reviewerName.startsWith('David') && (
              <button
                type="button"
                onClick={() => setHistoryOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/[0.04] px-2 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:border-white/25 hover:bg-white/[0.08] active:scale-[0.97] sm:gap-1.5 sm:px-2.5 sm:text-xs cursor-pointer"
                title="Ver bitácora completa de cambios en texto (solo visible para David)"
              >
                <History className="h-3.5 w-3.5 text-sky-300" />
                <span className="hidden md:inline">Historial</span>
                {activityLog.length > 0 && (
                  <span className="rounded-full bg-white/10 px-1.5 py-0.2 text-[10px] text-zinc-200">
                    {activityLog.length}
                  </span>
                )}
              </button>
            )}

            <span className="hidden h-4 w-px bg-white/12 sm:inline-block" />

            <button
              type="button"
              onClick={() => setPrepGuideOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#FFC557]/35 bg-[#FFC557]/10 px-2.5 py-1.5 text-[11px] font-medium text-[#FFE09A] transition hover:border-[#FFC557]/60 hover:bg-[#FFC557]/20 active:scale-[0.97] sm:gap-1.5 sm:px-3 sm:text-xs cursor-pointer"
            >
              <ClipboardCheck className="h-3.5 w-3.5 text-[#FFC557]" />
              <span className="sm:hidden">Guía</span>
              <span className="hidden sm:inline">Guía de Rodaje</span>
            </button>

            <Link
              href={STORYBOARD_META.catalogHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-2 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:border-white/25 hover:bg-white/[0.08] active:scale-[0.97] sm:px-3 sm:text-xs"
              title="Abrir Catálogo de Locaciones en una pestaña nueva"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#FFC557]" />
              <span className="hidden sm:inline">Catálogo</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                const url = `${window.location.origin}${window.location.pathname}`;
                navigator.clipboard
                  ?.writeText(url)
                  .then(() => showToast('Enlace del storyboard copiado'))
                  .catch(() => showToast('Copia la URL desde tu navegador'));
              }}
              className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-zinc-300 transition hover:border-white/25 hover:bg-white/[0.08] hover:text-[#FFC557] active:scale-[0.97] cursor-pointer shrink-0"
              title="Copiar enlace del storyboard"
              aria-label="Copiar enlace del storyboard"
            >
              <Link2 className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={triggerGlobalFullscreen}
              className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-zinc-300 transition hover:border-[#FFC557]/60 hover:bg-white/[0.08] hover:text-[#FFC557] active:scale-[0.97] cursor-pointer shrink-0"
              title="Ver en pantalla completa"
              aria-label="Ver en pantalla completa"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>

            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => {
                  setPdfMenuOpen((v) => !v);
                  setSceneMenuOpen(false);
                  setRoleMenuOpen(false);
                  setPillarsOpen(false);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#FF6F57] to-[#FFC557] px-2.5 py-1.5 text-[11px] font-semibold text-[#111428] shadow-lg shadow-[#FF6F57]/20 transition hover:brightness-105 active:scale-[0.97] sm:gap-1.5 sm:px-3.5 sm:text-xs cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Descargar</span>
                <ChevronDown className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </button>

              {pdfMenuOpen && (
                <div className="animate-mango-pop absolute right-0 mt-2 w-72 overflow-hidden rounded-xl border border-white/15 bg-[#121521] p-1.5 shadow-2xl">
                  <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    PDFs independientes · Formato horizontal
                  </div>
                  <button
                    type="button"
                    onClick={() => triggerPdf('storyboard')}
                    className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-zinc-200 transition hover:bg-white/[0.08] hover:text-white"
                  >
                    <Layers className="mt-0.5 h-4 w-4 shrink-0 text-[#FFC557]" />
                    <div>
                      <div className="font-semibold">Storyboard visual (PDF)</div>
                      <div className="text-[11px] text-zinc-400">
                        Solo las 6 escenas y {STORYBOARD_SHOTS.length} tomas con planos elegidos
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPdfMenuOpen(false);
                      void exportStyledExcel();
                    }}
                    className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-emerald-200 transition hover:bg-emerald-500/15 hover:text-white cursor-pointer"
                  >
                    <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <div>
                      <div className="font-semibold">Escaleta con formato e imágenes (Excel .xlsx)</div>
                      <div className="text-[11px] text-zinc-400">
                        Abre con diseño y fotos en Excel o Google Sheets
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerPdf('escaleta')}
                    className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-zinc-200 transition hover:bg-white/[0.08] hover:text-white"
                  >
                    <Table2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                    <div>
                      <div className="font-semibold">Escaleta en tabla (PDF)</div>
                      <div className="text-[11px] text-zinc-400">
                        Tabla horizontal completa con miniaturas y guion
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerPdf('rodaje')}
                    className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-zinc-200 transition hover:bg-white/[0.08] hover:text-white"
                  >
                    <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <div>
                      <div className="font-semibold">Plan de rodaje 4+1 días (PDF)</div>
                      <div className="text-[11px] text-zinc-400">
                        Agenda por áreas + checklist de validaciones
                      </div>
                    </div>
                  </button>
                  <div className="my-1 border-t border-white/10" />
                  <button
                    type="button"
                    onClick={() => triggerPdf('guia')}
                    className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-[#FFE09A] transition hover:bg-[#FFC557]/15"
                  >
                    <ClipboardCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#FFC557]" />
                    <div>
                      <div className="font-semibold">Guía de rodaje para planta (PDF)</div>
                      <div className="text-[11px] text-zinc-400">
                        Documento independiente para gerentes y personal
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Hero Banner — Clean, Uncluttered Editorial Header */}
      <section className="relative overflow-hidden border-b border-white/10 print:border-zinc-200">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-22 print:hidden"
          style={{
            backgroundImage: `url('/storyboard/zinc-nacional-75/sb_06_packshot_75anos.jpg')`,
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#08090E]/75 via-[#08090E]/90 to-[#08090E] print:hidden" />

        <div className="relative mx-auto max-w-[1600px] px-4 py-8 sm:px-6 sm:py-10 print:py-4">
          {/* Clean Kicker + Date (App version lives cleanly next to App de Uso Privado, NOT here) */}
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#FFC557] print:text-amber-700">
              {STORYBOARD_META.kickerLabel}
            </span>
            <span className="text-white/25 print:text-zinc-400">·</span>
            <span className="text-xs text-zinc-400 print:text-zinc-600">
              {STORYBOARD_META.dateLabel}
            </span>
          </div>

          {/* Editorial H1: Project Name as Hero Protagonist */}
          <h1 className="mt-2.5 max-w-4xl text-3xl font-bold tracking-tight text-white sm:text-5xl print:text-3xl print:text-zinc-900">
            <span className="bg-gradient-to-r from-white via-white to-[#FFE09A] bg-clip-text text-transparent print:text-zinc-900">
              {STORYBOARD_META.heroMainTitle}
            </span>
          </h1>
          <p className="mt-1 text-sm font-medium text-zinc-400 sm:text-base print:text-zinc-600">
            {STORYBOARD_META.heroSubtitle}
          </p>

          {/* Sinopsis block */}
          <div className="mt-4 max-w-3xl">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#FFC557] print:text-amber-700">
              {STORYBOARD_META.synopsisTitle}
            </div>
            <p className="mt-1 text-sm leading-relaxed text-zinc-300 print:text-zinc-700">
              {STORYBOARD_META.synopsisBody}
            </p>
          </div>

          {/* Key metrics bar */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:max-w-4xl">
            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 print:border-zinc-200 print:bg-zinc-50">
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 print:text-zinc-500">
                <Clock className="h-3.5 w-3.5 text-[#FFC557]" />
                <span>Duración estimada</span>
              </div>
              <div className="mt-0.5 text-base font-semibold text-white print:text-zinc-900">
                {STORYBOARD_META.estimatedDuration}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 print:border-zinc-200 print:bg-zinc-50">
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 print:text-zinc-500">
                <Film className="h-3.5 w-3.5 text-[#FF6F57]" />
                <span>Estructura</span>
              </div>
              <div className="mt-0.5 text-base font-semibold text-white print:text-zinc-900">
                6 Escenas · {STORYBOARD_SHOTS.length} Tomas
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 print:border-zinc-200 print:bg-zinc-50">
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 print:text-zinc-500">
                <Mic className="h-3.5 w-3.5 text-emerald-400" />
                <span>Balance Narrativo Real</span>
              </div>
              <div className="mt-0.5 text-base font-semibold text-white print:text-zinc-900">
                {STORYBOARD_META.balanceLabel}
              </div>
              <div className="text-[10px] text-zinc-400 print:text-zinc-500">
                {STORYBOARD_META.balanceSublabel}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 print:border-zinc-200 print:bg-zinc-50">
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 print:text-zinc-500">
                <CalendarDays className="h-3.5 w-3.5 text-sky-400" />
                <span>Formato Master</span>
              </div>
              <div className="mt-0.5 text-base font-semibold text-white print:text-zinc-900">
                {STORYBOARD_META.formatLabel}
              </div>
              <div className="text-[10px] text-zinc-400 print:text-zinc-500">
                4 días base + 1 día respaldo
              </div>
            </div>
          </div>

          {/* ELEVATED CENTERED PRIMARY NAVIGATION — Always 1 crisp balanced row on mobile & desktop */}
          <div className="mt-7 flex justify-center print:hidden">
            <nav
              aria-label="Secciones principales"
              className="grid w-full grid-cols-4 gap-1 rounded-2xl border border-white/15 bg-[#0E111C]/90 p-1 shadow-2xl backdrop-blur-xl sm:inline-flex sm:w-auto sm:p-1.5"
            >
              <button
                type="button"
                onClick={() => setViewMode('guion')}
                className={`inline-flex flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-[11px] font-semibold transition active:scale-[0.97] sm:flex-row sm:gap-2 sm:px-5 sm:text-sm cursor-pointer ${
                  viewMode === 'guion'
                    ? 'bg-gradient-to-r from-[#FF6F57] to-[#FFC557] text-[#111428] shadow-lg'
                    : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <FileText className="h-4 w-4 shrink-0" />
                <span>Guion</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('storyboard')}
                className={`inline-flex flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-[11px] font-semibold transition active:scale-[0.97] sm:flex-row sm:gap-2 sm:px-5 sm:text-sm cursor-pointer ${
                  viewMode === 'storyboard'
                    ? 'bg-gradient-to-r from-[#FF6F57] to-[#FFC557] text-[#111428] shadow-lg'
                    : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <Layers className="h-4 w-4 shrink-0" />
                <span>Storyboard</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('escaleta')}
                className={`inline-flex flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-[11px] font-semibold transition active:scale-[0.97] sm:flex-row sm:gap-2 sm:px-5 sm:text-sm cursor-pointer ${
                  viewMode === 'escaleta'
                    ? 'bg-gradient-to-r from-[#FF6F57] to-[#FFC557] text-[#111428] shadow-lg'
                    : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <Table2 className="h-4 w-4 shrink-0" />
                <span>Escaleta</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('rodaje')}
                className={`inline-flex flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-[11px] font-semibold transition active:scale-[0.97] sm:flex-row sm:gap-2 sm:px-5 sm:text-sm cursor-pointer ${
                  viewMode === 'rodaje'
                    ? 'bg-gradient-to-r from-[#FF6F57] to-[#FFC557] text-[#111428] shadow-lg'
                    : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <CalendarDays className="h-4 w-4 shrink-0" />
                <span className="sm:hidden">Rodaje</span>
                <span className="hidden sm:inline">Plan de Rodaje</span>
              </button>
            </nav>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main key={viewMode} className="animate-mango-tab mx-auto max-w-[1600px] px-4 py-7 sm:px-6 print:py-4">
        {/* SEPARATE SECONDARY FILTER BAR (only shown in Storyboard & Escaleta — visually below main nav!) */}
        {(viewMode === 'storyboard' || viewMode === 'escaleta') && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/[0.08] bg-[#0D1019]/80 px-3.5 py-2.5 print:hidden">
            <div className="flex flex-wrap items-center gap-2">
              <span className="hidden text-[10.5px] font-bold uppercase tracking-wider text-zinc-500 sm:inline">
                Filtros:
              </span>

              {/* Floating Tipo de Toma Popover */}
              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => {
                    setRoleMenuOpen((v) => !v);
                    setPillarsOpen(false);
                    setSceneMenuOpen(false);
                    setPdfMenuOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition active:scale-[0.97] cursor-pointer ${
                    activeSource !== 'ALL' || roleMenuOpen
                      ? 'border-[#FFC557]/55 bg-[#FFC557]/15 text-[#FFE09A]'
                      : 'border-white/12 bg-white/[0.04] text-zinc-200 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <Film className="h-3.5 w-3.5 text-[#FF6F57]" />
                  <span>{activeSource === 'ALL' ? 'Tipo de toma' : activeSource}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      roleMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {roleMenuOpen && (
                  <div className="animate-mango-pop absolute left-0 z-40 mt-2 w-56 overflow-hidden rounded-xl border border-white/15 bg-[#111522]/98 p-1.5 shadow-2xl backdrop-blur-xl">
                    {(
                      [
                        'ALL',
                        'Entrevista',
                        'Aérea / Dron',
                        'Operación / Planta',
                        'Comunidad / Entorno',
                        'Recurso / Stock',
                      ] as const
                    ).map((role) => (
                      <button
                        key={role}
                        type="button"
                        onClick={() => {
                          setActiveSource(role);
                          setRoleMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition cursor-pointer ${
                          activeSource === role
                            ? 'bg-[#FFC557] font-semibold text-[#111428]'
                            : 'text-zinc-200 hover:bg-white/[0.08] hover:text-white'
                        }`}
                      >
                        <span>{role === 'ALL' ? 'Todas las tomas' : role}</span>
                        <span className="font-mono text-[10px] opacity-75">
                          {sourceCounts[role] || 0}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Floating Mensaje Clave Bubble (closes automatically on ANY click outside!) */}
              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => {
                    setPillarsOpen((v) => !v);
                    setRoleMenuOpen(false);
                    setSceneMenuOpen(false);
                    setPdfMenuOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition active:scale-[0.97] cursor-pointer ${
                    pillarsOpen || activePillar !== 'ALL'
                      ? 'border-sky-400/55 bg-sky-500/15 text-sky-100'
                      : 'border-white/12 bg-white/[0.04] text-zinc-200 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <Tag className="h-3.5 w-3.5 text-sky-300" />
                  <span>{activePillar !== 'ALL' ? activePillar : 'Mensaje clave'}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      pillarsOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {pillarsOpen && (
                  <div className="animate-mango-pop absolute left-0 z-40 mt-2 w-80 rounded-2xl border border-white/15 bg-[#111522]/98 p-3 shadow-2xl backdrop-blur-xl sm:w-96">
                    <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Filtrar por pilar del brief
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setActivePillar('ALL');
                          setPillarsOpen(false);
                        }}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                          activePillar === 'ALL'
                            ? 'border-white/40 bg-white/15 text-white'
                            : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:text-white'
                        }`}
                      >
                        Todos ({pillarCounts.ALL})
                      </button>
                      {MESSAGE_PILLARS.map((pillar) => (
                        <button
                          key={pillar}
                          type="button"
                          onClick={() => {
                            setActivePillar(activePillar === pillar ? 'ALL' : pillar);
                            setPillarsOpen(false);
                          }}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                            activePillar === pillar
                              ? 'border-sky-400/60 bg-sky-500/25 text-sky-100 font-semibold'
                              : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25 hover:text-white'
                          }`}
                        >
                          {pillar} ({pillarCounts[pillar] || 0})
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setOnlyFeedbackShots((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition active:scale-[0.97] cursor-pointer ${
                  onlyFeedbackShots
                    ? 'border-[#FFC557]/60 bg-[#FFC557]/20 text-[#FFE09A]'
                    : 'border-white/12 bg-white/[0.04] text-zinc-200 hover:border-white/25 hover:text-white'
                }`}
                title="Mostrar solo tomas con notas o ajustes solicitados"
              >
                <MessageSquare className="h-3.5 w-3.5 text-emerald-300" />
                <span>Con notas ({feedbackShotCount})</span>
              </button>

              {(activePillar !== 'ALL' ||
                onlyFeedbackShots ||
                activeSource !== 'ALL' ||
                activeScene !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setActivePillar('ALL');
                    setOnlyFeedbackShots(false);
                    setActiveSource('ALL');
                    setActiveScene('ALL');
                  }}
                  className="text-xs font-semibold text-[#FF6F57] hover:underline cursor-pointer"
                >
                  Limpiar
                </button>
              )}
            </div>

            {viewMode === 'storyboard' && (
              <div className="ml-auto inline-flex items-center rounded-lg border border-white/12 bg-white/[0.03] p-0.5">
                <button
                  type="button"
                  onClick={() => setStoryboardLayout('timeline')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition active:scale-[0.97] cursor-pointer ${
                    storyboardLayout === 'timeline'
                      ? 'bg-[#FFC557] text-[#111428] shadow'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  <GalleryHorizontalEnd className="h-3.5 w-3.5" />
                  <span>Carrusel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStoryboardLayout('grid')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition active:scale-[0.97] cursor-pointer ${
                    storyboardLayout === 'grid'
                      ? 'bg-white text-[#08090E] shadow'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span>Cuadrícula</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* VIEW 0: CLEAN SINGLE-SHEET INTERACTIVE GUION + ZERO-GLITCH ANIMATED SIDE INSPECTOR */}
        {viewMode === 'guion' && (
          <div className="mx-auto max-w-6xl space-y-5">
            {/* Compact Top Control Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/45 bg-emerald-500/18 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  <span>{STORYBOARD_META.proposalName}</span>
                </span>
                <span className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 font-mono text-[11px] text-zinc-300">
                  {STORYBOARD_META.balanceLabel}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowScriptSpeakers((v) => !v)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    showScriptSpeakers
                      ? 'border-white/25 bg-white/10 text-white'
                      : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white'
                  }`}
                >
                  {showScriptSpeakers ? '✓ ' : ''}Etiquetas de escena
                </button>
                <button
                  type="button"
                  onClick={() => setShowScriptCodes((v) => !v)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    showScriptCodes
                      ? 'border-[#FFC557]/55 bg-[#FFC557]/15 text-[#FFE09A]'
                      : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white'
                  }`}
                >
                  {showScriptCodes ? '✓ ' : ''}Códigos T01–T26
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const cleanLines = STORYBOARD_SCENES.map(
                      (sc) => `[${sc.number} · ${sc.speakerSubtitle}]\n${sc.exactScript}`
                    ).join('\n\n');
                    navigator.clipboard
                      .writeText(cleanLines)
                      .then(() => showToast('Guion limpio copiado ✓'))
                      .catch(() => showToast('No se pudo copiar'));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/12 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5 text-[#FFC557]" />
                  <span>Copiar guion</span>
                </button>
              </div>
            </div>

            {/* 2-COLUMN EDITORIAL LAYOUT: Left Clean Script Sheet (NEVER shifts!) | Right Enlarged Pure Preview Card */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
              {/* LEFT: ONE SINGLE CLEAN EDITORIAL SCRIPT SHEET */}
              <div className="rounded-3xl border border-white/12 bg-[#0D1019] px-6 py-8 shadow-2xl sm:px-11 sm:py-10">
                <div className="mx-auto max-w-[66ch]">
                  <div className="mb-8 border-b border-white/[0.08] pb-5">
                    <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                      {STORYBOARD_META.heroMainTitle}
                    </h2>
                    <p className="mt-1 text-xs text-zinc-400">
                      Guion narrativo aprobado · Tono conversacional, cálido y seguro · Haz clic en cualquier frase para ver o editar su toma.
                    </p>
                  </div>

                  <div className="space-y-6">
                    {STORYBOARD_SCENES.map((scene) => {
                      const th = SCENE_THEMES[scene.theme];
                      const sceneShots = STORYBOARD_SHOTS.filter((s) => s.sceneId === scene.id);
                      const spokenShots = sceneShots.filter(
                        (s) => !getEffectiveShot(s).scriptLine.trim().startsWith('[')
                      );
                      const captionShots = sceneShots.filter((s) =>
                        getEffectiveShot(s).scriptLine.trim().startsWith('[')
                      );
                      const sceneStartsWithEllipsis = scene.exactScript.trim().startsWith('«...');
                      const sceneEndsWithEllipsis = scene.exactScript.trim().endsWith('...»');
                      const isSceneHovered =
                        hoveredScriptShotId !== null &&
                        sceneShots.some((s) => s.id === hoveredScriptShotId);

                      return (
                        <div
                          key={scene.id}
                          className={`rounded-2xl px-4 py-3 -mx-4 transition-all duration-300 ${
                            isSceneHovered
                              ? th.scriptSceneTint
                              : 'bg-transparent ring-1 ring-transparent'
                          }`}
                        >
                          {showScriptSpeakers && (
                            <div className="mb-2 flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider ${th.badgeBg}`}
                              >
                                {scene.number}
                              </span>
                              <span
                                className={`text-[11px] font-bold uppercase tracking-[0.12em] ${th.accentText}`}
                              >
                                {scene.speakerSubtitle}
                              </span>
                            </div>
                          )}

                          <p className="text-[19px] font-normal leading-[1.88] tracking-[-0.004em] text-zinc-100 sm:text-[21px]">
                            {spokenShots.map((rawShot, idx) => {
                              const eff = getEffectiveShot(rawShot);
                              const phrase = formatInlineScriptPhrase(
                                eff.scriptLine,
                                idx === 0,
                                idx === spokenShots.length - 1,
                                sceneStartsWithEllipsis,
                                sceneEndsWithEllipsis
                              );
                              const isHov = hoveredScriptShotId === rawShot.id;
                              const st = shotStates[rawShot.id]?.approvalStatus;

                              return (
                                <React.Fragment key={rawShot.id}>
                                  <span
                                    role="button"
                                    tabIndex={0}
                                    onMouseEnter={() => handleScriptPhraseEnter(rawShot.id)}
                                    onMouseLeave={handleScriptPhraseLeave}
                                    onFocus={() => handleScriptPhraseEnter(rawShot.id)}
                                    onClick={() => setScriptPreviewShotId(rawShot.id)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        setScriptPreviewShotId(rawShot.id);
                                      }
                                    }}
                                    className={`inline cursor-pointer rounded-md px-1 -mx-0.5 py-0.5 transition-all duration-200 ${
                                      isHov
                                        ? th.scriptPhraseActive
                                        : 'hover:text-white'
                                    }`}
                                  >
                                    {showScriptCodes && (
                                      <sup
                                        className={`mr-1 inline-flex items-center gap-0.5 rounded px-1 py-0.2 font-mono text-[10px] font-bold align-super ${th.chipActive}`}
                                      >
                                        {rawShot.id}
                                        {st === 'changes' && (
                                          <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#FFC557]" />
                                        )}
                                      </sup>
                                    )}
                                    {phrase}
                                  </span>
                                  {idx < spokenShots.length - 1 ? ' ' : ''}
                                </React.Fragment>
                              );
                            })}
                          </p>

                          {captionShots.map((rawShot) => {
                            const eff = getEffectiveShot(rawShot);
                            const isHov = hoveredScriptShotId === rawShot.id;
                            return (
                              <div key={rawShot.id} className="mt-4">
                                <button
                                  type="button"
                                  onMouseEnter={() => handleScriptPhraseEnter(rawShot.id)}
                                  onMouseLeave={handleScriptPhraseLeave}
                                  onClick={() => setScriptPreviewShotId(rawShot.id)}
                                  className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 font-mono text-xs font-semibold transition-all duration-200 cursor-pointer ${
                                    isHov
                                      ? `${th.wrapperBorder} ${th.chipActive}`
                                      : 'border-white/12 bg-white/[0.04] text-zinc-300 hover:border-white/25 hover:text-white'
                                  }`}
                                >
                                  <Sparkles className={`h-3.5 w-3.5 ${th.accentText}`} />
                                  <span>{eff.scriptLine}</span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* RIGHT: STICKY ANIMATED SIDE INSPECTOR (Zero text shift! Grace delay on hover!) */}
              <aside
                className="hidden lg:block lg:sticky lg:top-[84px]"
                onMouseEnter={() => {
                  if (hoverClearTimerRef.current !== null) {
                    window.clearTimeout(hoverClearTimerRef.current);
                    hoverClearTimerRef.current = null;
                  }
                }}
                onMouseLeave={handleScriptPhraseLeave}
              >
                {(() => {
                  const hovRaw = hoveredScriptShotId
                    ? STORYBOARD_SHOTS.find((s) => s.id === hoveredScriptShotId) || null
                    : null;
                  const hovShot = hovRaw ? getEffectiveShot(hovRaw) : null;
                  const hovScene = hovRaw
                    ? STORYBOARD_SCENES.find((sc) => sc.id === hovRaw.sceneId) || null
                    : null;
                  const hovTheme = hovScene ? SCENE_THEMES[hovScene.theme] : null;
                  const hovSpec = hovShot ? getCinematographySpec(hovShot) : null;
                  const hovPlanos = hovRaw ? getActiveSequence(hovRaw).activePlanos : [];
                  const hovStatus = hovRaw ? shotStates[hovRaw.id]?.approvalStatus : undefined;

                  if (!hovRaw || !hovShot || !hovScene || !hovTheme) {
                    return (
                      <div className="rounded-3xl border border-dashed border-white/12 bg-[#0D1019]/75 p-6 text-center transition-all duration-300">
                        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
                          <Film className="h-5 w-5 text-[#FFC557]" />
                        </div>
                        <h3 className="mt-3.5 text-sm font-bold text-white">
                          Vista en vivo de toma
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                          Pasa el cursor sobre cualquier frase del guion para previsualizar su encuadre, locación y preparación al instante.
                        </p>
                        <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-[10.5px] text-zinc-400">
                          <Clock className="h-3 w-3 text-[#FFC557]" />
                          <span>{STORYBOARD_META.estimatedDuration} · 6 escenas · 26 tomas</span>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={hovShot.id}
                      className={`animate-mango-pop overflow-hidden rounded-3xl border ${hovTheme.wrapperBorder} bg-[#0F121D] shadow-2xl transition-all duration-300`}
                    >
                      {/* Mini Cinema Frame */}
                      <div className="relative aspect-video w-full overflow-hidden bg-black">
                        {hovPlanos.length >= 2 ? (
                          <div className="grid h-full w-full grid-cols-2 gap-[2px] bg-black">
                            {hovPlanos.slice(0, 2).map((p, pi) => (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                key={p.id}
                                src={p.src}
                                alt={`${hovShot.id} P${pi + 1}`}
                                className="h-full w-full object-cover"
                              />
                            ))}
                          </div>
                        ) : (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={hovPlanos[0]?.src || ''}
                            alt={hovShot.title}
                            className="h-full w-full object-cover"
                          />
                        )}
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30" />

                        <div className="absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-2">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider shadow ${hovTheme.badgeBg}`}
                          >
                            {hovScene.number}
                          </span>
                          <span className="rounded-md bg-black/80 px-2 py-0.5 font-mono text-[11px] font-bold text-[#FFC557] backdrop-blur">
                            {hovShot.id} · {hovShot.timecode}
                          </span>
                        </div>

                        {hovSpec && (
                          <span className="absolute right-2.5 bottom-2 rounded bg-black/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-200 backdrop-blur">
                            {hovSpec.shotScale} · {hovSpec.movementLabel}
                          </span>
                        )}
                        {hovPlanos.length > 1 && (
                          <span className="absolute bottom-2 left-2.5 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-[#FFE09A] backdrop-blur">
                            {hovPlanos.length} planos
                          </span>
                        )}
                      </div>

                      {/* Clean Preparation Details (Pure Preview Card — click the phrase in script to open full interactive scene modal) */}
                      <div className="space-y-3.5 p-5">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-[11px] font-bold uppercase tracking-wider ${hovTheme.accentText}`}>
                              {hovScene.chapterName}
                            </span>
                            {hovStatus === 'approved' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                                <Check className="h-3 w-3" /> Aprobada
                              </span>
                            )}
                            {hovStatus === 'changes' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FFE09A]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#FFC557]" /> Ajuste
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1.5 text-base font-bold leading-snug text-white">
                            {hovShot.title}
                          </h3>
                        </div>

                        <p className="text-[13px] leading-relaxed text-zinc-200">
                          {hovShot.visualAction}
                        </p>

                        <div className="space-y-2.5 border-t border-white/[0.08] pt-3 text-xs text-zinc-300">
                          <div className="flex items-start gap-1.5">
                            <MapPin className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${hovTheme.accentText}`} />
                            <span>
                              <strong className="text-white">Locación:</strong>{' '}
                              {hovShot.locationName}
                            </span>
                          </div>
                          <div className="rounded-xl border border-violet-400/20 bg-violet-500/[0.08] px-3 py-2 text-xs leading-relaxed text-violet-100">
                            <span className="font-bold text-violet-300">Gráficos: </span>
                            <span className="whitespace-pre-line">
                              {getEffectiveEditorNote(hovRaw)}
                            </span>
                          </div>
                        </div>

                        <div className="pt-1 text-center text-[11px] font-medium text-zinc-400">
                          Haz clic en la frase para abrir la escena completa
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </aside>
            </div>
          </div>
        )}

        {/* VIEW 1: STORYBOARD VISUAL */}
        {viewMode === 'storyboard' && (
          <div className="space-y-12 print:space-y-8">
            {filteredShots.length === 0 && (
              <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-10 text-center">
                <p className="text-sm font-medium text-zinc-200">
                  Ninguna toma coincide con el filtro activo.
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Cuando el cliente deje comentarios o marque alguna toma con ajuste, aparecerá aquí al instante.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActivePillar('ALL');
                    setOnlyFeedbackShots(false);
                    setActiveSource('ALL');
                    setActiveScene('ALL');
                  }}
                  className="mt-4 rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
                >
                  Mostrar las {STORYBOARD_SHOTS.length} tomas
                </button>
              </div>
            )}
            {STORYBOARD_SCENES.filter((sc) => activeScene === 'ALL' || sc.id === activeScene).map(
              (scene) => {
                const sceneShots = filteredShots.filter((s) => s.sceneId === scene.id);
                if (sceneShots.length === 0) return null;
                const th = SCENE_THEMES[scene.theme];

                return (
                  <section
                    key={scene.id}
                    id={`scene-${scene.id}`}
                    data-scene-section={scene.id}
                    className={`scroll-mt-20 rounded-3xl border ${th.wrapperBorder} bg-gradient-to-b ${th.headerBg} p-4 sm:p-6 space-y-5`}
                  >
                    {/* Prominent, Clear Themed Scene Header (Bigger Title, NO duplicated full scene script) */}
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span
                            className={`rounded-lg px-3 py-1 text-xs font-extrabold uppercase tracking-[0.14em] ${th.badgeBg}`}
                          >
                            {scene.number}
                          </span>
                          <h2 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                            {scene.chapterName}
                          </h2>
                          <span className="rounded-md border border-white/15 bg-black/35 px-2.5 py-0.5 font-mono text-xs font-semibold text-zinc-200">
                            {scene.shotsRange}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              SPEAKER_ACCENT[scene.speaker] ||
                              'border-white/15 bg-white/5 text-zinc-200'
                            }`}
                          >
                            {scene.speakerSubtitle}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-black/40 px-3 py-1 font-mono text-xs font-semibold text-zinc-200">
                          <Clock className={`h-3.5 w-3.5 ${th.accentText}`} />
                          {scene.timeRange} ({scene.durationLabel})
                        </span>
                      </div>

                      {/* Harmonious 2-Column Info Grid: Objetivo + Pilares | Observaciones Generales */}
                      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                        <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-white/[0.08] bg-black/25 p-3.5">
                          <div>
                            <div
                              className={`text-[11px] font-bold uppercase tracking-wider ${th.accentText}`}
                            >
                              Objetivo de la escena
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-zinc-200 sm:text-[13px]">
                              {scene.narrativeGoal}
                            </p>
                          </div>
                          {scene.messagePillars.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                                Pilares:
                              </span>
                              {scene.messagePillars.map((p) => (
                                <button
                                  key={p}
                                  type="button"
                                  onClick={() =>
                                    setActivePillar(activePillar === p ? 'ALL' : p)
                                  }
                                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition ${
                                    activePillar === p
                                      ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                                      : 'border-white/10 bg-white/[0.04] text-zinc-300 hover:border-white/25 hover:text-white'
                                  }`}
                                >
                                  {p}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="rounded-xl border border-white/[0.08] bg-black/25 p-3.5">
                          <div
                            className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${th.accentText}`}
                          >
                            <ShieldAlert className="h-3.5 w-3.5" />
                            <span>Observaciones generales ({scene.shotsRange})</span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-zinc-200 sm:text-[13px]">
                            {scene.sceneObservations}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Tomas Container: Draggable Horizontal Carousel OR 3-Column Grid */}
                    {(() => {
                      const renderShotCard = (rawShot: StoryboardShot) => {
                        const shot = getEffectiveShot(rawShot);
                        const lbIndex = filteredShots.findIndex((x) => x.id === shot.id);
                        const {
                          option: activeOpt,
                          allOptions,
                        } = getActiveOption(rawShot);
                        const { isSequence, sequenceOptions, activePlanos } = getActiveSequence(rawShot);
                        const primaryOpt = activePlanos[0] || activeOpt;
                        const activeExcludedHere = isOptionExcludedHere(shot.id, primaryOpt);
                        const activeCatalogVetoed = isOptionCatalogVetoed(primaryOpt);
                        const activeBlocked = !isSequence && (activeExcludedHere || activeCatalogVetoed);
                        const st = shotStates[shot.id];
                        const status: ApprovalStatus = st?.approvalStatus || 'pending';
                        const shotComments = commentsByShot[shot.id] || [];

                        const renderSeqPhotoPanel = (
                          seqOpt: EffectiveShotOption,
                          seqIdx: number,
                          aspectClass: string
                        ) => {
                          const seqBlocked =
                            isOptionExcludedHere(shot.id, seqOpt) ||
                            isOptionCatalogVetoed(seqOpt);

                          return (
                            <button
                              key={seqOpt.id}
                              type="button"
                              data-allow-drag="true"
                              onClick={() => setScriptPreviewShotId(rawShot.id)}
                              title={`Plano ${seqIdx + 1}: clic para abrir en el visor carrusel`}
                              className={`relative w-full overflow-hidden bg-black text-left transition cursor-zoom-in ${aspectClass}`}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={seqOpt.src}
                                alt={`${shot.id} Plano ${seqIdx + 1}`}
                                draggable={false}
                                className={`h-full w-full object-cover transition duration-500 group-hover:scale-[1.02] ${
                                  seqBlocked ? 'grayscale opacity-30' : ''
                                }`}
                              />
                              <span className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-black/82 px-2 py-0.5 text-[11px] font-bold text-[#FFC557] backdrop-blur">
                                <span>{seqIdx + 1}</span>
                                {seqOpt.catalogId && (
                                  <span className="font-normal text-zinc-200">
                                    #{seqOpt.catalogId}
                                  </span>
                                )}
                              </span>
                            </button>
                          );
                        };

                        return (
                          <article
                            key={shot.id}
                            className={`group flex flex-col overflow-hidden rounded-2xl border bg-[#0E1018] transition ${
                              storyboardLayout === 'timeline'
                                ? 'w-[355px] sm:w-[465px] lg:w-[505px] shrink-0'
                                : ''
                            } ${
                              status === 'approved'
                                ? 'border-emerald-500/45'
                                : status === 'changes'
                                  ? 'border-[#FFC557]/50'
                                  : `border-white/10 ${th.cardHover}`
                            }`}
                          >
                            {/* Clean Cinema Frame: Single 16:9 OR 2-Plano / 3-Plano Layout (read-only view; edit in Take Editor) */}
                            <div
                              className={`relative w-full overflow-hidden bg-black ${
                                isSequence && sequenceOptions.length === 3
                                  ? ''
                                  : 'aspect-video'
                              }`}
                            >
                              {isSequence ? (
                                sequenceOptions.length === 3 ? (
                                  <div className="flex w-full flex-col gap-[3px] bg-black">
                                    {renderSeqPhotoPanel(
                                      sequenceOptions[0],
                                      0,
                                      'aspect-[16/8.6]'
                                    )}
                                    <div className="grid grid-cols-2 gap-[3px]">
                                      {renderSeqPhotoPanel(
                                        sequenceOptions[1],
                                        1,
                                        'aspect-video'
                                      )}
                                      {renderSeqPhotoPanel(
                                        sequenceOptions[2],
                                        2,
                                        'aspect-video'
                                      )}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="grid h-full w-full grid-cols-2 gap-[3px] bg-black">
                                    {sequenceOptions.map((seqOpt, seqIdx) =>
                                      renderSeqPhotoPanel(seqOpt, seqIdx, 'h-full')
                                    )}
                                  </div>
                                )
                              ) : (
                                <button
                                  type="button"
                                  data-allow-drag="true"
                                  onClick={() => setScriptPreviewShotId(rawShot.id)}
                                  className="block h-full w-full cursor-zoom-in text-left"
                                  title="Clic para abrir en el visor carrusel"
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={primaryOpt?.src || ''}
                                    alt={`${shot.id} — ${shot.title}`}
                                    draggable={false}
                                    className={`h-full w-full object-cover transition duration-500 group-hover:scale-[1.03] ${
                                      activeBlocked ? 'grayscale opacity-30' : ''
                                    }`}
                                  />
                                </button>
                              )}

                              {/* Translucent veil when single shot is excluded here or removed from catalog */}
                              {activeBlocked && (
                                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/40 px-4 text-center">
                                  <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/55 bg-black/85 px-3 py-1 text-xs font-bold uppercase tracking-wider text-rose-200 backdrop-blur-md shadow-lg">
                                    <Ban className="h-3.5 w-3.5 text-rose-400" />
                                    <span>
                                      {activeCatalogVetoed
                                        ? 'Quitada del catálogo'
                                        : 'No usar en esta toma'}
                                    </span>
                                  </span>
                                  <span className="rounded bg-black/70 px-2 py-0.5 text-[10px] text-zinc-300">
                                    {activeCatalogVetoed
                                      ? 'Oculta del catálogo cliente · Recuperable en Studio'
                                      : 'Sigue disponible en el catálogo y otras escenas'}
                                  </span>
                                </div>
                              )}

                              {/* Minimal Top Overlay */}
                              <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-10 flex items-start justify-between gap-2">
                                <span className="rounded-md bg-black/78 px-2 py-0.5 font-mono text-xs font-bold text-[#FFC557] backdrop-blur-md">
                                  {shot.id} · {shot.timecode}
                                </span>
                                {isSequence ? (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-[#FFC557]/45 bg-black/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#FFE09A] backdrop-blur-md">
                                    <Layers className="h-3 w-3 text-[#FFC557]" />
                                    {sequenceOptions.length} planos
                                  </span>
                                ) : (
                                  primaryOpt?.isConcept && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-[#FF6F57] to-[#FFC557] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#111428] shadow">
                                      <Sparkles className="h-3 w-3" />
                                      Concepto visual
                                    </span>
                                  )
                                )}
                              </div>
                            </div>

                            {/* Card Body */}
                            <div className="flex flex-1 flex-col p-4">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                    ROLE_BADGE_STYLES[shot.visualRole]
                                  }`}
                                >
                                  {shot.visualRole}
                                </span>
                                <span className="truncate text-[11px] text-zinc-400">
                                  {isSequence
                                    ? sequenceOptions
                                        .map((o, i) => `${i + 1}: ${o.catalogId ? `#${o.catalogId}` : o.label}`)
                                        .join(' → ')
                                    : activeOpt?.label}
                                </span>
                              </div>

                              <h3 className="mt-2.5 text-base font-bold text-white">
                                {shot.title}
                              </h3>

                              <div className="mt-2 rounded-lg border border-[#FFC557]/25 border-l-2 border-l-[#FFC557] bg-[#FFC557]/[0.07] px-3 py-2 text-sm font-medium italic leading-snug text-[#FFE6AC] sm:text-[15px]">
                                {isSequence && shot.scriptBeats && shot.scriptBeats.length > 1 ? (
                                  <div className="space-y-1">
                                    {shot.scriptBeats.map((beat, bIdx) => (
                                      <div key={bIdx} className="flex items-start gap-1.5">
                                        <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#FFC557] font-mono text-[10px] font-bold not-italic text-[#111428]">
                                          {bIdx + 1}
                                        </span>
                                        <span>{beat}</span>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  shot.scriptLine
                                )}
                              </div>

                              <p className="mt-2.5 text-[13px] leading-relaxed text-zinc-200">
                                {shot.visualAction}
                              </p>

                              {/* Clean Metadata: Multi-Location Clickable Links (?focus= highlight!) + Static Gráficos / Editor */}
                              <div className="mt-auto space-y-2.5 border-t border-white/[0.08] pt-3 text-xs text-zinc-300">
                                {(() => {
                                  // Group active catalog planos by their real catalog location so multi-location sequences get direct links to EACH location with ?focus=IDs!
                                  const locMap = new Map<
                                    string,
                                    { locId: string; label: string; ids: number[] }
                                  >();
                                  for (const p of activePlanos) {
                                    if (!p.catalogId) continue;
                                    const info = CATALOG_SHOT_INDEX.get(p.catalogId);
                                    if (!info) continue;
                                    const existing = locMap.get(info.locId);
                                    if (existing) {
                                      if (!existing.ids.includes(p.catalogId)) {
                                        existing.ids.push(p.catalogId);
                                      }
                                    } else {
                                      locMap.set(info.locId, {
                                        locId: info.locId,
                                        label: `${String(info.locIndex).padStart(2, '0')}. ${info.locTitle}`,
                                        ids: [p.catalogId],
                                      });
                                    }
                                  }
                                  const locEntries = Array.from(locMap.values());

                                  if (locEntries.length > 1) {
                                    return (
                                      <div className="flex items-start gap-1.5 px-1.5 py-1 -mx-1.5">
                                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FFC557]" />
                                        <span className="flex-1 leading-relaxed">
                                          <strong className="text-white">Locaciones:</strong>{' '}
                                          {locEntries.map((le, idx) => (
                                            <React.Fragment key={le.locId}>
                                              {idx > 0 && (
                                                <span className="text-zinc-500"> · </span>
                                              )}
                                              <a
                                                href={`${STORYBOARD_META.catalogHref}?focus=${le.ids.join(',')}#${le.locId}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-0.5 text-zinc-200 underline decoration-white/25 underline-offset-2 transition hover:text-[#FFE09A] hover:decoration-[#FFC557]"
                                                title={`Abrir ${le.label} en el catálogo`}
                                              >
                                                <span>{le.label}</span>
                                                <ExternalLink className="h-2.5 w-2.5 shrink-0 text-zinc-500" />
                                              </a>
                                            </React.Fragment>
                                          ))}
                                        </span>
                                      </div>
                                    );
                                  }

                                  const singleTarget = locEntries[0];
                                  const targetSectionId = singleTarget?.locId || shot.catalogSectionId;
                                  const focusQuery =
                                    singleTarget && singleTarget.ids.length > 0
                                      ? `?focus=${singleTarget.ids.join(',')}`
                                      : '';

                                  return targetSectionId ? (
                                    <a
                                      href={`${STORYBOARD_META.catalogHref}${focusQuery}#${targetSectionId}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="group/loc flex items-start gap-1.5 rounded-lg px-1.5 py-1 -mx-1.5 transition hover:bg-white/[0.05]"
                                      title="Clic para abrir el catálogo y resaltar esta toma"
                                    >
                                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FFC557]" />
                                      <span className="flex-1">
                                        <strong className="text-white">Locación:</strong>{' '}
                                        <span className="text-zinc-200 underline decoration-white/25 underline-offset-2 group-hover/loc:text-[#FFE09A] group-hover/loc:decoration-[#FFC557]">
                                          {shot.locationName}
                                        </span>
                                      </span>
                                      <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 text-zinc-500 transition group-hover/loc:text-[#FFC557]" />
                                    </a>
                                  ) : (
                                    <div className="flex items-start gap-1.5">
                                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FFC557]" />
                                      <span>
                                        <strong className="text-white">Locación:</strong>{' '}
                                        {shot.locationName}
                                      </span>
                                    </div>
                                  );
                                })()}

                                <div className="rounded-xl border border-violet-400/20 bg-violet-500/[0.07] px-3 py-2.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-200">
                                      <Wand2 className="h-3.5 w-3.5 text-violet-300" />
                                      <span>Gráficos / Editor</span>
                                    </span>
                                  </div>
                                  <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-violet-100/95">
                                    {getEffectiveEditorNote(shot) ||
                                      'Sin gráficos asignados todavía.'}
                                  </p>
                                </div>
                              </div>

                              {/* Unified Clean 2-Button Action Bar: Aprobar (+ subtle amber dot if flagged) | Always "Editar" */}
                              <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleSetApproval(shot.id, 'approved')}
                                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                                      status === 'approved'
                                        ? 'border-emerald-400/55 bg-emerald-500/20 text-emerald-200'
                                        : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:border-emerald-400/40 hover:text-emerald-200'
                                    }`}
                                    title="Marcar toma como aprobada"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    <span>{status === 'approved' ? 'Aprobada' : 'Aprobar'}</span>
                                  </button>

                                  {status === 'changes' && (
                                    <span
                                      title="Esta toma tiene un aviso de ajuste por revisar"
                                      className="inline-flex items-center gap-1.5 rounded-full border border-[#FFC557]/40 bg-[#FFC557]/12 px-2.5 py-1 text-[10.5px] font-semibold text-[#FFE09A]"
                                    >
                                      <span className="h-1.5 w-1.5 rounded-full bg-[#FFC557]" />
                                      <span>Ajuste</span>
                                    </span>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => openCatalogPickerForShot(rawShot, 'planos')}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-[#FFC557]/55 hover:bg-[#FFC557]/12 hover:text-white cursor-pointer"
                                  title="Abrir Editor de Multitoma: cambiar fotos/planos del catálogo, ficha, gráficos y comentarios"
                                >
                                  <Pencil className="h-3.5 w-3.5 text-[#FFC557]" />
                                  <span>Editar</span>
                                  {shotComments.length > 0 && (
                                    <span className="ml-0.5 rounded-full bg-white/15 px-1.5 py-0.2 text-[10px] text-zinc-100">
                                      {shotComments.length}
                                    </span>
                                  )}
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      };

                      return storyboardLayout === 'timeline' ? (
                        <DragCarousel>{sceneShots.map(renderShotCard)}</DragCarousel>
                      ) : (
                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 2xl:grid-cols-3">
                          {sceneShots.map(renderShotCard)}
                        </div>
                      );
                    })()}
                  </section>
                );
              }
            )}

            {/* Global Storyboard Approval Panel */}
            <section className="rounded-2xl border border-white/12 bg-gradient-to-br from-white/[0.05] to-white/[0.015] p-6 print:hidden">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-white">
                      Aprobación General del Storyboard
                    </h2>
                    {globalState?.approvalStatus === 'approved' && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Aprobado{globalState.updatedBy ? ` por ${globalState.updatedBy}` : ''}
                      </span>
                    )}
                    {globalState?.approvalStatus === 'changes' && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#FFC557]/45 bg-[#FFC557]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#FFE09A]">
                        <Pencil className="h-3 w-3" />
                        Con ajustes solicitados
                        {globalState.updatedBy ? ` por ${globalState.updatedBy}` : ''}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    Progreso actual:{' '}
                    <strong className="text-emerald-300">
                      {approvalStats.approved} de {approvalStats.total} tomas aprobadas
                    </strong>
                    {approvalStats.changes > 0 && (
                      <>
                        {' · '}
                        <strong className="text-[#FFE09A]">
                          {approvalStats.changes} con ajuste
                        </strong>
                      </>
                    )}
                    {approvalStats.totalComments > 0 && (
                      <>
                        {' · '}
                        <span className="text-sky-300">
                          {approvalStats.totalComments} comentario
                          {approvalStats.totalComments === 1 ? '' : 's'}
                        </span>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSetApproval('__GLOBAL__', 'approved')}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                      globalState?.approvalStatus === 'approved'
                        ? 'bg-emerald-500 text-[#08130D] shadow-lg shadow-emerald-500/20'
                        : 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {globalState?.approvalStatus === 'approved'
                        ? 'Storyboard Aprobado ✓'
                        : 'Aprobar Storyboard Completo'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSetApproval('__GLOBAL__', 'changes')}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                      globalState?.approvalStatus === 'changes'
                        ? 'border-[#FFC557] bg-[#FFC557]/20 text-[#FFE09A]'
                        : 'border-white/12 bg-white/[0.04] text-zinc-300 hover:border-[#FFC557]/40 hover:text-[#FFE09A]'
                    }`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Solicitar ajustes</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveCommentShotId('__GLOBAL__');
                      setCommentDraft('');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:bg-white/[0.08]"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-sky-300" />
                    <span>
                      Comentarios generales
                      {globalComments.length > 0 ? ` (${globalComments.length})` : ''}
                    </span>
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* VIEW 2: ESCALETA (TABLA) */}
        {viewMode === 'escaleta' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5">
              <div className="text-xs text-zinc-300">
                <strong className="text-white">Escaleta completa en tabla</strong> · lista para abrir en Excel, Google Sheets o exportar en PDF horizontal.
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void exportStyledExcel()}
                  disabled={exportingXlsx}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/18 px-3.5 py-1.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/30 disabled:opacity-55 cursor-pointer"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-300" />
                  <span>
                    {exportingXlsx
                      ? 'Generando Excel con fotos…'
                      : 'Descargar Excel con formato e imágenes (.xlsx)'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerPdf('escaleta')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFC557] px-3 py-1.5 text-xs font-semibold text-[#111428] transition hover:brightness-105"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>PDF Escaleta (Horizontal)</span>
                </button>
              </div>
            </div>
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#10121B]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.04] text-[11px] uppercase tracking-wider text-zinc-400">
                    <th className="px-3.5 py-3">Toma / TC</th>
                    <th className="px-3.5 py-3">Frame Elegido</th>
                    <th className="px-3.5 py-3">Guion / Voz</th>
                    <th className="px-3.5 py-3">Acción y Encuadre</th>
                    <th className="px-3.5 py-3">Locación</th>
                    <th className="px-3.5 py-3">Gráficos / Notas para Editor</th>
                    <th className="px-3.5 py-3">Tipo / Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.07]">
                  {filteredShots.map((rawS, idx) => {
                    const s = getEffectiveShot(rawS);
                    const { option } = getActiveOption(rawS);
                    const st = shotStates[s.id]?.approvalStatus || 'pending';
                    const cCount = (commentsByShot[s.id] || []).length;
                    return (
                      <tr key={s.id} className="align-top hover:bg-white/[0.025]">
                        <td className="whitespace-nowrap px-3.5 py-3 font-mono">
                          <div className="font-bold text-[#FFC557]">{s.id}</div>
                          <div className="text-[11px] text-zinc-400">{s.timecode}</div>
                          <div className="text-[10px] text-zinc-500">
                            {s.durationSec}s · {s.sceneId}
                          </div>
                        </td>
                        <td className="px-3.5 py-3">
                          <button
                            type="button"
                            onClick={() => setScriptPreviewShotId(rawS.id)}
                            className="block w-28 overflow-hidden rounded-lg border border-white/10 bg-black cursor-pointer"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={option?.src || ''}
                              alt={s.id}
                              className="aspect-video w-full object-cover"
                            />
                          </button>
                          <div className="mt-1 max-w-[120px] truncate text-[10px] text-zinc-400">
                            {option?.label}
                          </div>
                        </td>
                        <td className="max-w-[230px] px-3.5 py-3 text-zinc-200">
                          <div className="font-semibold text-white">{s.title}</div>
                          <div className="mt-1 italic text-[#FFE09A]/90">{s.scriptLine}</div>
                        </td>
                        <td className="max-w-[250px] px-3.5 py-3 leading-relaxed text-zinc-300">
                          {s.visualAction}
                        </td>
                        <td className="max-w-[180px] px-3.5 py-3 text-zinc-300">
                          {s.locationName}
                        </td>
                        <td className="max-w-[240px] px-3.5 py-3 text-zinc-300">
                          <div className="whitespace-pre-line rounded-lg bg-violet-500/12 px-2.5 py-1.5 text-xs leading-relaxed text-violet-100">
                            {getEffectiveEditorNote(s)}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3">
                          <div className="flex flex-col items-start gap-1.5">
                            <span
                              className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                ROLE_BADGE_STYLES[s.visualRole]
                              }`}
                            >
                              {s.visualRole}
                            </span>
                            {st === 'approved' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                                <Check className="h-3 w-3" /> Aprobada
                              </span>
                            )}
                            {st === 'changes' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#FFE09A]">
                                <Pencil className="h-3 w-3" /> Con ajuste
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setActiveCommentShotId(s.id);
                                setCommentDraft('');
                              }}
                              className="inline-flex items-center gap-1 text-[11px] text-sky-300 hover:underline"
                            >
                              <MessageSquare className="h-3 w-3" />
                              {cCount > 0 ? `${cCount} comentario(s)` : 'Comentar'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          </div>
        )}

        {/* VIEW 3: PLAN DE RODAJE (3 BLOQUES VISUALMENTE SEPARADOS: DÍAS 1–4 · DÍA 5 RESPALDO · GUÍA DE RODAJE) */}
        <section
          className={`${
            viewMode === 'rodaje' ? 'block' : 'hidden print:mt-10 print:block'
          } space-y-12`}
        >
          {/* BLOQUE 01: JORNADAS BASE (DÍAS 1 A 4) */}
          <div>
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FF6F57]">
                  <CalendarDays className="h-3.5 w-3.5" />
                  <span>Bloque 01 · Jornadas base</span>
                </div>
                <h2 className="mt-1 text-2xl font-bold text-white print:text-zinc-900">
                  Días de Rodaje Principal (Días 1 a 4)
                </h2>
                <p className="mt-1 text-sm text-zinc-400 print:text-zinc-600">
                  Organizado por zonas de planta y horarios de mejor luz natural para facilitar accesos, permisos y disponibilidad del equipo sin detener la operación.
                </p>
              </div>
              <span className="rounded-full border border-white/12 bg-white/[0.04] px-3 py-1 font-mono text-xs font-semibold text-zinc-200">
                4 jornadas operativas
              </span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
              {SHOOT_DAYS.filter((d) => !d.isBufferDay).map((day) => (
                <div
                  key={day.day}
                  className="rounded-2xl border border-white/10 bg-[#10121B] p-5 print:break-inside-avoid print:border-zinc-300 print:bg-white"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded-lg bg-gradient-to-r from-[#FF6F57] to-[#FFC557] px-2.5 py-0.5 text-xs font-bold text-[#111428]">
                      {day.day}
                    </span>
                    <h3 className="text-base font-bold text-white print:text-zinc-900">
                      {day.title}
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400 print:text-zinc-600">{day.subtitle}</p>

                  <div className="mt-4 grid grid-cols-1 gap-3">
                    {day.slots.map((slot) => (
                      <div
                        key={slot.time}
                        className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3.5 print:border-zinc-200 print:bg-zinc-50"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-[#FFC557] print:text-amber-700">
                            {slot.time}
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {slot.shots.map((sh) => (
                              <span
                                key={sh}
                                className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white print:bg-zinc-200 print:text-zinc-800"
                              >
                                {sh}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="mt-1 text-xs font-semibold text-white print:text-zinc-900">
                          {slot.zone}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-zinc-300 print:text-zinc-700">
                          {slot.focus}
                        </p>
                        <p className="mt-1.5 text-[11px] text-zinc-400 print:text-zinc-600">
                          <strong className="text-zinc-200 print:text-zinc-800">
                            Coordinación:
                          </strong>{' '}
                          {slot.coordinationNote}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* BLOQUE 02: DÍA DE RESPALDO Y CONTINGENCIA (DÍA 5 — SEPARADO VISUALMENTE) */}
          <div className="border-t border-white/10 pt-10">
            <div className="flex flex-wrap items-end justify-between gap-3 pb-4">
              <div>
                <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FFC557]">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>Bloque 02 · Contingencia y retomas</span>
                </div>
                <h2 className="mt-1 text-2xl font-bold text-white print:text-zinc-900">
                  Día de Respaldo y Contingencia (Día 5)
                </h2>
                <p className="mt-1 text-sm text-zinc-400 print:text-zinc-600">
                  Jornada independiente reservada únicamente para clima adverso, ajustes operativos de planta o retomas clave.
                </p>
              </div>
              <span className="rounded-full border border-[#FFC557]/40 bg-[#FFC557]/12 px-3 py-1 text-xs font-semibold text-[#FFE09A]">
                Jornada de respaldo · Opcional
              </span>
            </div>

            {SHOOT_DAYS.filter((d) => d.isBufferDay).map((day) => (
              <div
                key={day.day}
                className="mt-2 rounded-3xl border border-[#FFC557]/35 bg-gradient-to-br from-[#FFC557]/[0.07] via-[#131522] to-[#10121B] p-6 shadow-lg print:break-inside-avoid print:border-zinc-300 print:bg-white"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded-lg border border-[#FFC557]/50 bg-[#FFC557]/20 px-3 py-1 text-xs font-bold text-[#FFE09A]">
                    {day.day}
                  </span>
                  <h3 className="text-lg font-bold text-white print:text-zinc-900">
                    {day.title}
                  </h3>
                </div>
                <p className="mt-1.5 text-sm text-zinc-300 print:text-zinc-600">{day.subtitle}</p>

                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {day.slots.map((slot) => (
                    <div
                      key={slot.time}
                      className="rounded-2xl border border-[#FFC557]/20 bg-black/30 p-4 print:border-zinc-200 print:bg-zinc-50"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#FFC557] print:text-amber-700">
                          {slot.time}
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {slot.shots.map((sh) => (
                            <span
                              key={sh}
                              className="rounded bg-[#FFC557]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#FFE09A] print:bg-zinc-200 print:text-zinc-800"
                            >
                              {sh}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="mt-1.5 text-sm font-semibold text-white print:text-zinc-900">
                        {slot.zone}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-300 print:text-zinc-700">
                        {slot.focus}
                      </p>
                      <p className="mt-2 text-[11px] text-zinc-400 print:text-zinc-600">
                        <strong className="text-zinc-200 print:text-zinc-800">
                          Coordinación:
                        </strong>{' '}
                        {slot.coordinationNote}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* BLOQUE 03: GUÍA DE PREPARACIÓN Y CONSIDERACIONES DE RODAJE (SECCIÓN PROPIA) */}
          <div className="border-t border-white/10 pt-10">
            <div className="flex flex-wrap items-end justify-between gap-4 pb-5">
              <div>
                <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-sky-300">
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  <span>Bloque 03 · Protocolo pre-rodaje</span>
                </div>
                <h2 className="mt-1 text-2xl font-bold text-white">
                  Guía de Preparación y Consideraciones de Rodaje
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  Recomendaciones clave de imagen, uniformes, EPP, instalaciones y horarios de luz para compartir con jefaturas y personal antes de grabar.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={copyPrepGuideText}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:bg-white/[0.1] cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5 text-[#FFC557]" />
                  <span>Copiar para WhatsApp / correo</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerPdf('guia')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFC557] px-3.5 py-2 text-xs font-bold text-[#111428] transition hover:brightness-105 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Descargar PDF de guía</span>
                </button>
              </div>
            </div>

            <div className="rounded-3xl border border-white/12 bg-[#10121B] p-6">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {PREP_GUIDE_SECTIONS.map((sec) => (
                  <div
                    key={sec.id}
                    className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5"
                  >
                    <h3 className="text-base font-bold text-[#FFE09A]">{sec.title}</h3>
                    <p className="mt-0.5 text-xs text-zinc-400">{sec.subtitle}</p>
                    <ul className="mt-3.5 space-y-2.5 text-sm leading-relaxed text-zinc-300">
                      {sec.items.map((item, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FFC557]" />
                          <span>{renderRichText(item)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="mt-10 border-t border-white/10 px-4 py-6 text-center text-xs text-zinc-500 print:border-zinc-200 print:text-zinc-600">
        <div>
          © 2026 Derechos reservados. Todo el material aquí expuesto es propiedad de MANGOAMARGO y
          Zinc Nacional.
        </div>
        <div className="mt-1 text-[11px] text-zinc-500/80">
          {STORYBOARD_META.privacyNotice}
        </div>
        <div className="mt-2 font-mono text-[10px] text-zinc-600">
          MANGOAMARGO Studio · App {STORYBOARD_META.appVersion}
        </div>
      </footer>

      {/* Production Prep Guide Modal (Enlarged, legible, bold key points + standalone PDF) */}
      {prepGuideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#05050A]/80 p-4 backdrop-blur-md"
          onClick={() => setPrepGuideOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0E1018] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 p-5 sm:p-6">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#FFC557]">
                  <ClipboardCheck className="h-4 w-4" />
                  <span>Protocolo de preproducción</span>
                </div>
                <h2 className="mt-1 text-xl font-bold text-white sm:text-2xl">
                  Guía de preparación y consideraciones de rodaje
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  Lista práctica para reenviar a gerentes de área, seguridad industrial y personal participante antes de los días de grabación.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrepGuideOpen(false)}
                className="rounded-lg border border-white/10 p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
              {PREP_GUIDE_SECTIONS.map((sec) => (
                <div
                  key={sec.id}
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-5"
                >
                  <h3 className="text-base font-bold text-[#FFE09A] sm:text-lg">{sec.title}</h3>
                  <p className="mt-0.5 text-xs text-zinc-400 sm:text-sm">{sec.subtitle}</p>
                  <ul className="mt-3.5 space-y-2.5 text-sm leading-relaxed text-zinc-200 sm:text-[15px]">
                    {sec.items.map((item, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-400" />
                        <span>{renderRichText(item)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#0A0C12] px-5 py-4 sm:px-6">
              <span className="text-xs text-zinc-400">
                Descárgala en PDF independiente (horizontal) para enviarla directo a planta.
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={copyPrepGuideText}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-white/10"
                >
                  <Copy className="h-3.5 w-3.5 text-[#FFC557]" />
                  <span>Copiar para WhatsApp / correo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPrepGuideOpen(false);
                    triggerPdf('guia');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#FF6F57] to-[#FFC557] px-4 py-2 text-xs font-semibold text-[#111428] shadow-lg shadow-[#FF6F57]/20 transition hover:brightness-105"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Descargar PDF (Horizontal)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Translucent HD Lightbox (click outside or Esc to close) */}
      {currentLb && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#05050A]/80 p-4 backdrop-blur-md print:hidden"
          onClick={() => setLightboxIdx(null)}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIdx(null);
            }}
            className="absolute right-4 top-4 rounded-full border border-white/15 bg-black/60 p-2 text-zinc-200 transition hover:bg-white hover:text-black"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIdx((prev) =>
                prev === null ? null : (prev - 1 + lightboxItems.length) % lightboxItems.length
              );
            }}
            className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full border border-white/15 bg-black/60 p-2.5 text-white transition hover:bg-white hover:text-black sm:left-5"
            aria-label="Anterior"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % lightboxItems.length));
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full border border-white/15 bg-black/60 p-2.5 text-white transition hover:bg-white hover:text-black sm:right-5"
            aria-label="Siguiente"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          <div
            className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0E1018]/95 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-black">
              {(() => {
                const { isSequence, sequenceOptions } = getActiveSequence(currentLb.shot);
                if (isSequence) {
                  if (sequenceOptions.length === 3) {
                    return (
                      <div className="mx-auto flex max-w-4xl flex-col gap-1.5 bg-black p-2.5">
                        <div className="relative overflow-hidden rounded-lg bg-black">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={sequenceOptions[0].src}
                            alt={`${currentLb.shot.id} Plano 1`}
                            className="max-h-[34vh] w-full object-cover"
                          />
                          <span className="absolute bottom-2 left-2 rounded-md bg-black/82 px-2 py-0.5 text-xs font-bold text-[#FFC557] backdrop-blur">
                            Plano 1 · {sequenceOptions[0].label}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {sequenceOptions.slice(1, 3).map((sq, idx2) => (
                            <div key={sq.id} className="relative overflow-hidden rounded-lg bg-black">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={sq.src}
                                alt={`${currentLb.shot.id} Plano ${idx2 + 2}`}
                                className="max-h-[26vh] w-full object-cover"
                              />
                              <span className="absolute bottom-2 left-2 rounded-md bg-black/82 px-2 py-0.5 text-xs font-bold text-[#FFC557] backdrop-blur">
                                Plano {idx2 + 2} · {sq.label}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div className="grid grid-cols-1 gap-1.5 bg-black p-2.5 sm:grid-cols-2">
                      {sequenceOptions.map((sq, sqIdx) => (
                        <div key={sq.id} className="relative overflow-hidden rounded-lg bg-black">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={sq.src}
                            alt={`${currentLb.shot.id} Plano ${sqIdx + 1}`}
                            className="aspect-video w-full object-cover"
                          />
                          <span className="absolute bottom-2 left-2 rounded-md bg-black/82 px-2 py-0.5 text-xs font-bold text-[#FFC557] backdrop-blur">
                            Plano {sqIdx + 1} · {sq.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                }
                return (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={currentLb.option?.src || ''}
                    alt={currentLb.shot.title}
                    className="mx-auto max-h-[60vh] w-auto object-contain"
                  />
                );
              })()}
            </div>

            <div className="space-y-2.5 border-t border-white/10 p-4 sm:p-5">
              {/* Option switcher inside Lightbox too (always-on sequence + Catalog picker) */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Planos (clic para agregar / quitar):
                </span>
                {getEffectiveOptions(currentLb.shot).map((opt) => {
                  const { activePlanos } = getActiveSequence(currentLb.shot);
                  const seqIdx = activePlanos.findIndex((o) => o.id === opt.id);
                  const isSelected = seqIdx >= 0;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleOptionPillClick(currentLb.shot, opt)}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                        isSelected
                          ? 'bg-[#FFC557] text-[#0B0D14] font-semibold'
                          : 'border border-white/15 bg-white/[0.04] text-zinc-300 hover:border-white/35'
                      }`}
                    >
                      {isSelected ? (
                        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#111428] text-[10px] font-bold text-[#FFC557]">
                          {seqIdx + 1}
                        </span>
                      ) : (
                        <ImageIcon className="h-3 w-3" />
                      )}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    const target = currentLb.shot;
                    setLightboxIdx(null);
                    openCatalogPickerForShot(target);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-[#FFC557]/45 bg-[#FFC557]/12 px-2.5 py-1 text-[11px] font-semibold text-[#FFE09A] transition hover:bg-[#FFC557] hover:text-[#111428] cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  <span>Elegir del catálogo</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#FFC557]/20 px-2 py-0.5 font-mono text-xs font-bold text-[#FFC557]">
                    {currentLb.shot.id} · {currentLb.shot.timecode}
                  </span>
                  <h3 className="text-sm font-bold text-white sm:text-base">
                    {getEffectiveShot(currentLb.shot).title}
                  </h3>
                </div>
                <span className="text-xs text-zinc-400">
                  {(lightboxIdx ?? 0) + 1} / {lightboxItems.length}
                </span>
              </div>

              <p className="text-xs italic text-[#FFE09A]">{getEffectiveShot(currentLb.shot).scriptLine}</p>
              <p className="text-xs leading-relaxed text-zinc-300">{getEffectiveShot(currentLb.shot).visualAction}</p>

              <div className="flex flex-wrap gap-x-5 gap-y-1.5 pt-1 text-xs text-zinc-300">
                <span>
                  <strong className="text-white">Locación:</strong> {getEffectiveShot(currentLb.shot).locationName}
                </span>
                <span className="text-violet-200">
                  <strong className="text-violet-100">Gráficos / Editor:</strong>{' '}
                  {getEffectiveEditorNote(currentLb.shot).replace(/\n/g, ' ')}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BIG CENTERED MODAL (like Prep Guide): Editor Graphics/Shapes + Adjustments & Comments */}
      {activeCommentShotId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#05050A]/80 p-4 backdrop-blur-md print:hidden"
          onClick={() => setActiveCommentShotId(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0E1018] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header with Toma thumbnail & quick approval state */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 p-5 sm:p-6">
              <div className="flex min-w-0 items-start gap-3.5">
                {activeDrawerShot && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={getActiveOption(activeDrawerShot).option?.src || ''}
                    alt={activeDrawerShot.id}
                    className="hidden aspect-video w-28 shrink-0 rounded-lg border border-white/15 object-cover sm:block"
                  />
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#FFC557]/20 px-2 py-0.5 font-mono text-xs font-bold text-[#FFC557]">
                      {activeDrawerShot
                        ? `${activeDrawerShot.id} · ${activeDrawerShot.timecode}`
                        : 'Storyboard Completo'}
                    </span>
                    {activeDrawerShot && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSetApproval(activeDrawerShot.id, 'approved')}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition ${
                            shotStates[activeDrawerShot.id]?.approvalStatus === 'approved'
                              ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                              : 'border-white/12 bg-white/[0.04] text-zinc-400 hover:text-emerald-200'
                          }`}
                        >
                          <Check className="h-3 w-3" />
                          <span>Aprobada</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSetApproval(activeDrawerShot.id, 'changes')}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition ${
                            shotStates[activeDrawerShot.id]?.approvalStatus === 'changes'
                              ? 'border-[#FFC557]/60 bg-[#FFC557]/20 text-[#FFE09A]'
                              : 'border-white/12 bg-white/[0.04] text-zinc-400 hover:text-[#FFE09A]'
                          }`}
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Con ajuste</span>
                        </button>
                      </div>
                    )}
                  </div>
                  <h3 className="mt-1.5 text-lg font-bold text-white sm:text-xl">
                    {activeDrawerShot ? activeDrawerShot.title : 'Comentarios Generales'}
                  </h3>
                  {activeDrawerShot && (
                    <p className="mt-1 text-xs italic text-[#FFE6AC] sm:text-sm">
                      {activeDrawerShot.scriptLine}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveCommentShotId(null)}
                className="rounded-lg border border-white/10 p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Big Readable Tabs when viewing a specific Toma */}
            {activeDrawerShot && (
              <div className="grid grid-cols-2 gap-2 border-b border-white/10 bg-[#0A0C12] px-5 py-2.5 sm:px-6">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerTab('editor');
                    setEditorNoteDraft(getEffectiveEditorNote(activeDrawerShot));
                  }}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
                    drawerTab === 'editor'
                      ? 'bg-violet-500/25 text-violet-100 ring-1 ring-violet-400/50'
                      : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                  }`}
                >
                  <Wand2 className="h-4 w-4 text-violet-300" />
                  <span>Gráficos y notas para el editor</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('comments')}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
                    drawerTab === 'comments'
                      ? 'bg-white/14 text-white ring-1 ring-white/20'
                      : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                  }`}
                >
                  <MessageSquare className="h-4 w-4 text-sky-300" />
                  <span>
                    Ajustes de toma y comentarios ({(commentsByShot[activeCommentShotId] || []).length})
                  </span>
                </button>
              </div>
            )}

            {drawerTab === 'comments' || !activeDrawerShot ? (
              <div className="flex flex-1 flex-col overflow-hidden">
                <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
                  {/* Visual Image Option Picker right inside Adjustments modal + "+" Catalog button */}
                  {activeDrawerShot && (
                    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold uppercase tracking-wider text-[#FFC557]">
                          Imagen de referencia para {activeDrawerShot.id}
                        </div>
                        <button
                          type="button"
                          onClick={() => openCatalogPickerForShot(activeDrawerShot)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#FFC557]/45 bg-[#FFC557]/15 px-2.5 py-1 text-[11px] font-semibold text-[#FFE09A] transition hover:bg-[#FFC557] hover:text-[#111428] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Agregar del catálogo</span>
                        </button>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {getEffectiveOptions(activeDrawerShot).map((opt, idx) => {
                          const isSelected = getActiveOption(activeDrawerShot).idx === idx;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                handleSelectOption(activeDrawerShot.id, idx, opt.label)
                              }
                              className={`overflow-hidden rounded-xl border text-left transition cursor-pointer ${
                                isSelected
                                  ? 'border-[#FFC557] ring-2 ring-[#FFC557]/40'
                                  : 'border-white/12 opacity-80 hover:border-white/35 hover:opacity-100'
                              }`}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={opt.src}
                                alt={opt.label}
                                className="aspect-video w-full object-cover"
                              />
                              <div className="flex items-center justify-between gap-1 bg-[#0B0D14] px-2.5 py-1.5 text-xs font-medium text-zinc-200">
                                <span className="truncate">{opt.label}</span>
                                {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#FFC557]" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Comments & Adjustment Notes List (large legible typography) */}
                  <div className="space-y-3">
                    <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Comentarios y ajustes de texto / guion
                    </div>
                    {(commentsByShot[activeCommentShotId] || []).length === 0 ? (
                      <div className="rounded-xl border border-dashed border-white/12 bg-white/[0.02] p-6 text-center text-sm text-zinc-400">
                        Aún no hay comentarios ni ajustes registrados aquí. Escribe abajo cualquier
                        cambio de guion, encuadre o imagen que necesites.
                      </div>
                    ) : (
                      (commentsByShot[activeCommentShotId] || []).map((c) => {
                        const canDelete =
                          reviewerName === c.authorName || reviewerName.startsWith('David');
                        return (
                          <div
                            key={c.id}
                            className="rounded-xl border border-white/10 bg-white/[0.04] p-4"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-[#FFC557]">
                                {c.authorName}
                              </span>
                              <div className="flex items-center gap-2.5">
                                <span className="text-xs text-zinc-500">
                                  {formatShortDate(c.createdAt)}
                                </span>
                                {canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteComment(activeCommentShotId, c.id)}
                                    className="text-zinc-500 transition hover:text-rose-400"
                                    title="Eliminar tu comentario"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-zinc-100 sm:text-[15px]">
                              {c.body}
                            </p>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <form
                  onSubmit={handleAddComment}
                  className="border-t border-white/10 bg-[#0A0C12] p-4 sm:px-6"
                >
                  <div className="mb-2 flex items-center justify-between text-xs text-zinc-400">
                    <span>
                      {reviewerName ? (
                        <>
                          Publicando como <strong className="text-white">{reviewerName}</strong>
                        </>
                      ) : (
                        'Al enviar te pedirá elegir tu perfil (Sara / David / Invitado)'
                      )}
                    </span>
                    {reviewerName && (
                      <button
                        type="button"
                        onClick={() => {
                          setGuestMode(false);
                          setNameDraft('');
                          setPendingAction(null);
                          setNameModalOpen(true);
                        }}
                        className="text-[#FFC557] hover:underline"
                      >
                        Cambiar usuario
                      </button>
                    )}
                  </div>
                  <div className="flex gap-2.5">
                    <textarea
                      rows={2}
                      value={commentDraft}
                      onChange={(e) => setCommentDraft(e.target.value)}
                      placeholder="Ej. Cambiar la frase de esta toma a..., o preferimos encuadre más abierto..."
                      className="flex-1 resize-none rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FFC557]/60 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!commentDraft.trim() || submittingComment}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FF6F57] to-[#FFC557] px-5 text-sm font-semibold text-[#111428] transition hover:brightness-105 disabled:opacity-40"
                    >
                      <Send className="h-4 w-4" />
                      <span>Enviar</span>
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              /* BIG EDITOR / GRAPHICS / SHAPES TAB */
              <form
                onSubmit={handleSaveEditorNote}
                className="flex flex-1 flex-col justify-between overflow-y-auto p-5 sm:p-6"
              >
                <div className="space-y-5">
                  <div className="rounded-xl border border-violet-400/25 bg-violet-500/10 p-4 text-sm leading-relaxed text-violet-100">
                    Define aquí qué gráficos, <strong>shapes de Zinc Nacional</strong> (frente o
                    detrás del sujeto), palabras clave, plecas o sellos van en pantalla en esta
                    toma. Se muestra directo en la tarjeta y se exporta en la Escaleta para edición.
                  </div>

                  <div>
                    <div className="mb-2.5 text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Agregar rápido con 1 clic:
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {EDITOR_QUICK_CHIPS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() =>
                            setEditorNoteDraft((prev) =>
                              prev.trim() ? `${prev.trim()}\n• ${chip}` : `• ${chip}`
                            )
                          }
                          className="rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-zinc-100 transition hover:border-violet-400/60 hover:bg-violet-500/20 hover:text-white"
                        >
                          + {chip}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-white">
                      Indicaciones para el editor (gráficos y motion)
                    </label>
                    <textarea
                      rows={5}
                      value={editorNoteDraft}
                      onChange={(e) => setEditorNoteDraft(e.target.value)}
                      placeholder="Ej. Shape azul/amarillo de Zinc Nacional pasando por detrás del colaborador + palabras clave en pantalla..."
                      className="w-full resize-none rounded-xl border border-white/15 bg-white/[0.04] p-4 text-sm leading-relaxed text-white placeholder:text-zinc-500 focus:border-violet-400 focus:outline-none sm:text-[15px]"
                    />
                    {editorNotesByShot[activeCommentShotId]?.updatedBy && (
                      <div className="mt-2 text-xs text-zinc-400">
                        Última edición por {editorNotesByShot[activeCommentShotId].updatedBy} ·{' '}
                        {formatShortDate(editorNotesByShot[activeCommentShotId].updatedAt)}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
                  <button
                    type="button"
                    onClick={() => setEditorNoteDraft('')}
                    className="rounded-lg border border-white/12 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-white/[0.05] hover:text-white"
                  >
                    Limpiar texto
                  </button>
                  <button
                    type="submit"
                    disabled={savingEditorNote}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110 disabled:opacity-40"
                  >
                    <Check className="h-4 w-4" />
                    <span>{savingEditorNote ? 'Guardando...' : 'Guardar nota para editor'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Audit Activity History Modal (Text log + .txt download) */}
      {historyOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#05050A]/80 p-4 backdrop-blur-md print:hidden"
          onClick={() => setHistoryOpen(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0E1018] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 p-5">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  <History className="h-3.5 w-3.5" />
                  <span>Bitácora de auditoría en vivo</span>
                </div>
                <h3 className="mt-1 text-base font-bold text-white">
                  Historial de cambios y aprobaciones
                </h3>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Registro automático en texto de cada selección de imagen, aprobación, comentario y nota de edición.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="rounded-lg border border-white/10 p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-5">
              {activityLog.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/12 bg-white/[0.02] p-8 text-center text-xs text-zinc-400">
                  Aún no hay cambios registrados. Cada acción aparecerá aquí con fecha, hora y usuario.
                </div>
              ) : (
                activityLog.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[#FFC557]">{entry.actorName}</span>{' '}
                      <span className="text-zinc-200">{entry.summary}</span>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-zinc-500">
                      {formatShortDate(entry.createdAt)}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0A0C12] px-5 py-3.5">
              <span className="text-[11px] text-zinc-400">
                {activityLog.length} evento{activityLog.length === 1 ? '' : 's'} registrado
                {activityLog.length === 1 ? '' : 's'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard
                      .writeText(formatHistoryPlainText())
                      .then(() => showToast('Historial copiado en texto'));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
                >
                  <Copy className="h-3.5 w-3.5 text-[#FFC557]" />
                  <span>Copiar texto</span>
                </button>
                <button
                  type="button"
                  onClick={downloadHistoryTxt}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFC557] px-3.5 py-1.5 text-xs font-semibold text-[#111428] hover:brightness-105"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Descargar (.txt)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ANIMATED FULL-SCREEN MULTITOMA EDITOR: 1/3 Capped Left Dock + 2/3 Priority Filtered Catalog */}
      {activePickerShot && (
        <div
          className="animate-mango-backdrop fixed inset-0 z-[55] flex items-center justify-center bg-[#040509]/86 p-1.5 backdrop-blur-md sm:p-3 print:hidden"
          onClick={closeTakeEditor}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-mango-modal flex h-[95dvh] w-[97vw] max-w-[1780px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0B0E16] shadow-2xl md:h-[93vh] md:flex-row"
          >
            {/* ==================== LEFT SIDEBAR: 1/3 ADAPTIVE DOCK (capped at max 465px so Catalog gets 2/3 priority!) ==================== */}
            {(() => {
              const effPickerShot = getEffectiveShot(activePickerShot);
              const { activePlanos } = getActiveSequence(activePickerShot);
              const editorSlots = getEditorSlots(activePickerShot);
              const shotIdx = STORYBOARD_SHOTS.findIndex((s) => s.id === activePickerShot.id);
              const parentScene = STORYBOARD_SCENES.find((sc) => sc.id === activePickerShot.sceneId);
              const sceneTheme = parentScene ? SCENE_THEMES[parentScene.theme] : SCENE_THEMES.amber;
              const curApproval = shotStates[activePickerShot.id]?.approvalStatus || 'pending';
              const shotCmts = commentsByShot[activePickerShot.id] || [];
              const scriptRows =
                effPickerShot.scriptBeats && effPickerShot.scriptBeats.length > 0
                  ? effPickerShot.scriptBeats
                  : [effPickerShot.scriptLine];

              return (
                <aside
                  className={`animate-mango-slide-left w-full shrink-0 flex-col bg-[#0F1320] md:flex md:w-1/3 md:min-w-[350px] md:max-w-[465px] md:border-r md:border-white/12 ${
                    studioTab === 'catalogo' ? 'hidden md:flex' : 'flex flex-1 min-h-0'
                  }`}
                >
                  {/* Editor de Multitoma Header */}
                  <div className="border-b border-white/10 bg-[#14192A] px-3.5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-300">
                          Editor de Multitoma
                        </span>
                        <span className="text-white/20">·</span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase ${sceneTheme.badgeBg}`}
                        >
                          {parentScene?.number.replace('Escena ', 'E') || activePickerShot.sceneId}
                        </span>
                        <span className="rounded-md bg-[#FFC557] px-2 py-0.5 font-mono text-xs font-bold text-[#111428]">
                          {activePickerShot.id}
                        </span>
                      </div>

                      {/* Undo + Prev/Next compact strip */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={handleUndoStep}
                          disabled={undoStack.length === 0}
                          title={
                            undoStack.length > 0
                              ? `Deshacer: ${undoStack[undoStack.length - 1].label} (${undoStack.length})`
                              : 'Deshacer último cambio'
                          }
                          className={`relative inline-flex h-7 w-7 items-center justify-center rounded-lg border transition active:scale-95 ${
                            undoStack.length > 0
                              ? 'border-sky-400/45 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25 cursor-pointer'
                              : 'border-white/10 bg-white/[0.02] text-zinc-600 cursor-not-allowed'
                          }`}
                        >
                          <Undo2 className="h-3.5 w-3.5" />
                          {undoStack.length > 0 && (
                            <span className="absolute -top-1 -right-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-sky-400 px-0.5 font-mono text-[8.5px] font-bold text-[#0B1220]">
                              {undoStack.length}
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            savePendingTextsIfDirty(activePickerShot);
                            const prevShot =
                              STORYBOARD_SHOTS[
                                (shotIdx - 1 + STORYBOARD_SHOTS.length) % STORYBOARD_SHOTS.length
                              ];
                            openCatalogPickerForShot(prevShot, studioTab);
                          }}
                          title="Toma anterior"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-zinc-300 transition hover:bg-white/12 hover:text-white active:scale-95 cursor-pointer"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            savePendingTextsIfDirty(activePickerShot);
                            const nextShot =
                              STORYBOARD_SHOTS[(shotIdx + 1) % STORYBOARD_SHOTS.length];
                            openCatalogPickerForShot(nextShot, studioTab);
                          }}
                          title="Siguiente toma"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-zinc-300 transition hover:bg-white/12 hover:text-white active:scale-95 cursor-pointer"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <h3 className="mt-2 truncate text-sm font-bold text-white" title={effPickerShot.title}>
                      {effPickerShot.title}
                    </h3>

                    {/* Compact natural-width Approve + Requiere ajuste row (toast popup handles MANGOAMARGO notice!) */}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSetApproval(activePickerShot.id, 'approved')}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition active:scale-95 cursor-pointer ${
                          curApproval === 'approved'
                            ? 'border-emerald-400/70 bg-emerald-500/25 text-emerald-200'
                            : 'border-white/12 bg-white/[0.04] text-zinc-300 hover:border-emerald-400/50 hover:text-emerald-200'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{curApproval === 'approved' ? 'Aprobada' : 'Aprobar'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetApproval(activePickerShot.id, 'changes')}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition active:scale-95 cursor-pointer ${
                          curApproval === 'changes'
                            ? 'border-[#FFC557] bg-[#FFC557]/25 text-[#FFE09A] shadow-sm'
                            : 'border-[#FFC557]/35 bg-[#FFC557]/10 text-[#FFE09A] hover:border-[#FFC557] hover:bg-[#FFC557]/20'
                        }`}
                      >
                        <Flag className="h-3.5 w-3.5 text-[#FFC557]" />
                        <span>{curApproval === 'changes' ? 'Requiere ajuste ✓' : 'Requiere ajuste'}</span>
                      </button>
                    </div>

                    {/* Unified Editor Tabs: Mobile has 4 full-screen tabs (Planos | Catálogo | Ficha | Notas); Desktop uses 3 tabs + right split-screen */}
                    <div className="mt-2.5 grid grid-cols-4 gap-1 rounded-xl bg-black/35 p-1 md:grid-cols-3 md:gap-1.5">
                      <button
                        type="button"
                        onClick={() => setStudioTab('planos')}
                        className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition active:scale-[0.97] cursor-pointer ${
                          studioTab === 'planos'
                            ? 'bg-[#FFC557] text-[#111428] shadow'
                            : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        <ImageIcon className="h-3.5 w-3.5" />
                        <span>Planos ({activePlanos.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setStudioTab('catalogo')}
                        className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition active:scale-[0.97] md:hidden cursor-pointer ${
                          studioTab === 'catalogo'
                            ? 'bg-[#FF6F57] text-white shadow'
                            : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Catálogo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setStudioTab('textos')}
                        className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition active:scale-[0.97] cursor-pointer ${
                          studioTab === 'textos'
                            ? 'bg-violet-500 text-white shadow'
                            : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Ficha</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setStudioTab('comentarios')}
                        className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition active:scale-[0.97] cursor-pointer ${
                          studioTab === 'comentarios'
                            ? 'bg-sky-500 text-white shadow'
                            : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>Notas ({shotCmts.length})</span>
                      </button>
                    </div>
                  </div>

                  {/* TAB 1: PLANOS (1–3) — Enlarged Script Beats with Hover Spotlight + Per-Beat "Recrear con IA" */}
                  {studioTab === 'planos' && (
                    <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
                      {/* Enlarged Interactive Script Lines — hovering any horizontal row spotlights its matching Plano & reveals Recrear con IA */}
                      <div
                        className="space-y-1.5 rounded-xl border border-[#FFC557]/25 border-l-[3px] border-l-[#FFC557] bg-[#FFC557]/[0.06] p-2"
                        onMouseLeave={() => setHoveredBeatIdx(null)}
                      >
                        {scriptRows.map((beatText, bi) => {
                          const isBeatHovered = hoveredBeatIdx === bi;
                          const isOtherDimmed = hoveredBeatIdx !== null && hoveredBeatIdx !== bi;
                          const isThisBeatGenerating = generatingAiStill && generatingAiBeatIdx === bi;
                          return (
                            <div
                              key={bi}
                              onMouseEnter={() => setHoveredBeatIdx(bi)}
                              className={`group/beat relative rounded-lg border px-2.5 py-2 transition-all duration-200 ${
                                isBeatHovered
                                  ? 'border-[#FFC557]/55 bg-[#151A2E]/95 shadow-md opacity-100'
                                  : isOtherDimmed
                                    ? 'border-transparent bg-transparent opacity-35'
                                    : 'border-transparent bg-transparent hover:border-[#FFC557]/35'
                              }`}
                            >
                              <div className="flex items-start gap-2.5">
                                <span
                                  className={`mt-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-bold transition ${
                                    isBeatHovered
                                      ? 'bg-[#FFC557] text-[#111428] scale-105'
                                      : 'bg-[#FFC557]/85 text-[#111428]'
                                  }`}
                                >
                                  {bi + 1}
                                </span>
                                <p className="flex-1 text-[14.5px] sm:text-[15.5px] italic leading-relaxed text-[#FFF0C8]">
                                  {beatText}
                                </p>
                              </div>

                              {/* Contextual Recrear este plano con IA button (revealed on hover over the row!) */}
                              <div
                                className={`mt-1.5 flex items-center justify-between gap-2 pl-7 transition-all duration-150 ${
                                  isBeatHovered || isThisBeatGenerating
                                    ? 'opacity-100 max-h-10'
                                    : 'opacity-0 max-h-0 overflow-hidden pointer-events-none'
                                }`}
                              >
                                <span className="text-[10.5px] font-semibold text-zinc-400">
                                  Plano {bi + 1}
                                </span>
                                <button
                                  type="button"
                                  disabled={generatingAiStill}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleRecreateShotWithAi(activePickerShot, {
                                      targetSlotIdx: bi,
                                      beatText,
                                      assignToShot: true,
                                    });
                                  }}
                                  title={`Reinventa el Plano ${bi + 1} con IA como still realista de video (también se guarda en el Catálogo IA)`}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#FFC557]/60 bg-[#1B223D] hover:bg-[#FFC557] hover:text-[#111428] px-2.5 py-1 text-[11px] font-bold text-[#FFC557] shadow-sm transition cursor-pointer disabled:opacity-50"
                                >
                                  <Sparkles
                                    className={`h-3 w-3 ${isThisBeatGenerating ? 'animate-spin' : ''}`}
                                  />
                                  <span>
                                    {isThisBeatGenerating
                                      ? 'Recreando plano…'
                                      : 'Recrear este plano con IA'}
                                  </span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {aiStillNotice && (
                        <div className="flex items-center gap-2 rounded-lg border border-[#FFC557]/35 bg-[#14192C] px-3 py-2 text-[11.5px] text-[#FFE6AC]">
                          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#FFC557] animate-spin" />
                          <span>{aiStillNotice}</span>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold uppercase tracking-wider text-[#FFC557]">
                          Planos de {activePickerShot.id} ({activePlanos.length}/3)
                        </span>
                        <span className="text-[10.5px] text-zinc-400">
                          Arrastra para reordenar o reemplazar
                        </span>
                      </div>

                      {[0, 1, 2].map((slotIdx) => {
                        const isExistingSlot = slotIdx < editorSlots.length;
                        const plano = isExistingSlot ? editorSlots[slotIdx] : null;
                        const isClearedSlot = isExistingSlot && plano === null;
                        const isOver = dragOverSlotIdx === slotIdx;
                        const isDraggingInternal =
                          draggingSeqChip?.shotId === activePickerShot.id &&
                          draggingSeqChip.fromIdx === slotIdx;
                        const isAddingSlot = !isExistingSlot && slotIdx === editorSlots.length;
                        const isFutureSlot = !isExistingSlot && slotIdx > editorSlots.length;
                        const isSpotlighted = hoveredBeatIdx !== null && hoveredBeatIdx === slotIdx;
                        const isDimmedByBeatHover =
                          hoveredBeatIdx !== null && hoveredBeatIdx !== slotIdx;

                        if (isFutureSlot) return null;

                        return (
                          <div
                            key={slotIdx}
                            draggable={Boolean(plano)}
                            onDragStart={(e) => {
                              if (!plano) return;
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData('text/plain', `slot:${slotIdx}`);
                              setDraggingSeqChip({ shotId: activePickerShot.id, fromIdx: slotIdx });
                              setDraggingCatalogId(null);
                              setDraggingAiOptionId(null);
                            }}
                            onDragOver={(e) => {
                              e.preventDefault();
                              e.dataTransfer.dropEffect = 'move';
                              if (dragOverSlotIdx !== slotIdx) setDragOverSlotIdx(slotIdx);
                            }}
                            onDragLeave={() => {
                              if (dragOverSlotIdx === slotIdx) setDragOverSlotIdx(null);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              const raw = e.dataTransfer.getData('text/plain');
                              if (draggingAiOptionId) {
                                handlePickAiStill(activePickerShot, draggingAiOptionId, slotIdx);
                              } else if (raw.startsWith('ai:')) {
                                handlePickAiStill(activePickerShot, raw.slice(3), slotIdx);
                              } else if (draggingCatalogId !== null) {
                                handlePickCatalogPhoto(activePickerShot, draggingCatalogId, slotIdx);
                              } else if (raw.startsWith('cat:')) {
                                const cid = Number(raw.slice(4));
                                if (Number.isFinite(cid) && cid > 0) {
                                  handlePickCatalogPhoto(activePickerShot, cid, slotIdx);
                                }
                              } else if (
                                draggingSeqChip?.shotId === activePickerShot.id &&
                                plano
                              ) {
                                handleReorderSequence(
                                  activePickerShot,
                                  draggingSeqChip.fromIdx,
                                  slotIdx
                                );
                              }
                              setDraggingCatalogId(null);
                              setDraggingAiOptionId(null);
                              setDraggingSeqChip(null);
                              setDragOverSlotIdx(null);
                            }}
                            onDragEnd={() => {
                              setDraggingCatalogId(null);
                              setDraggingAiOptionId(null);
                              setDraggingSeqChip(null);
                              setDragOverSlotIdx(null);
                            }}
                            className={`relative overflow-hidden rounded-xl border transition-all duration-200 ${
                              isOver
                                ? 'border-[#FFC557] bg-[#FFC557]/15 ring-2 ring-[#FFC557]/60 scale-[1.01]'
                                : isSpotlighted
                                  ? 'border-[#FFC557] ring-2 ring-[#FFC557]/75 shadow-[0_0_24px_rgba(255,197,87,0.25)] opacity-100 scale-[1.01]'
                                  : isDimmedByBeatHover
                                    ? 'border-white/10 bg-black/50 opacity-30 scale-[0.985]'
                                    : plano
                                      ? 'border-white/15 bg-black/50 hover:border-[#FFC557]/50 cursor-grab active:cursor-grabbing'
                                      : 'border-dashed border-white/20 bg-white/[0.025] hover:border-[#FFC557]/45'
                            } ${isDraggingInternal ? 'opacity-45' : ''}`}
                          >
                            {plano ? (
                              <div className="relative aspect-video w-full overflow-hidden bg-black">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={plano.src}
                                  alt={`Plano ${slotIdx + 1}`}
                                  draggable={false}
                                  className="h-full w-full object-cover"
                                />
                                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/35" />

                                <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-[#FFC557] px-2 py-0.5 text-[10.5px] font-bold text-[#111428] shadow">
                                  <GripVertical className="h-3 w-3 opacity-70" />
                                  <span>Plano {slotIdx + 1}</span>
                                </span>

                                {activePlanos.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRemoveFromSequence(activePickerShot, plano.id);
                                    }}
                                    title="Quitar este plano"
                                    className="absolute top-2 right-2 rounded-full bg-black/75 p-1 text-zinc-200 hover:bg-rose-500 hover:text-white cursor-pointer"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                )}

                                <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between gap-2 text-[11px] font-medium text-white">
                                  <span className="truncate">{plano.label}</span>
                                  <div className="flex shrink-0 items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleToggleExcludeHere(activePickerShot, plano, slotIdx);
                                      }}
                                      title="No usar aquí (vacía este plano para elegir otra toma)"
                                      className="inline-flex items-center gap-0.5 rounded-full border border-white/15 bg-black/80 px-1.5 py-0.5 text-[9.5px] font-semibold text-zinc-200 hover:border-amber-400 hover:bg-amber-500 hover:text-[#111428] cursor-pointer"
                                    >
                                      <X className="h-2.5 w-2.5" />
                                      <span>No aquí</span>
                                    </button>
                                    {plano.catalogShotKey && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleToggleCatalogVeto(activePickerShot, plano);
                                        }}
                                        title="Quitar del catálogo (oculta globalmente, recuperable en Studio)"
                                        className="inline-flex items-center gap-0.5 rounded-full border border-white/15 bg-black/80 px-1.5 py-0.5 text-[9.5px] font-semibold text-zinc-200 hover:border-rose-400 hover:bg-rose-600 hover:text-white cursor-pointer"
                                      >
                                        <Ban className="h-2.5 w-2.5" />
                                        <span>Vetar</span>
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* High-contrast TOP banner drop indicator (always visible ABOVE browser drag preview!) */}
                                {isOver && (
                                  <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-start bg-[#111428]/55 pt-2.5 ring-2 ring-inset ring-[#FFC557]">
                                    <span className="rounded-full bg-[#FFC557] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wide text-[#111428] shadow-2xl">
                                      {draggingCatalogId !== null || draggingAiOptionId !== null
                                        ? `↓ Reemplazar Plano ${slotIdx + 1}`
                                        : `↓ Mover aquí → Plano ${slotIdx + 1}`}
                                    </span>
                                  </div>
                                )}
                              </div>
                            ) : isClearedSlot ? (
                              <div className="relative flex aspect-video w-full flex-col items-center justify-center gap-2 bg-[#0A0D18]/90 px-4 py-5 text-center">
                                <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-[#FFC557]/20 border border-[#FFC557]/45 px-2 py-0.5 text-[10.5px] font-bold text-[#FFC557]">
                                  Plano {slotIdx + 1} · Vacío
                                </span>
                                {editorSlots.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const remaining = editorSlots
                                        .map((s) => (s ? s.id : EMPTY_PLANO_ID))
                                        .filter((_, i) => i !== slotIdx);
                                      saveShotSequence(
                                        activePickerShot,
                                        remaining,
                                        `Eliminó espacio vacío del Plano ${slotIdx + 1} en ${activePickerShot.id}`,
                                        `Espacio del Plano ${slotIdx + 1} eliminado`
                                      );
                                    }}
                                    title="Eliminar este espacio vacío"
                                    className="absolute top-2 right-2 rounded-full bg-white/10 p-1 text-zinc-300 hover:bg-rose-500 hover:text-white cursor-pointer"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-[#FFC557]/60 bg-[#FFC557]/10 text-[#FFC557]">
                                  <Plus className="h-5 w-5" />
                                </div>
                                <span className="text-xs font-bold text-[#FFE09A]">
                                  {isOver
                                    ? `Soltar aquí → Plano ${slotIdx + 1}`
                                    : 'Arrastra aquí desde el catálogo'}
                                </span>
                                <span className="text-[11px] text-zinc-400">
                                  o haz clic en cualquier foto del catálogo derecho
                                </span>
                              </div>
                            ) : (
                              isAddingSlot && (
                                <div className="flex flex-col items-center justify-center gap-1.5 px-4 py-5 text-center">
                                  <Plus className="h-5 w-5 text-[#FFC557]" />
                                  <span className="text-xs font-semibold text-zinc-200">
                                    {isOver
                                      ? `Soltar aquí → Plano ${slotIdx + 1}`
                                      : `Agregar Plano ${slotIdx + 1} (opcional)`}
                                  </span>
                                  <span className="text-[11px] text-zinc-400">
                                    Arrastra aquí desde el catálogo o haz clic en cualquiera
                                  </span>
                                </div>
                              )
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* TAB 2: TEXTOS, LOCACIÓN Y GRÁFICOS / EDITOR (all editable in 1 clean form!) */}
                  {studioTab === 'textos' && (
                    <form
                      onSubmit={(e) => handleSaveUnifiedShotTexts(e, activePickerShot)}
                      className="flex flex-1 flex-col overflow-hidden"
                    >
                      <div className="flex-1 space-y-3.5 overflow-y-auto p-4 text-xs">
                        <div>
                          <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wider text-zinc-400">
                            Título de la toma
                          </label>
                          <input
                            type="text"
                            value={draftTitle}
                            onChange={(e) => setDraftTitle(e.target.value)}
                            className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-medium text-white focus:border-[#FFC557] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wider text-[#FFC557]">
                            Guion / Voz en off
                          </label>
                          <textarea
                            rows={3}
                            value={draftScript}
                            onChange={(e) => setDraftScript(e.target.value)}
                            className="w-full resize-none rounded-xl border border-[#FFC557]/30 bg-[#FFC557]/[0.06] px-3 py-2 text-sm italic leading-relaxed text-[#FFE6AC] focus:border-[#FFC557] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wider text-zinc-400">
                            Acción y encuadre
                          </label>
                          <textarea
                            rows={3}
                            value={draftVisualAction}
                            onChange={(e) => setDraftVisualAction(e.target.value)}
                            className="w-full resize-none rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs leading-relaxed text-zinc-100 focus:border-[#FFC557] focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-[10.5px] font-bold uppercase tracking-wider text-zinc-400">
                            Locación (y enlace al catálogo)
                          </label>
                          <select
                            value={draftCatalogSectionId}
                            onChange={(e) => {
                              const secId = e.target.value;
                              setDraftCatalogSectionId(secId);
                              const foundLoc = ZINC_CATALOG_LOCATIONS.find((l) => l.id === secId);
                              if (foundLoc) {
                                setDraftLocationName(
                                  `${String(foundLoc.index).padStart(2, '0')}. ${foundLoc.defaultTitle}`
                                );
                                jumpToPickerSection(secId);
                              }
                            }}
                            className="w-full rounded-xl border border-white/15 bg-[#121624] px-3 py-2 text-xs text-white focus:border-[#FFC557] focus:outline-none cursor-pointer"
                          >
                            <option value="">Locación personalizada…</option>
                            {ZINC_CATALOG_LOCATIONS.map((loc) => (
                              <option key={loc.id} value={loc.id}>
                                {String(loc.index).padStart(2, '0')}. {loc.defaultTitle}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={draftLocationName}
                            onChange={(e) => setDraftLocationName(e.target.value)}
                            placeholder="Texto visible de locación"
                            className="w-full rounded-xl border border-white/12 bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-200 focus:border-[#FFC557] focus:outline-none"
                          />
                        </div>

                        <div className="space-y-2 rounded-xl border border-violet-400/25 bg-violet-500/[0.07] p-3">
                          <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-violet-200">
                            <Wand2 className="h-3.5 w-3.5 text-violet-300" />
                            <span>Gráficos / Notas para Editor</span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {EDITOR_QUICK_CHIPS.map((chip) => (
                              <button
                                key={chip}
                                type="button"
                                onClick={() =>
                                  setEditorNoteDraft((prev) =>
                                    prev.trim() ? `${prev.trim()}\n• ${chip}` : `• ${chip}`
                                  )
                                }
                                className="rounded-md border border-white/12 bg-black/30 px-2 py-0.5 text-[10px] font-medium text-zinc-200 hover:border-violet-400/60 hover:text-white cursor-pointer"
                              >
                                + {chip.split('(')[0].trim()}
                              </button>
                            ))}
                          </div>
                          <textarea
                            rows={3}
                            value={editorNoteDraft}
                            onChange={(e) => setEditorNoteDraft(e.target.value)}
                            placeholder="Shapes, plecas, palabras clave o indicaciones para edición..."
                            className="w-full resize-none rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-xs leading-relaxed text-violet-100 placeholder:text-zinc-500 focus:border-violet-400 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="border-t border-white/10 bg-[#0A0D14] px-4 py-2.5">
                        <button
                          type="submit"
                          disabled={savingShotTexts}
                          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-500 py-2 text-xs font-bold text-white shadow-lg transition hover:brightness-110 disabled:opacity-45 cursor-pointer"
                        >
                          <Check className="h-4 w-4" />
                          <span>
                            {savingShotTexts ? 'Guardando…' : `Guardar textos de ${activePickerShot.id}`}
                          </span>
                        </button>
                      </div>
                    </form>
                  )}

                  {/* TAB 3: COMENTARIOS DE CLIENTE / REVISIÓN */}
                  {studioTab === 'comentarios' && (
                    <div className="flex flex-1 flex-col overflow-hidden">
                      <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
                        {shotCmts.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-white/12 bg-white/[0.02] p-6 text-center text-xs text-zinc-400">
                            Sin comentarios aún en {activePickerShot.id}. Escribe abajo cualquier nota o solicitud de ajuste.
                          </div>
                        ) : (
                          shotCmts.map((c) => {
                            const canDelete =
                              reviewerName === c.authorName || reviewerName.startsWith('David');
                            return (
                              <div
                                key={c.id}
                                className="rounded-xl border border-white/10 bg-white/[0.04] p-3"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[#FFC557]">
                                    {c.authorName}
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10.5px] text-zinc-500">
                                      {formatShortDate(c.createdAt)}
                                    </span>
                                    {canDelete && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleDeleteComment(activePickerShot.id, c.id)
                                        }
                                        className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-zinc-100">
                                  {c.body}
                                </p>
                              </div>
                            );
                          })
                        )}
                      </div>

                      <form
                        onSubmit={(e) => handleAddStudioComment(e, activePickerShot.id)}
                        className="border-t border-white/10 bg-[#0A0D14] p-3"
                      >
                        <div className="flex gap-2">
                          <textarea
                            rows={2}
                            value={commentDraft}
                            onChange={(e) => setCommentDraft(e.target.value)}
                            placeholder={`Comentar sobre ${activePickerShot.id}...`}
                            className="flex-1 resize-none rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-[#FFC557] focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={!commentDraft.trim() || submittingComment}
                            className="inline-flex items-center justify-center rounded-xl bg-[#FFC557] px-3.5 text-xs font-bold text-[#111428] transition hover:brightness-105 disabled:opacity-40 cursor-pointer"
                          >
                            <Send className="h-4 w-4" />
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {/* Dock Footer */}
                  <div className="border-t border-white/10 bg-[#080A10] px-4 py-2.5">
                    <button
                      type="button"
                      onClick={closeTakeEditor}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6F57] to-[#FFC557] py-2 text-xs font-bold text-[#111428] shadow-lg transition hover:brightness-105 cursor-pointer"
                    >
                      <Check className="h-4 w-4" />
                      <span>Listo · Guardar y volver</span>
                    </button>
                  </div>
                </aside>
              );
            })()}

            {/* ==================== RIGHT PANEL: FULL FILTERED CATALOG (Desktop always visible; Mobile full-height via Catálogo tab!) ==================== */}
            <div
              className={`animate-mango-slide-right min-w-0 flex-1 flex-col overflow-hidden ${
                studioTab === 'catalogo' ? 'flex' : 'hidden md:flex'
              }`}
            >
              {/* Right Top Header */}
              <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#111522] px-4 py-3 sm:px-5">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStudioTab('planos')}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-xs font-semibold text-[#FFE09A] md:hidden cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Volver a {activePickerShot.id}</span>
                  </button>
                  <span className="truncate text-xs font-bold uppercase tracking-wider text-white">
                    Catálogo · Zinc Nacional
                  </span>
                  <span className="hidden text-xs text-zinc-400 lg:inline">
                    — arrastra cualquier foto al Plano 1, 2 o 3 de la izquierda (o haz clic) · Ctrl+Z deshace
                  </span>
                </div>
                <button
                  type="button"
                  onClick={closeTakeEditor}
                  className="shrink-0 rounded-lg border border-white/12 p-1.5 text-zinc-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Complete Combinable Filter Bar */}
              <div className="space-y-2 border-b border-white/10 bg-[#0A0D14] px-5 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[190px] flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="text"
                      value={pickerSearch}
                      onChange={(e) => setPickerSearch(e.target.value)}
                      placeholder="Buscar #ID, clip, locación o etiqueta..."
                      className="w-full rounded-xl border border-white/15 bg-white/[0.04] py-1.5 pr-3 pl-8 text-xs text-white placeholder:text-zinc-500 focus:border-[#FFC557] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#FFC557]" />
                    <select
                      value={pickerJumpSectionId}
                      onChange={(e) => jumpToPickerSection(e.target.value)}
                      className="max-w-[230px] rounded-xl border border-white/15 bg-[#121624] px-2.5 py-1.5 text-xs text-white focus:border-[#FFC557] focus:outline-none cursor-pointer"
                      title="Saltar suavemente a una sección del catálogo"
                    >
                      <option value="">Ir a locación (19 secciones)…</option>
                      {ZINC_CATALOG_LOCATIONS.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {String(loc.index).padStart(2, '0')} · {loc.defaultTitle} ({loc.shots.length})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPickerTier('ALL')}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                        pickerTier === 'ALL'
                          ? 'bg-white text-[#0A0A0D]'
                          : 'border border-white/12 bg-white/[0.04] text-zinc-300 hover:text-white'
                      }`}
                    >
                      Todas
                    </button>
                    {ZINC_CATALOG_TIERS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setPickerTier(pickerTier === t.id ? 'ALL' : t.id)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          pickerTier === t.id
                            ? 'bg-[#FF6F57] text-white'
                            : 'border border-white/12 bg-white/[0.04] text-zinc-300 hover:text-white'
                        }`}
                      >
                        {t.label.replace('Locaciones Externas — Comunidad y Vecinos', 'Externas')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Row 2: Orientation + Exterior/Interior + Shot Types + Tags/Lighting */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="inline-flex items-center rounded-full border border-white/12 bg-white/[0.03] p-0.5">
                      <button
                        type="button"
                        onClick={() => setPickerOrientation('ALL')}
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold cursor-pointer ${
                          pickerOrientation === 'ALL' ? 'bg-white/20 text-white' : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        Todos
                      </button>
                      <button
                        type="button"
                        onClick={() => setPickerOrientation(pickerOrientation === 'horizontal' ? 'ALL' : 'horizontal')}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold cursor-pointer ${
                          pickerOrientation === 'horizontal' ? 'bg-[#FFC557] text-[#111428]' : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        <Monitor className="h-3 w-3" /> 16:9
                      </button>
                      <button
                        type="button"
                        onClick={() => setPickerOrientation(pickerOrientation === 'vertical' ? 'ALL' : 'vertical')}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold cursor-pointer ${
                          pickerOrientation === 'vertical' ? 'bg-fuchsia-400 text-[#111428]' : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        <Smartphone className="h-3 w-3" /> 9:16
                      </button>
                    </div>

                    <div className="inline-flex items-center rounded-full border border-white/12 bg-white/[0.03] p-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          setPickerPeople(pickerPeople === 'with_people' ? 'all' : 'with_people')
                        }
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold cursor-pointer ${
                          pickerPeople === 'with_people'
                            ? 'bg-[#FFC557] text-[#111428]'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                        title="Tomas con personas, rostros, manos o brazos trabajando"
                      >
                        Con personas
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPickerPeople(
                            pickerPeople === 'without_people' ? 'all' : 'without_people'
                          )
                        }
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold cursor-pointer ${
                          pickerPeople === 'without_people'
                            ? 'bg-sky-400 text-[#0A0A0D]'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                        title="B-rolls, producto, maquinaria y dron sin personas"
                      >
                        Sin personas
                      </button>
                    </div>

                    <div className="inline-flex items-center rounded-full border border-white/12 bg-white/[0.03] p-0.5">
                      {ENVIRONMENT_TYPES.map((env) => (
                        <button
                          key={env}
                          type="button"
                          onClick={() => setPickerEnv(pickerEnv === env ? 'ALL' : env)}
                          className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold cursor-pointer ${
                            pickerEnv === env
                              ? env === 'Exterior'
                                ? 'bg-sky-400 text-[#0A0A0D]'
                                : 'bg-[#FFC557] text-[#0A0A0D]'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {env}
                        </button>
                      ))}
                    </div>

                    <span className="h-4 w-px bg-white/12" />

                    {SHOT_TYPES.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setPickerShotType(pickerShotType === st ? 'ALL' : st)}
                        className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium transition cursor-pointer ${
                          pickerShotType === st
                            ? 'border-[#FF6F57] bg-[#FF6F57] text-white'
                            : 'border-white/10 text-zinc-400 hover:border-white/25 hover:text-white'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPickerAdvancedOpen((v) => !v)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                        pickerAdvancedOpen || pickerTags.length > 0 || pickerLighting !== 'ALL'
                          ? 'border-[#FFC557]/60 bg-[#FFC557]/15 text-[#FFC557]'
                          : 'border-white/12 bg-white/[0.04] text-zinc-300 hover:text-white'
                      }`}
                    >
                      <SlidersHorizontal className="h-3 w-3" />
                      <span>Etiquetas y luz</span>
                      {(pickerTags.length > 0 || pickerLighting !== 'ALL') && (
                        <span className="rounded-full bg-[#FFC557] px-1.5 text-[10px] font-bold text-[#111428]">
                          {pickerTags.length + (pickerLighting !== 'ALL' ? 1 : 0)}
                        </span>
                      )}
                    </button>

                    {(pickerSearch ||
                      pickerTier !== 'ALL' ||
                      pickerOrientation !== 'ALL' ||
                      pickerPeople !== 'all' ||
                      pickerEnv !== 'ALL' ||
                      pickerShotType !== 'ALL' ||
                      pickerLighting !== 'ALL' ||
                      pickerTags.length > 0) && (
                      <button
                        type="button"
                        onClick={() => {
                          setPickerSearch('');
                          setPickerTier('ALL');
                          setPickerOrientation('ALL');
                          setPickerEnv('ALL');
                          setPickerShotType('ALL');
                          setPickerLighting('ALL');
                          setPickerTags([]);
                        }}
                        className="text-[11px] font-semibold text-[#FF6F57] hover:underline cursor-pointer"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                </div>

                {pickerAdvancedOpen && (
                  <div className="space-y-2 border-t border-white/[0.08] pt-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="pr-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Etiquetas:
                      </span>
                      {PRODUCTION_TAGS.map((tag) => {
                        const on = pickerTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() =>
                              setPickerTags((prev) =>
                                prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                              )
                            }
                            className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium transition cursor-pointer ${
                              on
                                ? 'border-[#FF6F57] bg-[#FF6F57] text-white'
                                : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:text-white'
                            }`}
                          >
                            {on ? '✓ ' : '+ '}
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 pr-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        <Sun className="h-3 w-3 text-[#FFC557]" /> Luz:
                      </span>
                      {LIGHTING_TYPES.map((lt) => (
                        <button
                          key={lt}
                          type="button"
                          onClick={() => setPickerLighting(pickerLighting === lt ? 'ALL' : lt)}
                          className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium transition cursor-pointer ${
                            pickerLighting === lt
                              ? 'border-[#FFC557] bg-[#FFC557]/20 text-[#FFC557]'
                              : 'border-white/10 text-zinc-400 hover:text-white'
                          }`}
                        >
                          {lt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Scrollable Full Catalog Grid with Real-Time Toma Usage Badges + Draggable Cards */}
              <div ref={pickerScrollRef} className="flex-1 overflow-y-auto p-5">
                {(() => {
                  const q = pickerSearch.trim().toLowerCase();
                  const { activePlanos } = getActiveSequence(activePickerShot);

                  const matchedSections = ZINC_CATALOG_LOCATIONS.filter(
                    (loc) => pickerTier === 'ALL' || loc.tierId === pickerTier
                  )
                    .map((loc) => {
                      const shots = loc.shots.filter((s) => {
                        const sk = `${loc.id}:${s.id}`;
                        if (catalogShotMeta[sk]?.doNotUse) return false;
                        if (pickerOrientation !== 'ALL' && s.orientation !== pickerOrientation)
                          return false;
                        if (pickerPeople !== 'all') {
                          const hasPeople = shotHasPeople(s, s.tags);
                          if (pickerPeople === 'with_people' && !hasPeople) return false;
                          if (pickerPeople === 'without_people' && hasPeople) return false;
                        }
                        if (pickerEnv !== 'ALL' && s.environment !== pickerEnv) return false;
                        if (pickerShotType !== 'ALL' && s.defaultShotType !== pickerShotType)
                          return false;
                        if (pickerLighting !== 'ALL' && s.lighting !== pickerLighting) return false;
                        if (
                          pickerTags.length > 0 &&
                          !pickerTags.every((t) => (s.tags || []).includes(t))
                        ) {
                          return false;
                        }
                        if (!q) return true;
                        return [
                          `#${s.id}`,
                          String(s.id),
                          s.clipName,
                          loc.defaultTitle,
                          s.environment,
                          s.lighting,
                          s.defaultShotType,
                          ...(s.tags || []),
                        ]
                          .join(' ')
                          .toLowerCase()
                          .includes(q);
                      });
                      return { loc, shots };
                    })
                    .filter((x) => x.shots.length > 0);

                  if (matchedSections.length === 0) {
                    return (
                      <div className="rounded-2xl border border-dashed border-white/15 p-12 text-center text-sm text-zinc-400">
                        No encontramos fotos con esa combinación de filtros.{' '}
                        <button
                          type="button"
                          onClick={() => {
                            setPickerSearch('');
                            setPickerTier('ALL');
                            setPickerOrientation('ALL');
                            setPickerPeople('all');
                            setPickerEnv('ALL');
                            setPickerShotType('ALL');
                            setPickerLighting('ALL');
                            setPickerTags([]);
                          }}
                          className="font-semibold text-[#FFC557] underline cursor-pointer"
                        >
                          Limpiar filtros
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-7">
                      {/* PERSISTENT AI RECREATIONS SECTION INSIDE THE CATALOG (saved in cloud as reusable references!) */}
                      <div className="rounded-2xl border border-[#FFC557]/25 bg-[#121626]/75 p-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                          <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-[#FFC557]" />
                            <h4 className="text-sm font-bold text-white">
                              Recreaciones IA ({aiCatalogStills.length})
                            </h4>
                            <span className="hidden text-[11px] text-zinc-400 sm:inline">
                              · Referencias guardadas en la nube (arrastrables a cualquier plano)
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={generatingAiStill}
                            onClick={() =>
                              void handleRecreateShotWithAi(activePickerShot, {
                                assignToShot: false,
                              })
                            }
                            title="Genera una nueva referencia de video realista con IA y guárdala aquí en el catálogo"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#FFC557]/55 bg-[#1A213A] hover:bg-[#FFC557] hover:text-[#111428] px-2.5 py-1 text-[11px] font-bold text-[#FFC557] transition cursor-pointer disabled:opacity-50"
                          >
                            <Sparkles
                              className={`h-3.5 w-3.5 ${
                                generatingAiStill && generatingAiBeatIdx === null ? 'animate-spin' : ''
                              }`}
                            />
                            <span>
                              {generatingAiStill && generatingAiBeatIdx === null
                                ? 'Creando referencia…'
                                : '+ Recrear referencia IA'}
                            </span>
                          </button>
                        </div>

                        {aiCatalogStills.length === 0 ? (
                          <p className="text-xs text-zinc-400">
                            Aún no has recreado tomas con IA. Pasa el cursor sobre cualquier frase del guion a la izquierda y haz clic en{' '}
                            <strong className="text-[#FFE09A]">Recrear este plano con IA</strong>, o crea una referencia aquí arriba.
                          </p>
                        ) : (
                          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-4">
                            {aiCatalogStills.map((aiItem) => {
                              const curSlotIdx = activePlanos.findIndex((p) => p.id === aiItem.id);
                              const inThisShot = curSlotIdx >= 0;
                              return (
                                <div
                                  key={aiItem.id}
                                  draggable
                                  onDragStart={(e) => {
                                    e.dataTransfer.effectAllowed = 'copyMove';
                                    e.dataTransfer.setData('text/plain', `ai:${aiItem.id}`);
                                    setDraggingAiOptionId(aiItem.id);
                                    setDraggingCatalogId(null);
                                    setDraggingSeqChip(null);
                                    if (studioTab !== 'planos') setStudioTab('planos');
                                  }}
                                  onDragEnd={() => {
                                    setDraggingAiOptionId(null);
                                    setDragOverSlotIdx(null);
                                  }}
                                  onClick={() => handlePickAiStill(activePickerShot, aiItem.id)}
                                  title="Arrastra hacia Plano 1, 2 o 3 o haz clic para usar"
                                  className={`group relative overflow-hidden rounded-xl border text-left transition cursor-grab active:cursor-grabbing ${
                                    inThisShot
                                      ? 'border-[#FFC557] ring-2 ring-[#FFC557]/40'
                                      : 'border-[#FFC557]/25 hover:border-[#FFC557]'
                                  }`}
                                >
                                  <div className="relative aspect-video w-full overflow-hidden bg-black">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={aiItem.url}
                                      alt={`Recreación IA #${aiItem.index}`}
                                      loading="lazy"
                                      draggable={false}
                                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                    />
                                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/25" />
                                    <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FFC557]">
                                      <Sparkles className="h-2.5 w-2.5" /> IA #{aiItem.index}
                                    </span>
                                    <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                                      {inThisShot ? (
                                        <span className="inline-flex items-center gap-0.5 rounded bg-[#FFC557] px-1.5 py-0.5 text-[9.5px] font-bold text-[#111428] shadow">
                                          <Check className="h-2.5 w-2.5" />
                                          {activePickerShot.id} · P{curSlotIdx + 1}
                                        </span>
                                      ) : (
                                        <span className="rounded bg-[#FF6F57] px-1.5 py-0.5 text-[9.5px] font-bold text-white opacity-0 transition group-hover:opacity-100">
                                          + Arrastrar
                                        </span>
                                      )}
                                    </div>
                                    <div className="absolute right-2 bottom-1.5 left-2 flex items-center justify-between gap-1 text-[10px] text-zinc-200">
                                      <span className="truncate font-medium">Still video IA</span>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleDeleteAiCatalogStill(aiItem.id);
                                        }}
                                        title="Eliminar esta recreación IA del catálogo"
                                        className="rounded bg-black/75 p-1 text-zinc-300 opacity-0 transition group-hover:opacity-100 hover:bg-rose-600 hover:text-white cursor-pointer"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {matchedSections.map(({ loc, shots }) => {
                        const isSuggested = activePickerShot.catalogSectionId === loc.id;
                        return (
                          <div
                            key={loc.id}
                            id={`picker-sec-${loc.id}`}
                            className="scroll-mt-3"
                          >
                            <div
                              className={`mb-2.5 flex items-center justify-between border-b pb-1.5 ${
                                isSuggested ? 'border-[#FFC557]/50' : 'border-white/10'
                              }`}
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-sm font-bold text-[#FF6F57]">
                                  {String(loc.index).padStart(2, '0')}
                                </span>
                                <h4 className="text-sm font-bold text-white">{loc.defaultTitle}</h4>
                                {isSuggested && (
                                  <span className="rounded-full bg-[#FFC557]/20 border border-[#FFC557]/45 px-2 py-0.5 text-[10px] font-bold text-[#FFE09A]">
                                    Locación de {activePickerShot.id}
                                  </span>
                                )}
                              </div>
                              <span className="font-mono text-[11px] text-zinc-500">
                                {shots.length} fotos
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-3 2xl:grid-cols-4">
                              {shots.map((s) => {
                                const curSlotIdx = activePlanos.findIndex(
                                  (p) => p.catalogId === s.id
                                );
                                const inThisShot = curSlotIdx >= 0;
                                const allUsedIn = catalogUsageMap.get(s.id) || [];
                                const usedInOthers = allUsedIn.filter(
                                  (sid) => sid !== activePickerShot.id
                                );

                                return (
                                  <div
                                    key={s.id}
                                    draggable
                                    onDragStart={(e) => {
                                      e.dataTransfer.effectAllowed = 'copyMove';
                                      e.dataTransfer.setData('text/plain', `cat:${s.id}`);
                                      setDraggingCatalogId(s.id);
                                      setDraggingSeqChip(null);
                                      // Auto-switch left dock to Planos so drop slots 1-3 appear immediately!
                                      if (studioTab !== 'planos') setStudioTab('planos');
                                    }}
                                    onDragEnd={() => {
                                      setDraggingCatalogId(null);
                                      setDragOverSlotIdx(null);
                                    }}
                                    onClick={() => handlePickCatalogPhoto(activePickerShot, s.id)}
                                    title="Arrastra hacia Plano 1, 2 o 3 en la barra izquierda, o haz clic para agregar"
                                    className={`group relative overflow-hidden rounded-xl border text-left transition cursor-grab active:cursor-grabbing ${
                                      inThisShot
                                        ? 'border-[#FFC557] ring-2 ring-[#FFC557]/35'
                                        : usedInOthers.length > 0
                                          ? 'border-sky-400/45 hover:border-[#FFC557]/75'
                                          : 'border-white/10 hover:border-[#FFC557]/75'
                                    }`}
                                  >
                                    <div className="relative aspect-video w-full overflow-hidden bg-black">
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={s.src}
                                        alt={`#${s.id} ${s.clipName}`}
                                        loading="lazy"
                                        draggable={false}
                                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                      />
                                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/25" />
                                      <span className="absolute top-1.5 left-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FFC557]">
                                        #{s.id}
                                      </span>

                                      {/* Real-Time Toma Usage Badges */}
                                      <div className="absolute top-1.5 right-1.5 flex flex-col items-end gap-1">
                                        {inThisShot && (
                                          <span className="inline-flex items-center gap-0.5 rounded bg-[#FFC557] px-1.5 py-0.5 text-[9.5px] font-bold text-[#111428] shadow">
                                            <Check className="h-2.5 w-2.5" />
                                            {activePickerShot.id} · P{curSlotIdx + 1}
                                          </span>
                                        )}
                                        {usedInOthers.length > 0 && (
                                          <span className="rounded bg-sky-500/90 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-white shadow">
                                            En {usedInOthers.join(', ')}
                                          </span>
                                        )}
                                        {!inThisShot && usedInOthers.length === 0 && (
                                          <span className="rounded bg-[#FF6F57] px-1.5 py-0.5 text-[9.5px] font-bold text-white opacity-0 transition group-hover:opacity-100">
                                            + Arrastrar / Clic
                                          </span>
                                        )}
                                      </div>

                                      <div className="absolute right-2 bottom-1.5 left-2 flex items-center justify-between gap-1 text-[10px] text-zinc-200">
                                        <span className="truncate font-medium">{s.clipName}</span>
                                        <div className="flex shrink-0 items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              const fakeOpt: EffectiveShotOption = {
                                                id: `cat-${s.id}`,
                                                label: `#${s.id} · ${loc.defaultTitle}`,
                                                src: s.src,
                                                catalogId: s.id,
                                                catalogShotKey: `${loc.id}:${s.id}`,
                                              };
                                              handleToggleCatalogVeto(activePickerShot, fakeOpt);
                                            }}
                                            title="Quitar esta foto del catálogo (recuperable en Studio)"
                                            className="rounded bg-black/75 p-1 text-zinc-300 opacity-0 transition group-hover:opacity-100 hover:bg-rose-600 hover:text-white cursor-pointer"
                                          >
                                            <Ban className="h-3 w-3" />
                                          </button>
                                          <span className="rounded bg-white/15 px-1 py-0.2 text-[9px] uppercase">
                                            {s.defaultShotType}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* UNIFIED ADAPTIVE CINEMA SIDE-PEEK CAROUSEL MODAL (True 16:9 Split Layout + Directional Grow/Shrink Transitions!) */}
      {scriptPreviewShotId && (() => {
        const rawShot = STORYBOARD_SHOTS.find((s) => s.id === scriptPreviewShotId);
        if (!rawShot) return null;
        const shotIdx = STORYBOARD_SHOTS.findIndex((s) => s.id === scriptPreviewShotId);
        const effShot = getEffectiveShot(rawShot);
        const scene = STORYBOARD_SCENES.find((sc) => sc.id === rawShot.sceneId);
        const th = scene ? SCENE_THEMES[scene.theme] : SCENE_THEMES.amber;
        const { isSequence, sequenceOptions, activePlanos } = getActiveSequence(rawShot);
        const primaryOpt = activePlanos[0];
        const status = shotStates[rawShot.id]?.approvalStatus || 'pending';

        const prevShot =
          STORYBOARD_SHOTS[(shotIdx - 1 + STORYBOARD_SHOTS.length) % STORYBOARD_SHOTS.length];
        const nextShot = STORYBOARD_SHOTS[(shotIdx + 1) % STORYBOARD_SHOTS.length];
        const prevEff = getEffectiveShot(prevShot);
        const nextEff = getEffectiveShot(nextShot);
        const prevScene = STORYBOARD_SCENES.find((sc) => sc.id === prevShot.sceneId);
        const nextScene = STORYBOARD_SCENES.find((sc) => sc.id === nextShot.sceneId);
        const prevTh = prevScene ? SCENE_THEMES[prevScene.theme] : SCENE_THEMES.amber;
        const nextTh = nextScene ? SCENE_THEMES[nextScene.theme] : SCENE_THEMES.amber;
        const prevThumb = getActiveSequence(prevShot).activePlanos[0]?.src || '';
        const nextThumb = getActiveSequence(nextShot).activePlanos[0]?.src || '';

        const enterStageAnimClass =
          previewNavDir === 'next'
            ? 'animate-mango-stage-enter-next'
            : previewNavDir === 'prev'
              ? 'animate-mango-stage-enter-prev'
              : 'animate-mango-modal';

        const locMap = new Map<string, { locId: string; label: string; ids: number[] }>();
        for (const p of activePlanos) {
          if (!p.catalogId) continue;
          const info = CATALOG_SHOT_INDEX.get(p.catalogId);
          if (!info) continue;
          const existing = locMap.get(info.locId);
          if (existing) {
            if (!existing.ids.includes(p.catalogId)) existing.ids.push(p.catalogId);
          } else {
            locMap.set(info.locId, {
              locId: info.locId,
              label: `${String(info.locIndex).padStart(2, '0')}. ${info.locTitle}`,
              ids: [p.catalogId],
            });
          }
        }
        const locEntries = Array.from(locMap.values());

        return (
          <div
            className="animate-mango-backdrop fixed inset-0 z-[54] flex items-center justify-center bg-[#04050A]/86 p-2 backdrop-blur-md sm:p-4 overscroll-contain print:hidden"
            onClick={() => {
              setPreviewNavDir(null);
              setScriptPreviewShotId(null);
            }}
          >
            <div className="relative flex w-[96vw] max-w-[2160px] items-center justify-center gap-3 xl:gap-5">
              {/* LEFT SIDE-PEEK CARD (Previous Toma — 2x larger & legible!) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigatePreviewShot(prevShot.id, 'prev');
                }}
                title={`Ir a toma anterior (${prevShot.id})`}
                className={`hidden xl:flex w-[320px] 2xl:w-[410px] shrink-0 flex-col overflow-hidden rounded-3xl border ${prevTh.wrapperBorder} bg-[#0E1018]/92 text-left opacity-55 scale-[0.94] shadow-2xl transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-95 hover:scale-[0.98] cursor-pointer`}
              >
                <div className="relative aspect-video w-full overflow-hidden bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={prevThumb}
                    alt={prevEff.id}
                    className="h-full w-full object-cover"
                  />
                  <span
                    className={`absolute top-2.5 left-2.5 rounded-md px-2 py-0.5 text-[10.5px] font-extrabold uppercase ${prevTh.badgeBg}`}
                  >
                    {prevScene?.number}
                  </span>
                  <span className="absolute right-2.5 bottom-2.5 rounded-md bg-black/82 px-2 py-0.5 font-mono text-[11px] font-bold text-[#FFC557]">
                    {prevEff.id}
                  </span>
                </div>
                <div className="space-y-2 p-4">
                  <div className="line-clamp-2 text-sm font-bold text-white">{prevEff.title}</div>
                  <p className="line-clamp-3 text-xs italic leading-relaxed text-zinc-300">
                    {prevEff.scriptLine}
                  </p>
                </div>
              </button>

              {/* FLOATING LEFT ARROW */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigatePreviewShot(prevShot.id, 'prev');
                }}
                aria-label="Toma anterior (Flecha izquierda)"
                title={`Anterior: ${prevShot.id} (←)`}
                className="fixed left-2 top-1/2 z-30 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-[#0B0D14]/90 text-white shadow-2xl backdrop-blur transition-all duration-200 hover:scale-110 active:scale-95 hover:border-[#FFC557] hover:bg-[#FFC557] hover:text-[#111428] sm:static sm:translate-y-0 sm:h-12 sm:w-12 shrink-0 cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              {/* CENTER MAIN LARGE VERTICAL CINEMA CARD (Zero-glitch single directional transition + larger responsive width!) */}
              <div className="relative flex w-full max-w-[1160px] 2xl:max-w-[1260px] items-center justify-center">
                <div
                  key={rawShot.id}
                  onClick={(e) => e.stopPropagation()}
                  className={`relative z-20 flex max-h-[93dvh] w-full flex-col overflow-hidden rounded-3xl border ${th.wrapperBorder} bg-[#0E1018] shadow-2xl ${enterStageAnimClass}`}
                >
                  {/* Scene-Colored Header */}
                  <div
                    className={`flex items-center justify-between gap-2 border-b ${th.stickyBorder} bg-gradient-to-r ${th.stickyBg} px-4 py-2.5 sm:px-6`}
                  >
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      {scene && (
                        <span
                          className={`rounded-md px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider ${th.badgeBg}`}
                        >
                          {scene.number}
                        </span>
                      )}
                      <span className="font-mono text-xs font-bold text-[#FFC557]">
                        {effShot.id} · {effShot.timecode}
                      </span>
                      {scene && (
                        <span className="hidden truncate text-xs font-semibold text-zinc-200 sm:inline">
                          — {scene.chapterName}
                        </span>
                      )}
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          ROLE_BADGE_STYLES[effShot.visualRole]
                        }`}
                      >
                        {effShot.visualRole}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-zinc-300">
                        {shotIdx + 1} / {STORYBOARD_SHOTS.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewNavDir(null);
                          setScriptPreviewShotId(null);
                        }}
                        title="Cerrar (Esc)"
                        className="rounded-lg border border-white/15 bg-black/30 p-1.5 text-zinc-200 transition hover:bg-white/15 hover:text-white active:scale-95 cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* VERTICAL BODY: True 16:9 Media Top + Generous Editorial Info Below (overscroll-contain prevents background bleed!) */}
                  <div className="flex-1 overflow-y-auto overscroll-contain">
                    {/* MEDIA STAGE — 100% authentic 16:9 (3 planos uses exact 2fr:1fr height-matched cinema grid!) */}
                    <div className="relative w-full bg-[#07080D] p-2 sm:p-2.5">
                      {isSequence ? (
                        sequenceOptions.length === 3 ? (
                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-[2fr_1fr]">
                            {/* Plano 1 — Large Hero 16:9 Left (exact same height as 2 stacked 16:9 right!) */}
                            <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={sequenceOptions[0].src}
                                alt={`${effShot.id} Plano 1`}
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute bottom-2 left-2 rounded-md bg-black/82 px-2 py-0.5 text-[11px] font-bold text-[#FFC557] backdrop-blur-sm">
                                Plano 1 {sequenceOptions[0].catalogId ? `· #${sequenceOptions[0].catalogId}` : ''}
                              </span>
                            </div>
                            {/* Planos 2 & 3 — Stacked True 16:9 Right */}
                            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-1">
                              {[sequenceOptions[1], sequenceOptions[2]].map((sq, sIdx) => (
                                <div
                                  key={sq.id}
                                  className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black"
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={sq.src}
                                    alt={`${effShot.id} Plano ${sIdx + 2}`}
                                    className="h-full w-full object-cover"
                                  />
                                  <span className="absolute bottom-1.5 left-1.5 rounded-md bg-black/82 px-1.5 py-0.5 text-[10.5px] font-bold text-[#FFC557] backdrop-blur-sm">
                                    Plano {sIdx + 2} {sq.catalogId ? `· #${sq.catalogId}` : ''}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : (
                          /* 2 Planos — Side-by-Side True 16:9 Frames */
                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            {sequenceOptions.map((sq, sIdx) => (
                              <div
                                key={sq.id}
                                className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={sq.src}
                                  alt={`${effShot.id} Plano ${sIdx + 1}`}
                                  className="h-full w-full object-cover"
                                />
                                <span className="absolute bottom-2 left-2 rounded-md bg-black/82 px-2 py-0.5 text-[11px] font-bold text-[#FFC557] backdrop-blur-sm">
                                  Plano {sIdx + 1} {sq.catalogId ? `· #${sq.catalogId}` : ''}
                                </span>
                              </div>
                            ))}
                          </div>
                        )
                      ) : (
                        /* Single Large 16:9 Cinema Frame */
                        <div className="relative mx-auto aspect-video max-h-[47vh] w-full overflow-hidden rounded-xl border border-white/10 bg-black">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={primaryOpt?.src || ''}
                            alt={effShot.title}
                            className="h-full w-full object-cover"
                          />
                          {primaryOpt?.catalogId && (
                            <span className="absolute bottom-2 left-2 rounded-md bg-black/82 px-2 py-0.5 font-mono text-[11px] font-bold text-[#FFC557] backdrop-blur-sm">
                              #{primaryOpt.catalogId}
                            </span>
                          )}
                        </div>
                      )}

                      {isSequence && (
                        <span className="absolute top-4 right-4 inline-flex items-center gap-1 rounded-md border border-[#FFC557]/45 bg-black/82 px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#FFE09A] backdrop-blur">
                          <Layers className="h-3.5 w-3.5 text-[#FFC557]" />
                          {sequenceOptions.length} planos
                        </span>
                      )}
                    </div>

                    {/* INFO SECTION BELOW (Large readable typography + unified Location style!) */}
                    <div className="space-y-3.5 p-5 sm:px-6 sm:py-5">
                      <div>
                        <h3 className="text-xl font-bold leading-snug text-white sm:text-2xl">
                          {effShot.title}
                        </h3>
                        <div
                          className={`mt-2.5 rounded-xl border ${th.wrapperBorder} border-l-[3px] ${th.quoteBorder} bg-white/[0.04] px-4 py-3 text-base font-medium italic leading-relaxed text-white sm:text-[17px]`}
                        >
                          {isSequence && effShot.scriptBeats && effShot.scriptBeats.length > 1 ? (
                            <div className="space-y-1.5">
                              {effShot.scriptBeats.map((beat, bIdx) => (
                                <div key={bIdx} className="flex items-start gap-2">
                                  <span
                                    className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-bold not-italic ${th.badgeBg}`}
                                  >
                                    {bIdx + 1}
                                  </span>
                                  <span>{beat}</span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            effShot.scriptLine
                          )}
                        </div>
                      </div>

                      <p className="text-sm leading-relaxed text-zinc-200 sm:text-[15px]">
                        {effShot.visualAction}
                      </p>

                      {/* Unified Location(s) + Gráficos / Editor */}
                      <div className="grid grid-cols-1 gap-3 border-t border-white/[0.08] pt-3.5 text-xs text-zinc-300 md:grid-cols-2">
                        <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
                          {locEntries.length > 1 ? (
                            <div className="flex items-start gap-1.5">
                              <MapPin className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${th.accentText}`} />
                              <span className="flex-1 leading-relaxed">
                                <strong className="text-white">Locaciones:</strong>{' '}
                                {locEntries.map((le, idx) => (
                                  <React.Fragment key={le.locId}>
                                    {idx > 0 && <span className="text-zinc-500"> · </span>}
                                    <a
                                      href={`${STORYBOARD_META.catalogHref}?focus=${le.ids.join(',')}#${le.locId}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-0.5 text-zinc-200 underline decoration-white/25 underline-offset-2 transition hover:text-[#FFE09A] hover:decoration-[#FFC557]"
                                    >
                                      <span>{le.label}</span>
                                      <ExternalLink className="h-2.5 w-2.5 shrink-0 text-zinc-500" />
                                    </a>
                                  </React.Fragment>
                                ))}
                              </span>
                            </div>
                          ) : (
                            <a
                              href={`${STORYBOARD_META.catalogHref}${
                                locEntries[0]?.ids.length ? `?focus=${locEntries[0].ids.join(',')}` : ''
                              }#${locEntries[0]?.locId || effShot.catalogSectionId || ''}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="group/loc flex items-start gap-1.5 transition"
                            >
                              <MapPin className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${th.accentText}`} />
                              <span className="flex-1">
                                <strong className="text-white">Locación:</strong>{' '}
                                <span className="text-zinc-200 underline decoration-white/25 underline-offset-2 group-hover/loc:text-[#FFE09A]">
                                  {effShot.locationName}
                                </span>
                              </span>
                              <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 text-zinc-500 group-hover/loc:text-[#FFC557]" />
                            </a>
                          )}
                        </div>

                        <div className="rounded-xl border border-violet-400/25 bg-violet-500/[0.09] p-3 text-xs">
                          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-violet-300">
                            <Wand2 className="h-3 w-3" />
                            <span>Gráficos / Editor</span>
                          </div>
                          <p className="mt-1 whitespace-pre-line leading-relaxed text-violet-100">
                            {getEffectiveEditorNote(rawShot)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Action Footer: Aprobar + Requiere ajuste + Keyboard Hint + Editor de Multitoma */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#121420] px-4 py-3 sm:px-6">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleSetApproval(
                            rawShot.id,
                            status === 'approved' ? 'pending' : 'approved'
                          )
                        }
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition active:scale-95 cursor-pointer ${
                          status === 'approved'
                            ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                            : 'border-white/12 bg-white/[0.04] text-zinc-200 hover:border-emerald-400/40 hover:text-emerald-200'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{status === 'approved' ? 'Aprobada' : 'Aprobar'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleSetApproval(
                            rawShot.id,
                            status === 'changes' ? 'pending' : 'changes'
                          )
                        }
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition active:scale-95 cursor-pointer ${
                          status === 'changes'
                            ? 'border-[#FFC557] bg-[#FFC557]/25 text-[#FFE09A]'
                            : 'border-[#FFC557]/40 bg-[#FFC557]/10 text-[#FFE09A] hover:border-[#FFC557] hover:bg-[#FFC557]/20'
                        }`}
                      >
                        <Flag className="h-3.5 w-3.5 text-[#FFC557]" />
                        <span>{status === 'changes' ? 'Requiere ajuste ✓' : 'Requiere ajuste'}</span>
                      </button>
                    </div>

                    <span className="hidden font-mono text-[11px] text-zinc-500 md:inline">
                      ← → para recorrer tomas · Esc para cerrar
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        setPreviewNavDir(null);
                        setScriptPreviewShotId(null);
                        openCatalogPickerForShot(rawShot, 'planos');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FF6F57] to-[#FFC557] px-4 py-2 text-xs font-bold text-[#111428] shadow transition hover:brightness-105 active:scale-95 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Editor de Multitoma</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* FLOATING RIGHT ARROW */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigatePreviewShot(nextShot.id, 'next');
                }}
                aria-label="Siguiente toma (Flecha derecha)"
                title={`Siguiente: ${nextShot.id} (→)`}
                className="fixed right-2 top-1/2 z-30 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-[#0B0D14]/90 text-white shadow-2xl backdrop-blur transition-all duration-200 hover:scale-110 active:scale-95 hover:border-[#FFC557] hover:bg-[#FFC557] hover:text-[#111428] sm:static sm:translate-y-0 sm:h-12 sm:w-12 shrink-0 cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>

              {/* RIGHT SIDE-PEEK CARD (Next Toma — 2x larger & legible!) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigatePreviewShot(nextShot.id, 'next');
                }}
                title={`Ir a siguiente toma (${nextShot.id})`}
                className={`hidden xl:flex w-[320px] 2xl:w-[410px] shrink-0 flex-col overflow-hidden rounded-3xl border ${nextTh.wrapperBorder} bg-[#0E1018]/92 text-left opacity-55 scale-[0.94] shadow-2xl transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-95 hover:scale-[0.98] cursor-pointer`}
              >
                <div className="relative aspect-video w-full overflow-hidden bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={nextThumb}
                    alt={nextEff.id}
                    className="h-full w-full object-cover"
                  />
                  <span
                    className={`absolute top-2.5 left-2.5 rounded-md px-2 py-0.5 text-[10.5px] font-extrabold uppercase ${nextTh.badgeBg}`}
                  >
                    {nextScene?.number}
                  </span>
                  <span className="absolute right-2.5 bottom-2.5 rounded-md bg-black/82 px-2 py-0.5 font-mono text-[11px] font-bold text-[#FFC557]">
                    {nextEff.id}
                  </span>
                </div>
                <div className="space-y-2 p-4">
                  <div className="line-clamp-2 text-sm font-bold text-white">{nextEff.title}</div>
                  <p className="line-clamp-3 text-xs italic leading-relaxed text-zinc-300">
                    {nextEff.scriptLine}
                  </p>
                </div>
              </button>
            </div>
          </div>
        );
      })()}

      {/* One-Time Confidentiality / Privacy Notice Modal ("Acepto") — Responsive mobile-safe logos! */}
      {privacyModalOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-[#04050A]/88 p-4 backdrop-blur-lg print:hidden">
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-[#10131D] p-5 shadow-2xl sm:p-7">
            <div className="flex items-center justify-center gap-2.5 px-1 sm:gap-3.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={STORYBOARD_META.agencyLogo}
                alt="MANGOAMARGO"
                className="h-3.5 max-w-[44%] w-auto object-contain opacity-95 sm:h-5"
              />
              <span className="h-4 w-px shrink-0 bg-white/20 sm:h-5" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={STORYBOARD_META.clientLogo}
                alt="Zinc Nacional"
                className="h-4 max-w-[42%] w-auto object-contain sm:h-6"
              />
            </div>

            <div className="mt-5 flex justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFC557]/35 bg-[#FFC557]/12 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FFE09A]">
                <Lock className="h-3.5 w-3.5 text-[#FFC557]" />
                <span>App de Uso Privado</span>
              </span>
            </div>

            <h2 className="mt-4 text-center text-lg font-bold text-white">
              Contenido estrictamente confidencial
            </h2>

            <p className="mt-2.5 text-center text-xs leading-relaxed text-zinc-300 sm:text-[13px]">
              {STORYBOARD_META.privacyNotice}
            </p>

            <button
              type="button"
              onClick={acceptPrivacyNotice}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6F57] to-[#FFC557] px-5 py-3 text-sm font-bold text-[#111428] shadow-lg transition hover:brightness-105 active:scale-[0.98] cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>Acepto</span>
            </button>

            <p className="mt-3 text-center text-[10.5px] text-zinc-500">
              Este aviso se muestra una sola vez en este dispositivo.
            </p>
          </div>
        </div>
      )}

      {/* Profile Picker: Sara / Invitado (1-tap) + David (cryptographically verified via Studio Admin session!) */}
      {nameModalOpen && (
        <div
          className="animate-mango-backdrop fixed inset-0 z-[60] flex items-center justify-center bg-[#05050A]/75 p-4 backdrop-blur-sm print:hidden"
          onClick={() => {
            setNameModalOpen(false);
            setGuestMode(false);
            setAdminLoginMode(false);
            setAdminPasswordDraft('');
            setAdminLoginError('');
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-mango-modal w-full max-w-sm rounded-2xl border border-white/15 bg-[#10131D] p-5 shadow-2xl"
          >
            <h3 className="text-base font-bold text-white">¿Quién está revisando?</h3>
            <p className="mt-1 text-xs text-zinc-400">
              Elige tu perfil una sola vez para guardar tus selecciones, aprobaciones e historial.
            </p>

            {adminLoginMode ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!adminPasswordDraft.trim() || verifyingAdmin) return;
                  setVerifyingAdmin(true);
                  setAdminLoginError('');
                  try {
                    const res = await fetch('/api/auth/login', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ password: adminPasswordDraft }),
                    });
                    if (!res.ok) {
                      setAdminLoginError('Contraseña de Mango Admin incorrecta');
                      return;
                    }
                    setIsVerifiedAdmin(true);
                    setAdminLoginMode(false);
                    setAdminPasswordDraft('');
                    selectProfileIdentity('David (MANGOAMARGO)');
                    showToast('Identidad verificada · Bienvenido, David ✓');
                  } finally {
                    setVerifyingAdmin(false);
                  }
                }}
                className="mt-4"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FFC557]">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Verificación de administrador (David)</span>
                </div>
                <p className="mt-1 text-[11px] text-zinc-400">
                  Ingresa tu contraseña de Mango Admin una sola vez en este dispositivo.
                </p>
                <input
                  type="password"
                  autoFocus
                  value={adminPasswordDraft}
                  onChange={(e) => setAdminPasswordDraft(e.target.value)}
                  placeholder="Contraseña de Mango Admin"
                  className="mt-2.5 w-full rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF6F57] focus:outline-none"
                />
                {adminLoginError && (
                  <p className="mt-1.5 text-[11px] text-rose-400">{adminLoginError}</p>
                )}
                <div className="mt-4 flex justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAdminLoginMode(false);
                      setAdminLoginError('');
                      setAdminPasswordDraft('');
                    }}
                    className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-400 hover:text-white cursor-pointer"
                  >
                    ← Volver
                  </button>
                  <button
                    type="submit"
                    disabled={!adminPasswordDraft.trim() || verifyingAdmin}
                    className="rounded-lg bg-gradient-to-r from-[#FF6F57] to-[#FFC557] px-4 py-1.5 text-xs font-semibold text-[#111428] disabled:opacity-40 cursor-pointer"
                  >
                    {verifyingAdmin ? 'Verificando…' : 'Verificar y entrar'}
                  </button>
                </div>
              </form>
            ) : !guestMode ? (
              <div className="mt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={() => selectProfileIdentity('Sara (Marketing)')}
                  className="flex w-full items-center justify-between rounded-xl border border-white/12 bg-white/[0.04] px-4 py-3 text-left transition hover:border-[#FFC557]/60 hover:bg-[#FFC557]/10 cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-bold text-white">Sara</div>
                    <div className="text-[11px] text-zinc-400">Marketing · Zinc Nacional</div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#FFC557]" />
                </button>

                <button
                  type="button"
                  onClick={() => setGuestMode(true)}
                  className="flex w-full items-center justify-between rounded-xl border border-white/12 bg-white/[0.04] px-4 py-3 text-left transition hover:border-sky-400/50 hover:bg-sky-500/10 cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-bold text-white">Invitado</div>
                    <div className="text-[11px] text-zinc-400">
                      Otro colaborador o directivo (especificar nombre)
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-sky-300" />
                </button>

                <div className="pt-1 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      if (isVerifiedAdmin) {
                        selectProfileIdentity('David (MANGOAMARGO)');
                      } else {
                        setAdminLoginMode(true);
                        setAdminLoginError('');
                        setAdminPasswordDraft('');
                      }
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.025] px-4 py-2.5 text-left transition hover:border-[#FF6F57]/60 hover:bg-[#FF6F57]/10 cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-200">
                        <Lock className="h-3 w-3 text-[#FF6F57]" />
                        <span>David · MANGOAMARGO</span>
                      </div>
                      <div className="text-[10.5px] text-zinc-400">
                        {isVerifiedAdmin
                          ? 'Sesión de Mango Admin verificada ✓'
                          : 'Protegido · Requiere contraseña de Mango Admin'}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#FF6F57]" />
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={confirmReviewerName} className="mt-4">
                <label className="block text-xs font-medium text-zinc-300">
                  Nombre y área del invitado
                </label>
                <input
                  type="text"
                  autoFocus
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="Ej. Carlos R. · Planta"
                  className="mt-2 w-full rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-[#FFC557] focus:outline-none"
                />
                <div className="mt-4 flex justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setGuestMode(false)}
                    className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-400 hover:text-white cursor-pointer"
                  >
                    ← Volver
                  </button>
                  <button
                    type="submit"
                    disabled={!nameDraft.trim()}
                    className="rounded-lg bg-gradient-to-r from-[#FF6F57] to-[#FFC557] px-4 py-1.5 text-xs font-semibold text-[#111428] disabled:opacity-40 cursor-pointer"
                  >
                    Continuar
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      </div>
      {/* ==================== END INTERACTIVE SCREEN APP ==================== */}

      {/* ==================== DEDICATED LANDSCAPE PDF LAYER (4 INK-SAVER CLEAN PDFs — NO HEAVY DARK BLOCKS, NO PRIVACY BANNER) ==================== */}
      <div className="hidden print:block bg-white text-zinc-900">
        {/* Shared Ink-Saver Editorial Print Header (used on first page of Escaleta, Rodaje, Guía) */}
        {activePrintDoc !== 'storyboard' && (
          <div className="mb-3 overflow-hidden rounded-xl border border-zinc-300 bg-white">
            <div className="h-1 w-full bg-gradient-to-r from-[#FF6F57] via-[#FFC557] to-[#FF6F57]" />
            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/wordmark-3.svg" alt="MANGOAMARGO" className="h-3.5 w-auto" />
                <span className="h-4 w-px bg-zinc-300" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/zinc-nacional-navy.png" alt="Zinc Nacional" className="h-4.5 w-auto" />
              </div>
              <div className="text-right">
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
                  {activePrintDoc === 'escaleta' &&
                    'Escaleta de producción en tabla · Formato horizontal'}
                  {activePrintDoc === 'rodaje' &&
                    'Plan de rodaje (4+1 días) · Formato horizontal'}
                  {activePrintDoc === 'guia' && 'Guía de preparación y consideraciones de rodaje'}
                </div>
                <div className="text-base font-extrabold text-zinc-950">
                  {STORYBOARD_META.heroMainTitle}{' '}
                  <span className="font-medium text-zinc-500">
                    · {STORYBOARD_META.proposalName}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PRINT PDF 1: STORYBOARD VISUAL — INK-SAVER CLEAN SLIDES (NO DUPLICATE SCENE SCRIPT, LARGER SCENE TITLES) */}
        {activePrintDoc === 'storyboard' && (
          <div>
            {(() => {
              const slides: Array<{
                key: string;
                scene: (typeof STORYBOARD_SCENES)[number];
                shots: StoryboardShot[];
                isFirstOfScene: boolean;
                isFirstOverall: boolean;
              }> = [];

              STORYBOARD_SCENES.forEach((scene) => {
                const sceneShots = STORYBOARD_SHOTS.filter((s) => s.sceneId === scene.id).map(
                  getEffectiveShot
                );
                for (let i = 0; i < sceneShots.length; i += 2) {
                  slides.push({
                    key: `${scene.id}-${i}`,
                    scene,
                    shots: sceneShots.slice(i, i + 2),
                    isFirstOfScene: i === 0,
                    isFirstOverall: slides.length === 0,
                  });
                }
              });

              return slides.map((slide, slideIdx) => (
                <div
                  key={slide.key}
                  className={slideIdx > 0 ? 'print-page-break' : ''}
                >
                  {/* Ink-Saver Slim Brand Bar */}
                  <div className="mb-2 border-b-2 border-zinc-800 pb-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/brand/wordmark-3.svg"
                          alt="MANGOAMARGO"
                          className="h-3 w-auto"
                        />
                        <span className="h-3.5 w-px bg-zinc-300" />
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/brand/zinc-nacional-navy.png"
                          alt="Zinc Nacional"
                          className="h-4 w-auto"
                        />
                        <span className="ml-2 text-[10.5px] font-semibold text-zinc-600">
                          {STORYBOARD_META.heroMainTitle}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[10px]">
                        <span className="font-semibold text-zinc-700">
                          {STORYBOARD_META.proposalName}
                        </span>
                        <span className="font-mono font-bold text-zinc-600">
                          Hoja {slideIdx + 1} / {slides.length}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Prominent Ink-Saver Scene Divider Header (Bigger Title, NO duplicated full scene script!) */}
                  <div className="mb-2.5 rounded-lg border border-zinc-300 border-l-4 border-l-[#FF6F57] bg-white px-3.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded border border-zinc-800 px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-zinc-950">
                          {slide.scene.number}
                          {!slide.isFirstOfScene ? ' (cont.)' : ''}
                        </span>
                        <span className="text-[15.5px] font-extrabold tracking-tight text-zinc-950">
                          {slide.scene.chapterName}
                        </span>
                        <span className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-[10px] font-bold text-zinc-700">
                          {slide.scene.shotsRange}
                        </span>
                        <span className="text-[11px] font-medium text-zinc-600">
                          · {slide.scene.speakerSubtitle}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-bold text-zinc-800">
                        {slide.scene.timeRange} ({slide.scene.durationLabel})
                      </span>
                    </div>
                    {slide.isFirstOfScene && (
                      <p className="mt-1 text-[10px] leading-snug text-zinc-700">
                        <strong className="text-zinc-950">
                          Observaciones ({slide.scene.shotsRange}):
                        </strong>{' '}
                        {slide.scene.sceneObservations}
                      </p>
                    )}
                  </div>

                  {/* 2 Large Cards Side-by-Side OR 1 Full-Width Panoramic Card if odd trailing shot */}
                  {slide.shots.length === 2 ? (
                    <div className="grid grid-cols-2 gap-4">
                      {slide.shots.map((shot) => {
                        const { option } = getActiveOption(shot);
                        const { isSequence, sequenceOptions } = getActiveSequence(shot);
                        return (
                          <article
                            key={shot.id}
                            className="print-keep-together flex flex-col overflow-hidden rounded-xl border border-zinc-300 bg-white"
                          >
                            <div className="relative w-full overflow-hidden bg-zinc-900">
                              {isSequence ? (
                                sequenceOptions.length === 3 ? (
                                  <div className="flex flex-col gap-[2px] bg-black">
                                    <div className="relative aspect-[16/8.2] w-full overflow-hidden">
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={sequenceOptions[0].src}
                                        alt={`${shot.id}-1`}
                                        className="h-full w-full object-cover"
                                      />
                                      <span className="absolute bottom-1 left-1 rounded bg-black/85 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#FFC557]">
                                        1
                                      </span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-[2px]">
                                      {sequenceOptions.slice(1, 3).map((sq, idx2) => (
                                        <div key={sq.id} className="relative aspect-video w-full overflow-hidden">
                                          {/* eslint-disable-next-line @next/next/no-img-element */}
                                          <img
                                            src={sq.src}
                                            alt={`${shot.id}-${idx2 + 2}`}
                                            className="h-full w-full object-cover"
                                          />
                                          <span className="absolute bottom-1 left-1 rounded bg-black/85 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#FFC557]">
                                            {idx2 + 2}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="grid aspect-video h-full w-full grid-cols-2 gap-[2px] bg-black">
                                    {sequenceOptions.map((sq, sqIdx) => (
                                      <div key={sq.id} className="relative h-full w-full overflow-hidden">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                          src={sq.src}
                                          alt={`${shot.id}-${sqIdx + 1}`}
                                          className="h-full w-full object-cover"
                                        />
                                        <span className="absolute bottom-1 left-1 rounded bg-black/85 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#FFC557]">
                                          {sqIdx + 1}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )
                              ) : (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={option?.src || ''}
                                  alt={shot.id}
                                  className="aspect-video h-full w-full object-cover"
                                />
                              )}
                              <span className="absolute left-2 top-2 rounded-md bg-black/85 px-2 py-0.5 font-mono text-[11px] font-bold text-[#FFC557]">
                                {shot.id} · {shot.timecode}
                              </span>
                              {isSequence ? (
                                <span className="absolute right-2 top-2 rounded-md bg-black/85 px-2 py-0.5 text-[9.5px] font-bold uppercase text-[#FFC557]">
                                  Secuencia · {sequenceOptions.length} planos
                                </span>
                              ) : (
                                option?.isConcept && (
                                  <span className="absolute right-2 top-2 rounded-md bg-[#FFC557] px-2 py-0.5 text-[9.5px] font-bold uppercase text-[#111428]">
                                    Concepto visual
                                  </span>
                                )
                              )}
                            </div>

                            <div className="flex flex-1 flex-col p-3.5">
                              <div className="flex items-center justify-between gap-2 text-[10px]">
                                <span className="rounded-full border border-zinc-300 bg-zinc-100 px-2 py-0.5 font-bold text-zinc-800">
                                  {shot.visualRole}
                                </span>
                                <span className="truncate font-mono text-zinc-600">
                                  {isSequence
                                    ? sequenceOptions
                                        .map((o, i) => `${i + 1}:${o.catalogId ? `#${o.catalogId}` : o.label}`)
                                        .join(' → ')
                                    : option?.label}
                                </span>
                              </div>

                              <h3 className="mt-1.5 text-[14px] font-bold leading-snug text-zinc-950">
                                {shot.title}
                              </h3>

                              {/* Larger, high-prominence script line per Toma */}
                              <p className="mt-2 rounded-lg border border-amber-300 border-l-[3px] border-l-[#FF6F57] bg-amber-50 px-3 py-2 text-[13px] font-semibold italic leading-snug text-zinc-950">
                                {shot.scriptLine}
                              </p>

                              <p className="mt-2 text-[11.5px] leading-relaxed text-zinc-800">
                                {shot.visualAction}
                              </p>

                              <div className="mt-auto space-y-1.5 border-t border-zinc-200 pt-2 text-[11px] leading-snug text-zinc-700">
                                <div>
                                  <strong className="text-zinc-950">Locación:</strong>{' '}
                                  {shot.locationName}
                                </div>
                                <div className="rounded bg-violet-50 px-2.5 py-1.5 text-violet-950">
                                  <strong className="text-violet-950">Gráficos / Editor:</strong>{' '}
                                  <span className="whitespace-pre-line">
                                    {getEffectiveEditorNote(shot)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    /* Odd single shot: Full-width panoramic 2-column layout (zero blank half-page!) */
                    slide.shots.map((shot) => {
                      const { option } = getActiveOption(shot);
                      return (
                        <article
                          key={shot.id}
                          className="print-keep-together grid grid-cols-12 overflow-hidden rounded-xl border border-zinc-300 bg-white"
                        >
                          <div className="relative col-span-7 aspect-video w-full overflow-hidden bg-zinc-900">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={option?.src || ''}
                              alt={shot.id}
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute left-2.5 top-2.5 rounded-md bg-black/85 px-2.5 py-1 font-mono text-[12px] font-bold text-[#FFC557]">
                              {shot.id} · {shot.timecode}
                            </span>
                            {option?.isConcept && (
                              <span className="absolute right-2.5 top-2.5 rounded-md bg-[#FFC557] px-2.5 py-1 text-[10px] font-bold uppercase text-[#111428]">
                                Concepto visual
                              </span>
                            )}
                          </div>

                          <div className="col-span-5 flex flex-col justify-between p-5">
                            <div>
                              <div className="flex items-center justify-between gap-2 text-[10.5px]">
                                <span className="rounded-full border border-zinc-300 bg-zinc-100 px-2.5 py-0.5 font-bold text-zinc-800">
                                  {shot.visualRole}
                                </span>
                                <span className="font-mono text-zinc-600">{option?.label}</span>
                              </div>

                              <h3 className="mt-2.5 text-[16px] font-bold leading-snug text-zinc-950">
                                {shot.title}
                              </h3>

                              <p className="mt-3 rounded-lg border border-amber-300 border-l-4 border-l-[#FF6F57] bg-amber-50 px-3.5 py-2.5 text-[14px] font-semibold italic leading-snug text-zinc-950">
                                {shot.scriptLine}
                              </p>

                              <p className="mt-3 text-[12.5px] leading-relaxed text-zinc-800">
                                {shot.visualAction}
                              </p>
                            </div>

                            <div className="mt-4 space-y-2 border-t border-zinc-200 pt-3 text-[11.5px] leading-snug text-zinc-700">
                              <div>
                                <strong className="text-zinc-950">Locación:</strong>{' '}
                                {shot.locationName}
                              </div>
                              <div className="rounded bg-violet-50 px-3 py-2 text-violet-950">
                                <strong className="text-violet-950">Gráficos / Editor:</strong>{' '}
                                <span className="whitespace-pre-line">
                                  {getEffectiveEditorNote(shot)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              ));
            })()}
          </div>
        )}

        {/* PRINT PDF 2: ESCALETA EN TABLA HORIZONTAL (Ink-Saver Light Headers + Prominent Scene Dividers) */}
        {activePrintDoc === 'escaleta' && (
          <table className="w-full border-collapse text-left text-[10.5px] leading-snug">
            <thead>
              <tr className="border-b-2 border-zinc-800 bg-zinc-100 text-[10px] font-bold uppercase tracking-wider text-zinc-950">
                <th className="border border-zinc-300 px-2 py-2">Toma / TC</th>
                <th className="border border-zinc-300 px-2 py-2">Frame elegido</th>
                <th className="border border-zinc-300 px-2 py-2">Título y guion</th>
                <th className="border border-zinc-300 px-2 py-2">Acción y encuadre</th>
                <th className="border border-zinc-300 px-2 py-2">Locación</th>
                <th className="border border-zinc-300 px-2 py-2">Gráficos / Notas Editor</th>
                <th className="border border-zinc-300 px-2 py-2">Tipo y pilares</th>
              </tr>
            </thead>
            <tbody>
              {STORYBOARD_SCENES.map((scene) => {
                const sceneShots = STORYBOARD_SHOTS.filter((x) => x.sceneId === scene.id);
                return (
                  <React.Fragment key={scene.id}>
                    <tr className="bg-zinc-100/90">
                      <td
                        colSpan={7}
                        className="border border-zinc-300 border-l-4 border-l-[#FF6F57] px-3 py-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded border border-zinc-800 bg-white px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-zinc-950">
                              {scene.number}
                            </span>
                            <span className="text-[13px] font-extrabold text-zinc-950">
                              {scene.chapterName}
                            </span>
                            <span className="text-[10.5px] font-medium text-zinc-600">
                              · {scene.speakerSubtitle}
                            </span>
                          </div>
                          <span className="font-mono text-[10.5px] font-bold text-zinc-700">
                            {scene.shotsRange} · {scene.timeRange} ({scene.durationLabel})
                          </span>
                        </div>
                      </td>
                    </tr>
                    {sceneShots.map((rawS) => {
                      const s = getEffectiveShot(rawS);
                      const { option } = getActiveOption(rawS);
                      return (
                        <tr key={s.id} className="align-top bg-white">
                          <td className="whitespace-nowrap border border-zinc-300 px-2 py-2 font-mono">
                            <div className="text-[11.5px] font-bold text-zinc-950">{s.id}</div>
                            <div className="text-[9.5px] text-zinc-700">{s.timecode}</div>
                            <div className="text-[9px] text-zinc-500">
                              {s.durationSec}s
                            </div>
                          </td>
                          <td className="w-28 border border-zinc-300 px-1.5 py-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={option?.src || ''}
                              alt={s.id}
                              className="aspect-video w-24 rounded object-cover"
                            />
                            <div className="mt-1 text-[8.5px] text-zinc-600">{option?.label}</div>
                          </td>
                          <td className="w-[22%] border border-zinc-300 px-2 py-2">
                            <div className="text-[11px] font-bold text-zinc-950">{s.title}</div>
                            <div className="mt-1 border-l-2 border-zinc-400 pl-2 text-[11px] font-semibold italic text-zinc-900">
                              {s.scriptLine}
                            </div>
                          </td>
                          <td className="w-[21%] border border-zinc-300 px-2 py-2 text-zinc-800">
                            {s.visualAction}
                          </td>
                          <td className="w-[14%] border border-zinc-300 px-2 py-2 text-zinc-800">
                            {s.locationName}
                          </td>
                          <td className="w-[18%] border border-zinc-300 px-2 py-2 text-zinc-800">
                            <div className="whitespace-pre-line text-[10px] leading-snug">
                              {getEffectiveEditorNote(s)}
                            </div>
                          </td>
                          <td className="w-[12%] border border-zinc-300 px-2 py-2">
                            <div className="inline-block rounded border border-zinc-300 bg-zinc-50 px-1.5 py-0.5 text-[9.5px] font-bold text-zinc-900">
                              {s.visualRole}
                            </div>
                            <div className="mt-1 text-[9px] text-zinc-600">
                              {scene.messagePillars.join(' · ')}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        )}

        {/* PRINT PDF 3: PLAN DE RODAJE 4+1 DÍAS + VALIDACIONES (Clean 3-page pagination, larger text) */}
        {activePrintDoc === 'rodaje' && (
          <div className="space-y-4">
            {/* Page 1: Days 1 & 2 */}
            <div className="grid grid-cols-2 gap-4">
              {SHOOT_DAYS.slice(0, 2).map((day) => (
                <div
                  key={day.day}
                  className="print-keep-together rounded-xl border border-zinc-300 bg-white p-4"
                >
                  <div className="flex items-center gap-2">
                    <span className="rounded border border-zinc-800 bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-zinc-950">
                      {day.day}
                    </span>
                    <h3 className="text-[13px] font-bold text-zinc-950">{day.title}</h3>
                  </div>
                  <p className="mt-1 text-[11px] text-zinc-600">{day.subtitle}</p>
                  <div className="mt-3 space-y-2.5">
                    {day.slots.map((slot) => (
                      <div
                        key={slot.time}
                        className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-[11px] leading-snug"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-amber-800">{slot.time}</span>
                          <span className="font-mono text-[10px] font-semibold text-zinc-700">
                            {slot.shots.join(' · ')}
                          </span>
                        </div>
                        <div className="mt-1 text-[11.5px] font-bold text-zinc-950">
                          {slot.zone}
                        </div>
                        <p className="mt-1 text-zinc-800">{slot.focus}</p>
                        <p className="mt-1.5 text-zinc-700">
                          <strong className="text-zinc-950">Coordinación:</strong>{' '}
                          {slot.coordinationNote}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Page 2: Days 3 & 4 */}
            <div className="print-page-break grid grid-cols-2 gap-4">
              {SHOOT_DAYS.slice(2, 4).map((day) => (
                <div
                  key={day.day}
                  className="print-keep-together rounded-xl border border-zinc-300 bg-white p-4"
                >
                  <div className="flex items-center gap-2">
                    <span className="rounded border border-zinc-800 bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-zinc-950">
                      {day.day}
                    </span>
                    <h3 className="text-[13px] font-bold text-zinc-950">{day.title}</h3>
                  </div>
                  <p className="mt-1 text-[11px] text-zinc-600">{day.subtitle}</p>
                  <div className="mt-3 space-y-2.5">
                    {day.slots.map((slot) => (
                      <div
                        key={slot.time}
                        className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-[11px] leading-snug"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-amber-800">{slot.time}</span>
                          <span className="font-mono text-[10px] font-semibold text-zinc-700">
                            {slot.shots.join(' · ')}
                          </span>
                        </div>
                        <div className="mt-1 text-[11.5px] font-bold text-zinc-950">
                          {slot.zone}
                        </div>
                        <p className="mt-1 text-zinc-800">{slot.focus}</p>
                        <p className="mt-1.5 text-zinc-700">
                          <strong className="text-zinc-950">Coordinación:</strong>{' '}
                          {slot.coordinationNote}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Page 3: Day 5 Buffer (distinct contingency page) */}
            <div className="print-page-break space-y-4">
              {SHOOT_DAYS.filter((d) => d.isBufferDay).map((day) => (
                <div
                  key={day.day}
                  className="print-keep-together rounded-xl border border-amber-400 bg-amber-50/70 p-4"
                >
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                    Bloque 02 · Día de respaldo y contingencia (opcional)
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded border border-zinc-800 bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-zinc-950">
                      {day.day}
                    </span>
                    <h3 className="text-[13.5px] font-bold text-zinc-950">{day.title}</h3>
                  </div>
                  <p className="mt-0.5 text-[11px] text-zinc-600">{day.subtitle}</p>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    {day.slots.map((slot) => (
                      <div
                        key={slot.time}
                        className="rounded-lg border border-zinc-200 bg-white p-3 text-[11px] leading-snug"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-amber-800">{slot.time}</span>
                          <span className="font-mono text-[10px] font-semibold text-zinc-700">
                            {slot.shots.join(' · ')}
                          </span>
                        </div>
                        <div className="mt-1 text-[11.5px] font-bold text-zinc-950">
                          {slot.zone}
                        </div>
                        <p className="mt-1 text-zinc-800">{slot.focus}</p>
                        <p className="mt-1.5 text-zinc-700">
                          <strong className="text-zinc-950">Coordinación:</strong>{' '}
                          {slot.coordinationNote}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PRINT PDF 4: GUÍA DE PREPARACIÓN DE RODAJE INDEPENDIENTE (2 balanced symmetric landscape pages) */}
        {activePrintDoc === 'guia' && (
          <div>
            {/* HOJA 1 / 2: Objetivo + Sección 1 (3 cols) + Sección 2 (2x2 + cintillo destacado) */}
            <div className="space-y-3.5">
              <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-[12px] leading-snug text-zinc-900">
                <strong className="text-zinc-950">Objetivo de esta guía:</strong> alinear a gerentes
                de área, seguridad industrial y personal participante antes de los días de filmación
                para garantizar una imagen impecable, uniforme y ágil durante todo el rodaje.
              </div>

              {/* Sección 1: 3 columnas horizontales (cero huecos!) */}
              {PREP_GUIDE_SECTIONS[0] && (
                <div className="print-keep-together rounded-xl border border-zinc-300 bg-white p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-[14.5px] font-bold text-zinc-950">
                      {PREP_GUIDE_SECTIONS[0].title}
                    </h3>
                    <span className="text-[11px] text-zinc-500">
                      {PREP_GUIDE_SECTIONS[0].subtitle}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-3.5">
                    {PREP_GUIDE_SECTIONS[0].items.map((item, i) => (
                      <div
                        key={i}
                        className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-[12px] leading-relaxed text-zinc-800"
                      >
                        <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#FF6F57]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#FF6F57]" />
                          Punto 1.{i + 1}
                        </div>
                        {renderRichText(item, 'font-bold text-zinc-950')}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Sección 2: 2x2 simétrico + cintillo destacado de recomendación */}
              {PREP_GUIDE_SECTIONS[1] && (
                <div className="print-keep-together rounded-xl border border-zinc-300 bg-white p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-[14.5px] font-bold text-zinc-950">
                      {PREP_GUIDE_SECTIONS[1].title}
                    </h3>
                    <span className="text-[11px] text-zinc-500">
                      {PREP_GUIDE_SECTIONS[1].subtitle}
                    </span>
                  </div>

                  {/* Highlighted recommendation banner (item 1 = juegos nuevos) */}
                  <div className="mt-3 rounded-lg border border-amber-300 border-l-4 border-l-[#FF6F57] bg-amber-50/90 px-3.5 py-2.5 text-[12px] leading-snug text-zinc-900">
                    {renderRichText(PREP_GUIDE_SECTIONS[1].items[1], 'font-bold text-zinc-950')}
                  </div>

                  {/* Remaining 4 items in exact 2x2 symmetric grid */}
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    {[
                      PREP_GUIDE_SECTIONS[1].items[0],
                      PREP_GUIDE_SECTIONS[1].items[2],
                      PREP_GUIDE_SECTIONS[1].items[3],
                      PREP_GUIDE_SECTIONS[1].items[4],
                    ]
                      .filter(Boolean)
                      .map((item, i) => (
                        <div
                          key={i}
                          className="flex items-start gap-2 rounded-lg border border-zinc-200 bg-zinc-50/80 p-3 text-[12px] leading-relaxed text-zinc-800"
                        >
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF6F57]" />
                          <span>{renderRichText(item, 'font-bold text-zinc-950')}</span>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>

            {/* HOJA 2 / 2: Ink-Saver Header + Secciones 3 y 4 lado a lado + Sección 5 en 3 columnas */}
            <div className="print-page-break space-y-3.5">
              <div className="flex items-center justify-between border-b-2 border-zinc-800 pb-1.5 text-zinc-900">
                <div className="flex items-center gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/brand/wordmark-3.svg" alt="MANGOAMARGO" className="h-3 w-auto" />
                  <span className="h-3.5 w-px bg-zinc-300" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/brand/zinc-nacional-navy.png" alt="Zinc Nacional" className="h-4 w-auto" />
                  <span className="ml-2 text-[10px] font-semibold text-zinc-600">
                    Guía de preparación y consideraciones de rodaje · {STORYBOARD_META.heroMainTitle}
                  </span>
                </div>
                <span className="font-mono text-[10px] font-bold text-zinc-600">Hoja 2 / 2</span>
              </div>

              {/* Secciones 3 y 4 lado a lado (misma altura visual) */}
              <div className="grid grid-cols-2 gap-4">
                {PREP_GUIDE_SECTIONS.slice(2, 4).map((sec) => (
                  <div
                    key={sec.id}
                    className="print-keep-together flex flex-col rounded-xl border border-zinc-300 bg-white p-4"
                  >
                    <h3 className="text-[14.5px] font-bold text-zinc-950">{sec.title}</h3>
                    <p className="mt-0.5 text-[11px] text-zinc-500">{sec.subtitle}</p>
                    <ul className="mt-3 space-y-2.5 text-[12px] leading-relaxed text-zinc-800">
                      {sec.items.map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF6F57]" />
                          <span>{renderRichText(item, 'font-bold text-zinc-950')}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Sección 5: 3 columnas horizontales limpias */}
              {PREP_GUIDE_SECTIONS[4] && (
                <div className="print-keep-together rounded-xl border border-zinc-300 bg-zinc-50/80 p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-[14.5px] font-bold text-zinc-950">
                      {PREP_GUIDE_SECTIONS[4].title}
                    </h3>
                    <span className="text-[11px] text-zinc-500">
                      {PREP_GUIDE_SECTIONS[4].subtitle}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-3.5">
                    {PREP_GUIDE_SECTIONS[4].items.map((item, i) => (
                      <div
                        key={i}
                        className="rounded-lg border border-zinc-200 bg-white p-3 text-[12px] leading-relaxed text-zinc-800"
                      >
                        {renderRichText(item, 'font-bold text-zinc-950')}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="mt-3 border-t border-zinc-200 pt-2 text-center text-[9.5px] text-zinc-500">
          © 2026 Derechos reservados. Todo el material aquí expuesto es propiedad de MANGOAMARGO y
          Zinc Nacional.
        </div>
      </div>
    </div>
  );
}
