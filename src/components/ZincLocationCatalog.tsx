'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Download,
  Expand,
  Film,
  HardDrive,
  Link2,
  MapPin,
  Menu,
  Pencil,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ZINC_CATALOG_GROUPS,
  ZINC_CATALOG_LOCATIONS,
  type CatalogLocation,
  type CatalogShot,
} from '@/lib/catalogs/zinc-nacional-data';

const LOCAL_STORAGE_KEY = 'zinc-nacional-catalog-overrides-v1';

interface FlatShotItem {
  loc: CatalogLocation;
  shot: CatalogShot;
  idxInLoc: number;
  totalInLoc: number;
  globalIdx: number;
}

export default function ZincLocationCatalog() {
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [syncState, setSyncState] = useState<'loading' | 'cloud' | 'local'>('loading');
  const [query, setQuery] = useState('');
  const [activeGroupFilter, setActiveGroupFilter] = useState<string>('all');
  const [activeLocId, setActiveLocId] = useState<string>(ZINC_CATALOG_LOCATIONS[0]?.id ?? '');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Inline section title editing
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const editInputRef = useRef<HTMLInputElement | null>(null);

  // Lightbox viewer
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const touchStartX = useRef<number | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2600);
  }, []);

  // Load saved custom names (localStorage immediately + cloud sync)
  useEffect(() => {
    let localMap: Record<string, string> = {};
    try {
      const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, string | { title?: string }>;
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'string' && v.trim()) localMap[k] = v.trim();
          else if (v && typeof v === 'object' && v.title?.trim()) localMap[k] = v.title.trim();
        }
        setOverrides(localMap);
      }
    } catch {
      // ignore malformed localStorage
    }

    fetch('/api/catalogs/zinc-nacional/overrides', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data: { synced?: boolean; overrides?: Record<string, { title: string }> }) => {
        if (data.synced) {
          setSyncState('cloud');
          const cloudMap: Record<string, string> = {};
          for (const [k, v] of Object.entries(data.overrides || {})) {
            if (v?.title?.trim()) cloudMap[k] = v.title.trim();
          }
          if (Object.keys(cloudMap).length > 0) {
            setOverrides(cloudMap);
            try {
              window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(cloudMap));
            } catch {
              // ignore quota
            }
          }
        } else {
          setSyncState('local');
        }
      })
      .catch(() => {
        setSyncState('local');
      });
  }, []);

  const getTitle = useCallback(
    (loc: CatalogLocation) => overrides[loc.id]?.trim() || loc.defaultTitle,
    [overrides]
  );

  const editedCount = Object.keys(overrides).length;
  const totalShotsAll = useMemo(
    () => ZINC_CATALOG_LOCATIONS.reduce((acc, l) => acc + l.shots.length, 0),
    []
  );

  const filteredLocations = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ZINC_CATALOG_LOCATIONS.filter((loc) => {
      if (activeGroupFilter !== 'all' && loc.groupId !== activeGroupFilter) return false;
      if (!q) return true;
      const haystack = [
        String(loc.index).padStart(2, '0'),
        getTitle(loc),
        loc.defaultTitle,
        loc.defaultBlock,
        loc.shotsNote,
        loc.lightEpp,
        ...loc.shots.map((s) => `${s.clipName} #${s.id}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [query, activeGroupFilter, getTitle]);

  const flatShots = useMemo<FlatShotItem[]>(() => {
    const list: FlatShotItem[] = [];
    let counter = 0;
    for (const loc of filteredLocations) {
      loc.shots.forEach((shot, idxInLoc) => {
        list.push({
          loc,
          shot,
          idxInLoc,
          totalInLoc: loc.shots.length,
          globalIdx: counter++,
        });
      });
    }
    return list;
  }, [filteredLocations]);

  const shotIndexByKey = useMemo(() => {
    const map = new Map<string, number>();
    flatShots.forEach((item) => {
      map.set(`${item.loc.id}:${item.shot.id}`, item.globalIdx);
    });
    return map;
  }, [flatShots]);

  // Focus inline edit input
  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  // Scroll spy for sidebar highlight
  useEffect(() => {
    const sections = document.querySelectorAll<HTMLElement>('section[data-loc-section]');
    if (!sections.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) {
          const id = visible[0].target.getAttribute('data-loc-section');
          if (id) setActiveLocId(id);
        }
      },
      { rootMargin: '-90px 0px -65% 0px', threshold: 0.01 }
    );
    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, [filteredLocations]);

  const startEditing = (loc: CatalogLocation) => {
    setEditingId(loc.id);
    setDraftTitle(getTitle(loc));
  };

  const cancelEditing = () => {
    setEditingId(null);
    setDraftTitle('');
  };

  const commitEditing = async (loc: CatalogLocation) => {
    const trimmed = draftTitle.trim();
    const isDefault = !trimmed || trimmed === loc.defaultTitle;
    const next = { ...overrides };
    if (isDefault) delete next[loc.id];
    else next[loc.id] = trimmed;

    setOverrides(next);
    setEditingId(null);
    setDraftTitle('');

    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }

    try {
      const res = await fetch('/api/catalogs/zinc-nacional/overrides', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sectionId: loc.id,
          customTitle: isDefault ? null : trimmed,
        }),
      });
      const data = (await res.json()) as { synced?: boolean };
      if (data.synced) {
        setSyncState('cloud');
        showToast('Nombre guardado y sincronizado');
      } else {
        setSyncState('local');
        showToast('Nombre guardado en este navegador');
      }
    } catch {
      setSyncState('local');
      showToast('Nombre guardado en este navegador');
    }
  };

  const revertSingleLocation = async (loc: CatalogLocation) => {
    const next = { ...overrides };
    delete next[loc.id];
    setOverrides(next);
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    try {
      await fetch('/api/catalogs/zinc-nacional/overrides', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sectionId: loc.id, customTitle: null }),
      });
    } catch {
      // ignore
    }
    showToast('Nombre original restaurado');
  };

  const handleResetAll = async () => {
    if (editedCount === 0) return;
    if (!window.confirm('¿Restablecer todos los nombres de locaciones a sus nombres originales?')) {
      return;
    }
    setOverrides({});
    try {
      window.localStorage.removeItem(LOCAL_STORAGE_KEY);
    } catch {
      // ignore
    }
    try {
      await fetch('/api/catalogs/zinc-nacional/overrides', { method: 'DELETE' });
    } catch {
      // ignore
    }
    showToast('Se restablecieron todos los nombres');
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Enlace del catálogo copiado');
    } catch {
      showToast('Copia la URL desde la barra del navegador');
    }
  };

  const handleExportCsv = () => {
    const rows: (string | number)[][] = [
      [
        '#',
        'Zona',
        'Locacion',
        'Bloque_Narrativo',
        'Capturas',
        'Planos_Sugeridos',
        'Luz_Equipo_EPP',
        'Clips_Referencia',
      ],
    ];
    const groupNameById = Object.fromEntries(ZINC_CATALOG_GROUPS.map((g) => [g.id, g.label]));
    ZINC_CATALOG_LOCATIONS.forEach((loc) => {
      rows.push([
        String(loc.index).padStart(2, '0'),
        groupNameById[loc.groupId] || '',
        getTitle(loc),
        loc.defaultBlock,
        loc.shots.length,
        loc.shotsNote,
        loc.lightEpp,
        loc.shots
          .slice(0, 4)
          .map((s) => s.clipName)
          .join(', '),
      ]);
    });
    const csv =
      '\uFEFF' +
      rows
        .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
        .join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'CATALOGO_LOCACIONES_ZINC_NACIONAL.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV exportado con los nombres actuales');
  };

  // Lightbox keyboard & body scroll lock
  const stepLightbox = useCallback(
    (delta: number) => {
      setLightboxIdx((prev) => {
        if (prev === null || flatShots.length === 0) return null;
        return (prev + delta + flatShots.length) % flatShots.length;
      });
    },
    [flatShots.length]
  );

  useEffect(() => {
    if (lightboxIdx === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setLightboxIdx(null);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepLightbox(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepLightbox(-1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        setLightboxIdx(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setLightboxIdx(Math.max(0, flatShots.length - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxIdx, stepLightbox, flatShots.length]);

  const currentLbItem = lightboxIdx !== null ? flatShots[lightboxIdx] ?? null : null;

  return (
    <div className="min-h-screen bg-[#0E1225] text-white">
      {/* Sticky Co-Branded Top Header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0E1225]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1640px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white hover:border-[#FF6F57] lg:hidden"
              aria-label="Abrir índice de locaciones"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <img
                src="/brand/wordmark-2.svg"
                alt="MANGOAMARGO"
                className="h-5 w-auto shrink-0 sm:h-6"
              />
              <span className="hidden h-5 w-px bg-white/20 sm:inline-block" />
              <img
                src="/catalogo/zinc-nacional/brand/zinc-nacional-white.png"
                alt="Zinc Nacional"
                className="h-5 w-auto shrink-0 sm:h-7"
              />
              <span className="hidden h-6 w-px bg-white/15 md:inline-block" />
              <div className="hidden min-w-0 md:block">
                <h1 className="truncate text-sm font-bold tracking-tight text-white lg:text-base">
                  Catálogo de Locaciones — Zinc Nacional
                </h1>
                <p className="text-[11px] text-[#FFC557]">
                  Guía visual interactiva · {ZINC_CATALOG_LOCATIONS.length} locaciones ·{' '}
                  {totalShotsAll} capturas
                </p>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span
              className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 xl:inline-flex"
              title={
                syncState === 'cloud'
                  ? 'Los nombres editados se guardan en la nube para todo el equipo'
                  : 'Los nombres editados se guardan en este navegador'
              }
            >
              {syncState === 'cloud' ? (
                <>
                  <Cloud className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Sincronizado</span>
                </>
              ) : (
                <>
                  <HardDrive className="h-3.5 w-3.5 text-[#FFC557]" />
                  <span>Guardado local</span>
                </>
              )}
            </span>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#1D2342] px-3 py-1.5 text-xs font-medium text-white transition hover:border-[#FF6F57] hover:bg-[#FF6F57]/20"
            >
              <Link2 className="h-3.5 w-3.5 text-[#FFC557]" />
              <span className="hidden sm:inline">Copiar enlace</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#1D2342] px-3 py-1.5 text-xs font-medium text-white transition hover:border-[#FF6F57] hover:bg-[#FF6F57]/20"
            >
              <Download className="h-3.5 w-3.5 text-[#FF6F57]" />
              <span className="hidden sm:inline">Exportar CSV</span>
            </button>

            {editedCount > 0 && (
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-1.5 text-xs font-medium text-[#FFC557] transition hover:bg-amber-400/20"
                title="Restablecer nombres originales"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Restablecer ({editedCount})</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1640px]">
        {/* Mobile Backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/65 backdrop-blur-xs lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sticky Categorized Left Sidebar */}
        <aside
          className={`fixed top-0 bottom-0 left-0 z-50 w-80 overflow-y-auto border-r border-white/10 bg-[#12162E] p-4 transition-transform duration-200 lg:sticky lg:top-[61px] lg:z-20 lg:h-[calc(100vh-61px)] lg:w-[310px] lg:shrink-0 lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="mb-3 flex items-center justify-between lg:hidden">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#FFC557]">
              Índice de Locaciones
            </span>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Search box */}
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar locación, zona o clip..."
              className="w-full rounded-xl border border-white/10 bg-[#0B0E1D] py-2 pr-3 pl-9 text-xs text-white placeholder:text-slate-500 focus:border-[#FF6F57] focus:outline-none"
            />
          </div>

          {/* Zone filter select (compact & clean) */}
          <div className="mb-4 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveGroupFilter('all')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                activeGroupFilter === 'all'
                  ? 'bg-[#FF6F57] text-white'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              Todas ({ZINC_CATALOG_LOCATIONS.length})
            </button>
            {ZINC_CATALOG_GROUPS.map((g) => {
              const count = ZINC_CATALOG_LOCATIONS.filter((l) => l.groupId === g.id).length;
              const shortLabel = g.label.split(' ')[0];
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setActiveGroupFilter(g.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                    activeGroupFilter === g.id
                      ? 'bg-[#FF6F57] text-white'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                  title={g.label}
                >
                  {shortLabel} ({count})
                </button>
              );
            })}
          </div>

          {/* Grouped navigation list */}
          <nav className="space-y-4 pb-8" aria-label="Locaciones por zona">
            {ZINC_CATALOG_GROUPS.map((group) => {
              const locs = filteredLocations.filter((l) => l.groupId === group.id);
              if (locs.length === 0) return null;
              return (
                <div key={group.id}>
                  <div className="mb-1.5 px-2 text-[10px] font-bold uppercase tracking-widest text-[#FFC557]">
                    {group.label}
                  </div>
                  <div className="space-y-0.5">
                    {locs.map((loc) => {
                      const title = getTitle(loc);
                      const isActive = activeLocId === loc.id;
                      const isEdited = Boolean(overrides[loc.id]);
                      return (
                        <a
                          key={loc.id}
                          href={`#${loc.id}`}
                          onClick={() => setSidebarOpen(false)}
                          className={`group flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition ${
                            isActive
                              ? 'bg-[#FF6F57]/20 font-medium text-white ring-1 ring-[#FF6F57]/40'
                              : 'text-slate-300 hover:bg-white/5 hover:text-white'
                          }`}
                          title={title}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="shrink-0 font-mono text-[11px] font-bold text-[#FF6F57]">
                              {String(loc.index).padStart(2, '0')}
                            </span>
                            <span className="truncate">{title}</span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {isEdited && (
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-[#FFC557]"
                                title="Nombre personalizado"
                              />
                            )}
                            <span className="rounded-full bg-white/8 px-1.5 py-0.5 text-[10px] text-slate-400">
                              {loc.shots.length}
                            </span>
                          </div>
                        </a>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 px-4 py-5 sm:px-7 sm:py-6">
          {/* Mobile Title Banner */}
          <div className="mb-4 md:hidden">
            <h1 className="text-lg font-bold text-white">Catálogo de Locaciones — Zinc Nacional</h1>
            <p className="text-xs text-[#FFC557]">Guía visual interactiva de espacios y referencias</p>
          </div>

          {/* Clean Executive Summary Strip */}
          <section className="mb-6 rounded-2xl border border-white/10 bg-gradient-to-br from-[#1B2142] to-[#141833] p-4 sm:p-5">
            <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
              <div className="grid grid-cols-3 gap-3 sm:flex sm:gap-7">
                <div>
                  <div className="text-xl font-bold text-[#FF6F57] sm:text-2xl">
                    {filteredLocations.length}
                  </div>
                  <div className="text-[11px] text-slate-400 sm:text-xs">Locaciones</div>
                </div>
                <div>
                  <div className="text-xl font-bold text-[#FFC557] sm:text-2xl">
                    {flatShots.length}
                  </div>
                  <div className="text-[11px] text-slate-400 sm:text-xs">Capturas</div>
                </div>
                <div>
                  <div className="text-xl font-bold text-white sm:text-2xl">
                    {ZINC_CATALOG_GROUPS.length}
                  </div>
                  <div className="text-[11px] text-slate-400 sm:text-xs">Zonas</div>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 rounded-xl border border-white/8 bg-[#0E1225]/70 px-4 py-3 text-xs text-slate-300 sm:text-[12.5px]">
                <div className="flex items-start gap-2">
                  <Pencil className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FFC557]" />
                  <span>
                    <strong className="text-white">Nombres editables:</strong> haz clic en cualquier
                    título o en <strong className="text-[#FFC557]">Renombrar</strong> para ajustarlo
                    al nombre interno de planta.
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <Expand className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF6F57]" />
                  <span>
                    <strong className="text-white">Visualizador grande:</strong> haz clic en
                    cualquier foto para ampliarla y navega con{' '}
                    <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-white">
                      ←
                    </kbd>{' '}
                    <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-white">
                      →
                    </kbd>{' '}
                    y{' '}
                    <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-white">
                      Esc
                    </kbd>
                    .
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Grouped Location Cards */}
          {filteredLocations.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#171C36] p-12 text-center">
              <p className="text-sm text-slate-300">
                No hay locaciones que coincidan con &ldquo;{query}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setActiveGroupFilter('all');
                }}
                className="mt-3 rounded-lg bg-[#FF6F57] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e85a43]"
              >
                Limpiar filtros
              </button>
            </div>
          ) : (
            <div className="space-y-8">
              {ZINC_CATALOG_GROUPS.map((group) => {
                const locs = filteredLocations.filter((l) => l.groupId === group.id);
                if (locs.length === 0) return null;
                return (
                  <div key={group.id} className="space-y-5">
                    <div className="flex items-center gap-3 pt-1">
                      <MapPin className="h-4 w-4 shrink-0 text-[#FFC557]" />
                      <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#FFC557]">
                        {group.label}
                      </h2>
                      <div className="h-px flex-1 bg-white/10" />
                    </div>

                    {locs.map((loc) => {
                      const title = getTitle(loc);
                      const isEditing = editingId === loc.id;
                      const isEdited = Boolean(overrides[loc.id]);
                      return (
                        <section
                          key={loc.id}
                          id={loc.id}
                          data-loc-section={loc.id}
                          className="scroll-mt-20 rounded-2xl border border-white/10 bg-[#171C36] p-4 sm:p-6"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF6F57]/40 bg-[#FF6F57]/15 px-3 py-0.5 text-[11.5px] font-semibold text-[#FFC557]">
                                  <span>{String(loc.index).padStart(2, '0')}</span>
                                  <span>·</span>
                                  <span>{loc.defaultBlock}</span>
                                </span>
                                {isEdited && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                                    <Sparkles className="h-3 w-3" />
                                    Renombrado
                                  </span>
                                )}
                              </div>

                              {/* Editable Section Heading */}
                              <div className="mt-2.5">
                                {isEditing ? (
                                  <div className="flex flex-wrap items-center gap-2">
                                    <input
                                      ref={editInputRef}
                                      type="text"
                                      value={draftTitle}
                                      onChange={(e) => setDraftTitle(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          e.preventDefault();
                                          void commitEditing(loc);
                                        } else if (e.key === 'Escape') {
                                          e.preventDefault();
                                          cancelEditing();
                                        }
                                      }}
                                      maxLength={160}
                                      className="min-w-[260px] flex-1 rounded-xl border border-[#FF6F57] bg-[#0B0E1D] px-3 py-2 text-base font-semibold text-white focus:outline-none sm:text-lg"
                                      placeholder={loc.defaultTitle}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => void commitEditing(loc)}
                                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF6F57] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#e85a43]"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      Guardar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={cancelEditing}
                                      className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/10"
                                    >
                                      Cancelar
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex flex-wrap items-center gap-2.5">
                                    <h3
                                      onClick={() => startEditing(loc)}
                                      className="cursor-pointer text-lg font-bold text-white transition hover:text-[#FFC557] sm:text-xl"
                                      title="Haz clic para cambiar el nombre de esta locación"
                                    >
                                      {title}
                                    </h3>
                                    <button
                                      type="button"
                                      onClick={() => startEditing(loc)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-[#FF6F57] hover:bg-[#FF6F57]/15 hover:text-white"
                                    >
                                      <Pencil className="h-3 w-3" />
                                      Renombrar
                                    </button>
                                    {isEdited && (
                                      <button
                                        type="button"
                                        onClick={() => void revertSingleLocation(loc)}
                                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[11px] text-slate-400 transition hover:border-amber-400/40 hover:text-[#FFC557]"
                                        title={`Original: ${loc.defaultTitle}`}
                                      >
                                        <RotateCcw className="h-3 w-3" />
                                        Original
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>

                            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0E1225] px-3 py-1.5 text-xs font-medium text-slate-300">
                              <Film className="h-3.5 w-3.5 text-[#FF6F57]" />
                              {loc.shots.length} {loc.shots.length === 1 ? 'captura' : 'capturas'}
                            </span>
                          </div>

                          {/* Production Notes */}
                          <div className="mt-4 grid gap-2 rounded-xl border border-white/6 bg-[#0E1225] p-3.5 text-xs leading-relaxed text-slate-300 sm:grid-cols-2 sm:gap-4 sm:text-[13px]">
                            <div>
                              <span className="font-semibold text-[#FFC557]">
                                Planos sugeridos:{' '}
                              </span>
                              {loc.shotsNote}
                            </div>
                            <div>
                              <span className="font-semibold text-[#FFC557]">
                                Luz / Equipo / EPP:{' '}
                              </span>
                              {loc.lightEpp}
                            </div>
                          </div>

                          {/* Photo Grid */}
                          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                            {loc.shots.map((shot) => {
                              const gIdx = shotIndexByKey.get(`${loc.id}:${shot.id}`) ?? 0;
                              return (
                                <button
                                  key={`${loc.id}-${shot.id}`}
                                  type="button"
                                  onClick={() => setLightboxIdx(gIdx)}
                                  className="group relative overflow-hidden rounded-xl border border-white/10 bg-[#0B0E1D] text-left transition hover:-translate-y-0.5 hover:border-[#FF6F57] focus:outline-none focus:ring-2 focus:ring-[#FF6F57]"
                                >
                                  <div className="relative aspect-video w-full overflow-hidden bg-black/40">
                                    <img
                                      src={shot.src}
                                      alt={`${title} — ${shot.clipName}`}
                                      loading="lazy"
                                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                    />
                                    <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/35">
                                      <span className="inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-medium text-white opacity-0 transition group-hover:opacity-100">
                                        <Expand className="h-3 w-3 text-[#FFC557]" />
                                        Ver grande
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 px-2.5 py-2 text-[11px] text-slate-400">
                                    <span className="truncate font-medium text-slate-300">
                                      #{shot.id} · {shot.clipName}
                                    </span>
                                    <span className="shrink-0 text-[10px] text-slate-500">
                                      {shot.durationSec}s
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}

          {/* Subtle Co-Branded Footer */}
          <footer className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row">
            <div className="flex items-center gap-3">
              <img
                src="/brand/wordmark-2.svg"
                alt="MANGOAMARGO"
                className="h-4 w-auto opacity-80"
              />
              <span>×</span>
              <img
                src="/catalogo/zinc-nacional/brand/zinc-nacional-white.png"
                alt="Zinc Nacional"
                className="h-4 w-auto opacity-80"
              />
            </div>
            <div>Catálogo visual de locaciones · Uso interno de producción</div>
          </footer>
        </main>
      </div>

      {/* Full-Screen Keyboard Lightbox */}
      {currentLbItem && lightboxIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Visualizador de capturas"
          className="fixed inset-0 z-[100] flex flex-col justify-between bg-[#070A17]/95 p-3 backdrop-blur-md sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxIdx(null);
          }}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const diff = endX - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(diff) > 45) {
              stepLightbox(diff < 0 ? 1 : -1);
            }
          }}
        >
          {/* Top info bar */}
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-[#FF6F57]/20 px-2 py-0.5 font-mono text-xs font-bold text-[#FFC557]">
                  {String(currentLbItem.loc.index).padStart(2, '0')}
                </span>
                <span className="truncate text-sm font-semibold text-white sm:text-base">
                  {getTitle(currentLbItem.loc)}
                </span>
              </div>
              <div className="mt-0.5 text-xs text-slate-400">
                #{currentLbItem.shot.id} · {currentLbItem.shot.clipName} (
                {currentLbItem.shot.durationSec}s) · Captura {currentLbItem.idxInLoc + 1} de{' '}
                {currentLbItem.totalInLoc} en esta locación
              </div>
            </div>

            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-medium text-white transition hover:border-[#FF6F57] hover:bg-[#FF6F57]"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">Cerrar (Esc)</span>
            </button>
          </div>

          {/* Center Image Stage */}
          <div className="relative my-3 flex min-h-0 flex-1 items-center justify-center">
            <button
              type="button"
              onClick={() => stepLightbox(-1)}
              className="absolute left-1 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-[#12162E]/85 text-white shadow-lg transition hover:border-[#FF6F57] hover:bg-[#FF6F57] sm:left-4 sm:h-12 sm:w-12"
              aria-label="Foto anterior"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>

            <img
              src={currentLbItem.shot.src}
              alt={`${getTitle(currentLbItem.loc)} — ${currentLbItem.shot.clipName}`}
              className="max-h-[70vh] max-w-[90vw] rounded-xl border border-white/10 object-contain shadow-2xl sm:max-h-[74vh] sm:max-w-[82vw]"
            />

            <button
              type="button"
              onClick={() => stepLightbox(1)}
              className="absolute right-1 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-[#12162E]/85 text-white shadow-lg transition hover:border-[#FF6F57] hover:bg-[#FF6F57] sm:right-4 sm:h-12 sm:w-12"
              aria-label="Foto siguiente"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>

          {/* Bottom Filmstrip of Current Location + Hint */}
          <div className="mx-auto w-full max-w-5xl space-y-2">
            <div className="flex items-center justify-center gap-2 overflow-x-auto pb-1">
              {currentLbItem.loc.shots.map((s) => {
                const targetIdx = shotIndexByKey.get(`${currentLbItem.loc.id}:${s.id}`);
                const isSelected = targetIdx === lightboxIdx;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      if (targetIdx !== undefined) setLightboxIdx(targetIdx);
                    }}
                    className={`h-12 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                      isSelected
                        ? 'border-[#FF6F57] ring-2 ring-[#FF6F57]/40'
                        : 'border-white/10 opacity-55 hover:opacity-100'
                    }`}
                  >
                    <img src={s.src} alt={s.clipName} className="h-full w-full object-cover" />
                  </button>
                );
              })}
            </div>
            <div className="text-center text-[11px] text-slate-400">
              {lightboxIdx + 1} / {flatShots.length} total · Usa las flechas{' '}
              <span className="font-mono text-slate-200">←</span> y{' '}
              <span className="font-mono text-slate-200">→</span> del teclado para cambiar ·{' '}
              <span className="font-mono text-slate-200">Esc</span> para cerrar
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed right-5 bottom-5 z-[110] flex items-center gap-2 rounded-xl border border-[#FF6F57]/40 bg-[#1B2142] px-4 py-2.5 text-xs font-medium text-white shadow-xl">
          {syncState === 'cloud' ? (
            <Cloud className="h-4 w-4 text-emerald-400" />
          ) : (
            <CloudOff className="h-4 w-4 text-[#FFC557]" />
          )}
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
