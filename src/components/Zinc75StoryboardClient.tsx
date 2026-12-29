'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Film,
  Layers,
  Mic,
  Printer,
  Sparkles,
  Sun,
  Table2,
  CalendarDays,
  AlertCircle,
  X,
  Image as ImageIcon,
} from 'lucide-react';
import {
  CLIENT_VALIDATIONS,
  SHOOT_DAYS,
  STORYBOARD_BLOCKS,
  STORYBOARD_META,
  STORYBOARD_SCENES,
  type ProductionSource,
  type StoryboardScene,
} from '@/lib/storyboards/zinc-nacional-75-data';

type ViewMode = 'storyboard' | 'escaleta' | 'rodaje';

const SOURCE_BADGE_STYLES: Record<ProductionSource, string> = {
  'Entrevista (Grabar)': 'border-[#FF6F57]/40 bg-[#FF6F57]/15 text-[#FFB4A6]',
  'Grabar en Planta': 'border-sky-400/35 bg-sky-500/15 text-sky-200',
  'Ref. Catálogo + Grabar': 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200',
  'Lifestyle / Stock': 'border-violet-400/35 bg-violet-500/15 text-violet-200',
  'Validar con Cliente': 'border-[#FFC557]/45 bg-[#FFC557]/15 text-[#FFE09A]',
};

const SPEAKER_ACCENT: Record<string, string> = {
  'Voz en Off': 'border-white/15 bg-white/[0.06] text-zinc-200',
  'Entrevista 1': 'border-[#FF6F57]/40 bg-[#FF6F57]/15 text-[#FFB4A6]',
  'Entrevista 2': 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
  'Cierre · 3 Colaboradores': 'border-[#FFC557]/45 bg-[#FFC557]/15 text-[#FFE09A]',
};

interface LightboxEntry {
  scene: StoryboardScene;
  src: string;
  label: string;
  isConcept: boolean;
}

export default function Zinc75StoryboardClient() {
  const [viewMode, setViewMode] = useState<ViewMode>('storyboard');
  const [activeSource, setActiveSource] = useState<string>('ALL');
  const [activeBlock, setActiveBlock] = useState<string>('ALL');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [showRefInstead, setShowRefInstead] = useState<Record<string, boolean>>({});

  const filteredScenes = useMemo(() => {
    return STORYBOARD_SCENES.filter((s) => {
      if (activeSource !== 'ALL' && s.productionSource !== activeSource) return false;
      if (activeBlock !== 'ALL' && s.blockId !== activeBlock) return false;
      return true;
    });
  }, [activeSource, activeBlock]);

  const lightboxItems = useMemo<LightboxEntry[]>(() => {
    return filteredScenes.map((scene) => {
      const useRef = showRefInstead[scene.id] && scene.referenceImage;
      return {
        scene,
        src: useRef ? scene.referenceImage! : scene.primaryImage,
        label: useRef ? scene.referenceImageLabel || scene.primaryImageLabel : scene.primaryImageLabel,
        isConcept: useRef ? false : scene.isConceptFrame,
      };
    });
  }, [filteredScenes, showRefInstead]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') {
        setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % lightboxItems.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev - 1 + lightboxItems.length) % lightboxItems.length
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, lightboxItems.length]);

  const exportCsv = () => {
    const headers = [
      'Escena',
      'Bloque',
      'Timecode',
      'Duración (s)',
      'Título',
      'Guion / Voz',
      'Locación',
      'Ref. Catálogo (#)',
      'Acción y Encuadre',
      'Cámara y Equipo',
      'Iluminación y Audio',
      'Origen / Producción',
      'Nota de Dirección',
    ];
    const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = STORYBOARD_SCENES.map((s) => [
      s.id,
      s.blockId,
      s.timecode,
      s.durationSec,
      s.title,
      s.scriptLine,
      s.locationName,
      s.catalogShotIds.map((id) => `#${id}`).join(', '),
      s.visualAction,
      s.cameraGear,
      s.lightingAudio,
      s.productionSource,
      s.directorNote || '',
    ]);
    const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ESCALETA_STORYBOARD_ZINC_NACIONAL_75_ANOS.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const sourceCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: STORYBOARD_SCENES.length };
    STORYBOARD_SCENES.forEach((s) => {
      counts[s.productionSource] = (counts[s.productionSource] || 0) + 1;
    });
    return counts;
  }, []);

  const currentLb = lightboxIdx !== null ? lightboxItems[lightboxIdx] : null;

  return (
    <div className="min-h-screen bg-[#08090E] text-white print:bg-white print:text-zinc-900">
      {/* Top sticky navigation bar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#08090E]/90 backdrop-blur-xl print:hidden">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5 sm:gap-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={STORYBOARD_META.agencyLogo}
              alt="MANGOAMARGO"
              className="h-3 w-auto sm:h-4"
            />
            <span className="h-4 w-px bg-white/20" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={STORYBOARD_META.clientLogo}
              alt="Zinc Nacional"
              className="h-4 w-auto sm:h-5"
            />
            <span className="hidden rounded-full border border-[#FFC557]/30 bg-[#FFC557]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#FFC557] md:inline-flex">
              75 Años · Storyboard + Escaleta
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={STORYBOARD_META.catalogHref}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:bg-white/[0.08]"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#FFC557]" />
              <span>Catálogo de Locaciones</span>
            </Link>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:bg-white/[0.08]"
            >
              <Download className="h-3.5 w-3.5 text-[#FFC557]" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#FF6F57] to-[#FFC557] px-3.5 py-1.5 text-xs font-semibold text-[#111428] shadow-lg shadow-[#FF6F57]/20 transition hover:brightness-105"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Imprimir / PDF</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <section className="relative overflow-hidden border-b border-white/10 print:border-zinc-200">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-25 print:hidden"
          style={{ backgroundImage: `url('/storyboard/zinc-nacional-75/sb_06_packshot_75anos.jpg')` }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#08090E]/70 via-[#08090E]/88 to-[#08090E] print:hidden" />

        <div className="relative mx-auto max-w-[1440px] px-4 py-8 sm:px-6 sm:py-11 print:py-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-[#FFC557] print:text-amber-700">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{STORYBOARD_META.proposalName}</span>
            <span className="text-white/30 print:text-zinc-400">·</span>
            <span className="text-zinc-300 print:text-zinc-600">{STORYBOARD_META.dateLabel}</span>
          </div>

          <h1 className="mt-2.5 max-w-4xl text-2xl font-bold tracking-tight text-white sm:text-4xl print:text-2xl print:text-zinc-900">
            Escaleta y Storyboard Visual —{' '}
            <span className="bg-gradient-to-r from-[#FF6F57] to-[#FFC557] bg-clip-text text-transparent print:text-zinc-900">
              75 Años Zinc Nacional
            </span>
          </h1>

          <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-zinc-300 print:text-zinc-700">
            {STORYBOARD_META.archetype}. {STORYBOARD_META.toneNote} Combina{' '}
            <strong className="text-white print:text-zinc-900">locaciones reales del catálogo de Zinc Nacional</strong> con{' '}
            <strong className="text-white print:text-zinc-900">6 viñetas conceptuales de storyboard</strong> para alinear cámara, entrevistas, transición histórica y cierre antes de rodaje.
          </p>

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
                6 Bloques · 24 Escenas
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 print:border-zinc-200 print:bg-zinc-50">
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 print:text-zinc-500">
                <Mic className="h-3.5 w-3.5 text-emerald-400" />
                <span>Balance Narrativo</span>
              </div>
              <div className="mt-0.5 text-base font-semibold text-white print:text-zinc-900">
                50% VO · 50% Equipo
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 print:border-zinc-200 print:bg-zinc-50">
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 print:text-zinc-500">
                <Camera className="h-3.5 w-3.5 text-sky-400" />
                <span>Formato Master</span>
              </div>
              <div className="mt-0.5 text-base font-semibold text-white print:text-zinc-900">
                16:9 4K · 2 Días Rodaje
              </div>
            </div>
          </div>

          {/* Mode tabs & Filters */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="inline-flex rounded-xl border border-white/12 bg-white/[0.04] p-1">
              <button
                type="button"
                onClick={() => setViewMode('storyboard')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'storyboard'
                    ? 'bg-white text-[#08090E] shadow'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Storyboard Visual</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('escaleta')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'escaleta'
                    ? 'bg-white text-[#08090E] shadow'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                <span>Escaleta Técnica</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('rodaje')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'rodaje'
                    ? 'bg-white text-[#08090E] shadow'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <CalendarDays className="h-3.5 w-3.5" />
                <span>Plan de Rodaje y Validaciones</span>
              </button>
            </div>

            {viewMode !== 'rodaje' && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', 'Entrevista (Grabar)', 'Grabar en Planta', 'Ref. Catálogo + Grabar', 'Lifestyle / Stock', 'Validar con Cliente'] as const).map(
                  (src) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setActiveSource(src)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                        activeSource === src
                          ? 'border-[#FFC557] bg-[#FFC557]/20 text-[#FFE09A]'
                          : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/25 hover:text-zinc-200'
                      }`}
                    >
                      {src === 'ALL' ? 'Todas' : src} ({sourceCounts[src] || 0})
                    </button>
                  )
                )}
              </div>
            )}
          </div>

          {/* Quick block jump pills */}
          {viewMode !== 'rodaje' && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 print:hidden">
              <button
                type="button"
                onClick={() => setActiveBlock('ALL')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                  activeBlock === 'ALL'
                    ? 'bg-white/15 text-white'
                    : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
                }`}
              >
                Todos los bloques
              </button>
              {STORYBOARD_BLOCKS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setActiveBlock(b.id)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                    activeBlock === b.id
                      ? 'bg-[#FF6F57]/25 text-[#FFB4A6] ring-1 ring-[#FF6F57]/50'
                      : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
                  }`}
                >
                  {b.number} · {b.speaker} ({b.timeRange})
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Main Content */}
      <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 print:py-4">
        {/* VIEW 1: STORYBOARD VISUAL */}
        {viewMode === 'storyboard' && (
          <div className="space-y-12 print:space-y-8">
            {STORYBOARD_BLOCKS.filter((b) => activeBlock === 'ALL' || b.id === activeBlock).map(
              (block) => {
                const blockScenes = filteredScenes.filter((s) => s.blockId === block.id);
                if (blockScenes.length === 0) return null;

                return (
                  <section key={block.id} className="space-y-5 print:break-inside-avoid-page">
                    {/* Block Narrative Header */}
                    <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.05] to-white/[0.015] p-5 print:border-zinc-300 print:bg-zinc-50">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#FFC557] print:text-amber-700">
                            {block.number}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              SPEAKER_ACCENT[block.speaker] || 'border-white/15 bg-white/5 text-zinc-200'
                            } print:border-zinc-400 print:bg-white print:text-zinc-800`}
                          >
                            {block.speakerSubtitle}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/30 px-3 py-1 font-mono text-xs text-zinc-200 print:border-zinc-300 print:bg-white print:text-zinc-800">
                          <Clock className="h-3.5 w-3.5 text-[#FFC557]" />
                          {block.timeRange} ({block.durationLabel})
                        </span>
                      </div>

                      <blockquote className="mt-3 border-l-2 border-[#FF6F57] pl-4 text-sm font-medium leading-relaxed text-white sm:text-base print:text-zinc-900">
                        {block.exactScript}
                      </blockquote>

                      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-zinc-400 print:text-zinc-600">
                        <span>
                          <strong className="text-zinc-200 print:text-zinc-800">Objetivo:</strong>{' '}
                          {block.narrativeGoal}
                        </span>
                        <span>
                          <strong className="text-zinc-200 print:text-zinc-800">Diseño sonoro / música:</strong>{' '}
                          {block.musicMood}
                        </span>
                      </div>
                    </div>

                    {/* Scene Cards Grid */}
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 print:grid-cols-2">
                      {blockScenes.map((scene) => {
                        const lbIndex = filteredScenes.findIndex((x) => x.id === scene.id);
                        const usingRef = Boolean(showRefInstead[scene.id] && scene.referenceImage);
                        const activeImg = usingRef ? scene.referenceImage! : scene.primaryImage;
                        const activeImgLabel = usingRef
                          ? scene.referenceImageLabel || scene.primaryImageLabel
                          : scene.primaryImageLabel;

                        return (
                          <article
                            key={scene.id}
                            className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#10121B] transition hover:border-white/25 print:break-inside-avoid print:border-zinc-300 print:bg-white"
                          >
                            {/* 16:9 Frame */}
                            <div className="relative aspect-video w-full overflow-hidden bg-black">
                              <button
                                type="button"
                                onClick={() => setLightboxIdx(lbIndex)}
                                className="block h-full w-full cursor-zoom-in text-left"
                                title="Clic para abrir en pantalla completa"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={activeImg}
                                  alt={`${scene.id} — ${scene.title}`}
                                  className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                                />
                              </button>

                              {/* Top badges */}
                              <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex items-start justify-between gap-2">
                                <span className="rounded-md bg-black/75 px-2 py-0.5 font-mono text-xs font-bold text-[#FFC557] backdrop-blur-md">
                                  {scene.id} · {scene.timecode}
                                </span>
                                {scene.isConceptFrame && !usingRef ? (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-[#FF6F57] to-[#FFC557] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#111428] shadow">
                                    <Sparkles className="h-3 w-3" />
                                    Viñeta Storyboard
                                  </span>
                                ) : (
                                  <span className="rounded-md bg-black/75 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-200 backdrop-blur-md">
                                    Ref. Real Catálogo
                                  </span>
                                )}
                              </div>

                              {/* Bottom caption + optional toggle between Concept vs Real Reference */}
                              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-3 pb-2 pt-6">
                                <span className="truncate text-[11px] font-medium text-zinc-200">
                                  {activeImgLabel}
                                </span>
                                {scene.referenceImage && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setShowRefInstead((prev) => ({
                                        ...prev,
                                        [scene.id]: !prev[scene.id],
                                      }));
                                    }}
                                    className="shrink-0 rounded-md border border-white/25 bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur transition hover:bg-white hover:text-black print:hidden"
                                  >
                                    {usingRef
                                      ? scene.isConceptFrame
                                        ? 'Ver viñeta'
                                        : 'Ver toma A'
                                      : 'Ver ref. B'}
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Card Body */}
                            <div className="flex flex-1 flex-col p-4">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                    SOURCE_BADGE_STYLES[scene.productionSource]
                                  } print:border-zinc-300 print:bg-zinc-100 print:text-zinc-800`}
                                >
                                  {scene.productionSource}
                                </span>
                                {scene.catalogShotIds.length > 0 && (
                                  <span className="font-mono text-[11px] text-zinc-400 print:text-zinc-600">
                                    Catálogo:{' '}
                                    {scene.catalogShotIds.map((id) => `#${id}`).join(' · ')}
                                  </span>
                                )}
                              </div>

                              <h3 className="mt-2.5 text-sm font-semibold text-white print:text-zinc-900">
                                {scene.title}
                              </h3>

                              <p className="mt-1.5 rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5 text-xs italic text-[#FFE09A]/95 print:border-zinc-200 print:bg-amber-50 print:text-zinc-800">
                                {scene.scriptLine}
                              </p>

                              <p className="mt-2.5 text-xs leading-relaxed text-zinc-300 print:text-zinc-700">
                                {scene.visualAction}
                              </p>

                              {/* Technical Specs */}
                              <div className="mt-auto space-y-1.5 border-t border-white/[0.08] pt-3 text-[11px] text-zinc-400 print:border-zinc-200 print:text-zinc-600">
                                <div className="flex items-start gap-1.5">
                                  <ImageIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FFC557]" />
                                  <span>
                                    <strong className="text-zinc-200 print:text-zinc-800">Locación:</strong>{' '}
                                    {scene.locationName}
                                  </span>
                                </div>
                                <div className="flex items-start gap-1.5">
                                  <Camera className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                                  <span>
                                    <strong className="text-zinc-200 print:text-zinc-800">Cámara:</strong>{' '}
                                    {scene.cameraGear}
                                  </span>
                                </div>
                                <div className="flex items-start gap-1.5">
                                  <Sun className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                                  <span>
                                    <strong className="text-zinc-200 print:text-zinc-800">Luz / Audio:</strong>{' '}
                                    {scene.lightingAudio}
                                  </span>
                                </div>
                                {scene.directorNote && (
                                  <div className="mt-2 rounded-lg border border-[#FFC557]/25 bg-[#FFC557]/[0.07] px-2.5 py-1.5 text-[11px] text-[#FFE09A] print:border-amber-300 print:bg-amber-50 print:text-amber-900">
                                    <strong>Nota:</strong> {scene.directorNote}
                                  </div>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                );
              }
            )}
          </div>
        )}

        {/* VIEW 2: ESCALETA TÉCNICA (TABLA) */}
        {viewMode === 'escaleta' && (
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#10121B]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.04] text-[11px] uppercase tracking-wider text-zinc-400">
                    <th className="px-3.5 py-3">Escena / TC</th>
                    <th className="px-3.5 py-3">Frame</th>
                    <th className="px-3.5 py-3">Voz / Guion</th>
                    <th className="px-3.5 py-3">Acción y Encuadre</th>
                    <th className="px-3.5 py-3">Locación y Ref.</th>
                    <th className="px-3.5 py-3">Equipo / Luz / Audio</th>
                    <th className="px-3.5 py-3">Origen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.07]">
                  {filteredScenes.map((s, idx) => (
                    <tr key={s.id} className="align-top hover:bg-white/[0.025]">
                      <td className="whitespace-nowrap px-3.5 py-3 font-mono">
                        <div className="font-bold text-[#FFC557]">{s.id}</div>
                        <div className="text-[11px] text-zinc-400">{s.timecode}</div>
                        <div className="text-[10px] text-zinc-500">{s.durationSec}s · {s.blockId}</div>
                      </td>
                      <td className="px-3.5 py-3">
                        <button
                          type="button"
                          onClick={() => setLightboxIdx(idx)}
                          className="block w-28 overflow-hidden rounded-lg border border-white/10 bg-black"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={s.primaryImage}
                            alt={s.id}
                            className="aspect-video w-full object-cover"
                          />
                        </button>
                      </td>
                      <td className="max-w-[230px] px-3.5 py-3 text-zinc-200">
                        <div className="font-semibold text-white">{s.title}</div>
                        <div className="mt-1 italic text-[#FFE09A]/90">{s.scriptLine}</div>
                      </td>
                      <td className="max-w-[250px] px-3.5 py-3 leading-relaxed text-zinc-300">
                        {s.visualAction}
                      </td>
                      <td className="max-w-[180px] px-3.5 py-3 text-zinc-300">
                        <div>{s.locationName}</div>
                        {s.catalogShotIds.length > 0 && (
                          <div className="mt-1 font-mono text-[11px] text-[#FFC557]">
                            {s.catalogShotIds.map((id) => `#${id}`).join(', ')}
                          </div>
                        )}
                      </td>
                      <td className="max-w-[220px] px-3.5 py-3 text-zinc-400">
                        <div className="text-zinc-200">{s.cameraGear}</div>
                        <div className="mt-1">{s.lightingAudio}</div>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            SOURCE_BADGE_STYLES[s.productionSource]
                          }`}
                        >
                          {s.productionSource}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* VIEW 3: PLAN DE RODAJE (2 DÍAS) + VALIDACIONES CON CLIENTE (also always printed!) */}
        <section
          className={`${
            viewMode === 'rodaje' ? 'block' : 'hidden print:mt-10 print:block'
          } space-y-8`}
        >
          <div>
            <h2 className="text-xl font-bold text-white print:text-zinc-900">
              Plan de Rodaje Sugerido (2 Días Optimizados por Luz)
            </h2>
            <p className="mt-1 text-xs text-zinc-400 print:text-zinc-600">
              Diseñado para el equipo base de MANGOAMARGO (Sony FX3 + Sony A7 IV + DJI Air 3S + Amaran 600W/120W + Sennheiser MKE 600 + DJI Mic 3 + DJI Power 1000 V2).
            </p>

            <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
              {SHOOT_DAYS.map((day) => (
                <div
                  key={day.day}
                  className="rounded-2xl border border-white/10 bg-[#10121B] p-5 print:break-inside-avoid print:border-zinc-300 print:bg-white"
                >
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-gradient-to-r from-[#FF6F57] to-[#FFC557] px-2.5 py-0.5 text-xs font-bold text-[#111428]">
                      {day.day}
                    </span>
                    <h3 className="text-base font-bold text-white print:text-zinc-900">
                      {day.title}
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400 print:text-zinc-600">{day.subtitle}</p>

                  <div className="mt-4 space-y-3">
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
                            {slot.scenes.map((sc) => (
                              <span
                                key={sc}
                                className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white print:bg-zinc-200 print:text-zinc-800"
                              >
                                {sc}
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
                          <strong>Equipo:</strong> {slot.gearNotes}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Client Validation Checklist */}
          <div className="rounded-2xl border border-[#FFC557]/25 bg-[#FFC557]/[0.04] p-5 print:break-inside-avoid print:border-zinc-300 print:bg-zinc-50">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-[#FFC557] print:text-amber-700" />
              <h2 className="text-lg font-bold text-white print:text-zinc-900">
                Checklist de Validación Pre-Rodaje (Zinc Nacional)
              </h2>
            </div>
            <p className="mt-1 text-xs text-zinc-300 print:text-zinc-600">
              6 puntos rápidos a confirmar con Sara y Lilia antes de cerrar fechas de grabación.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {CLIENT_VALIDATIONS.map((v) => (
                <div
                  key={v.id}
                  className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#10121B]/90 p-3.5 print:border-zinc-200 print:bg-white"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FFC557] print:text-amber-700" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-white print:text-zinc-900">
                        {v.topic}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          v.priority === 'Alta'
                            ? 'bg-[#FF6F57]/20 text-[#FFB4A6]'
                            : 'bg-white/10 text-zinc-300'
                        } print:bg-zinc-200 print:text-zinc-800`}
                      >
                        Prioridad {v.priority}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-300 print:text-zinc-700">
                      {v.detail}
                    </p>
                    <div className="mt-1.5 font-mono text-[10px] text-zinc-400">
                      Escenas: {v.affectsScenes}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="mt-10 border-t border-white/10 py-6 text-center text-xs text-zinc-500 print:border-zinc-200 print:text-zinc-600">
        © 2026 Derechos reservados. Todo el material aquí expuesto es propiedad de MANGOAMARGO y Zinc Nacional.
      </footer>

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
              setLightboxIdx((prev) =>
                prev === null ? null : (prev + 1) % lightboxItems.length
              );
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
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={currentLb.src}
                alt={currentLb.scene.title}
                className="mx-auto max-h-[64vh] w-auto object-contain"
              />
            </div>
            <div className="space-y-2 border-t border-white/10 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#FFC557]/20 px-2 py-0.5 font-mono text-xs font-bold text-[#FFC557]">
                    {currentLb.scene.id} · {currentLb.scene.timecode}
                  </span>
                  <h3 className="text-sm font-bold text-white sm:text-base">
                    {currentLb.scene.title}
                  </h3>
                </div>
                <span className="text-xs text-zinc-400">
                  {(lightboxIdx ?? 0) + 1} / {lightboxItems.length}
                </span>
              </div>
              <p className="text-xs italic text-[#FFE09A]">{currentLb.scene.scriptLine}</p>
              <p className="text-xs leading-relaxed text-zinc-300">{currentLb.scene.visualAction}</p>
              <div className="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-[11px] text-zinc-400">
                <span>
                  <strong className="text-zinc-200">Locación:</strong> {currentLb.scene.locationName}
                </span>
                <span>
                  <strong className="text-zinc-200">Cámara:</strong> {currentLb.scene.cameraGear}
                </span>
                <span>
                  <strong className="text-zinc-200">Luz/Audio:</strong> {currentLb.scene.lightingAudio}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
