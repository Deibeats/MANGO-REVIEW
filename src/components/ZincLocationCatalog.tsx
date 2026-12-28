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
  HardDrive,
  Link2,
  Menu,
  Pencil,
  RotateCcw,
  Search,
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
    const localMap: Record<string, string> = {};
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

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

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
      showToast('Enlace copiado');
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
    <div className="min-h-screen bg-[#F6F5F2] text-[#2A2F56] font-sans selection:bg-[#FF6F57] selection:text-white">
      {/* Crisp Editorial Top Bar (White paper + Navy & Coral Brandbook identity) */}
      <header className="sticky top-0 z-40 border-b border-[#2A2F56]/12 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1640px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-5">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center border border-[#2A2F56]/20 bg-white text-[#2A2F56] transition hover:border-[#FF6F57] hover:text-[#FF6F57] lg:hidden cursor-pointer"
              aria-label="Abrir índice de locaciones"
            >
              <Menu className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>

            <div className="flex min-w-0 items-center gap-2 sm:gap-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/wordmark-1.svg"
                alt="MANGOAMARGO"
                className="h-2.5 w-auto shrink-0 sm:h-5"
              />
              <span className="h-4 sm:h-5 w-px shrink-0 bg-[#2A2F56]/20" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/catalogo/zinc-nacional/brand/zinc-nacional-navy.png"
                alt="Zinc Nacional"
                className="h-3.5 w-auto shrink-0 sm:h-6"
              />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span
              className="hidden items-center gap-1.5 border border-[#2A2F56]/12 bg-[#F6F5F2] px-2.5 py-1.5 text-[11px] font-medium text-[#2A2F56]/75 xl:inline-flex"
              title={
                syncState === 'cloud'
                  ? 'Nombres sincronizados en la nube'
                  : 'Nombres guardados en este navegador'
              }
            >
              {syncState === 'cloud' ? (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                  <span>Sincronizado</span>
                </>
              ) : (
                <>
                  <HardDrive className="h-3 w-3 text-[#FF6F57]" />
                  <span>Guardado local</span>
                </>
              )}
            </span>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 border border-[#2A2F56]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[#2A2F56] transition hover:border-[#2A2F56] hover:bg-[#2A2F56] hover:text-white cursor-pointer"
            >
              <Link2 className="h-3.5 w-3.5 text-[#FF6F57]" />
              <span className="hidden sm:inline">Copiar enlace</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 bg-[#2A2F56] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#FF6F57] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Exportar CSV</span>
            </button>

            {editedCount > 0 && (
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex items-center gap-1.5 border border-[#FF6F57] bg-[#FF6F57]/10 px-2.5 py-1.5 text-xs font-semibold text-[#FF6F57] transition hover:bg-[#FF6F57] hover:text-white cursor-pointer"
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
        {/* Mobile Drawer Backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-[#2A2F56]/55 backdrop-blur-xs lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Editorial Table of Contents Sidebar (Brandbook Page 2 inspired) */}
        <aside
          className={`fixed top-0 bottom-0 left-0 z-50 w-80 overflow-y-auto border-r border-[#2A2F56]/12 bg-white px-5 py-6 transition-transform duration-200 lg:sticky lg:top-16 lg:z-20 lg:h-[calc(100vh-4rem)] lg:w-[315px] lg:shrink-0 lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="mb-4 flex items-center justify-between lg:hidden">
            <span className="text-sm font-bold tracking-tight text-[#FF6F57]">Índice</span>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="p-1.5 text-[#2A2F56] hover:text-[#FF6F57] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Editorial Underline Search */}
          <div className="relative mb-5">
            <Search className="pointer-events-none absolute top-1/2 left-0 h-4 w-4 -translate-y-1/2 text-[#2A2F56]/45" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar locación, zona o clip..."
              className="w-full border-b border-[#2A2F56]/25 bg-transparent py-2 pr-2 pl-6 text-xs text-[#2A2F56] placeholder:text-[#2A2F56]/40 focus:border-[#FF6F57] focus:outline-none"
            />
          </div>

          {/* Compact Zone Tabs */}
          <div className="mb-6 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveGroupFilter('all')}
              className={`px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                activeGroupFilter === 'all'
                  ? 'bg-[#2A2F56] text-white'
                  : 'bg-[#F6F5F2] text-[#2A2F56]/75 hover:bg-[#FF6F57]/12 hover:text-[#FF6F57]'
              }`}
            >
              Todas ({ZINC_CATALOG_LOCATIONS.length})
            </button>
            {ZINC_CATALOG_GROUPS.map((g) => {
              const count = ZINC_CATALOG_LOCATIONS.filter((l) => l.groupId === g.id).length;
              const shortLabel = g.label.split(/[\s,]+/)[0];
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setActiveGroupFilter(g.id)}
                  className={`px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    activeGroupFilter === g.id
                      ? 'bg-[#FF6F57] text-white'
                      : 'bg-[#F6F5F2] text-[#2A2F56]/75 hover:bg-[#FF6F57]/12 hover:text-[#FF6F57]'
                  }`}
                  title={g.label}
                >
                  {shortLabel} ({count})
                </button>
              );
            })}
          </div>

          {/* Table of Contents List (Brandbook Page 2 Coral Dots) */}
          <nav className="space-y-6 pb-8" aria-label="Locaciones por zona">
            {ZINC_CATALOG_GROUPS.map((group) => {
              const locs = filteredLocations.filter((l) => l.groupId === group.id);
              if (locs.length === 0) return null;
              return (
                <div key={group.id}>
                  <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#FF6F57]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#FF6F57]" />
                    <span>{group.label}</span>
                  </div>
                  <div className="space-y-0.5 border-l border-[#2A2F56]/10 pl-2">
                    {locs.map((loc) => {
                      const title = getTitle(loc);
                      const isActive = activeLocId === loc.id;
                      const isEdited = Boolean(overrides[loc.id]);
                      return (
                        <a
                          key={loc.id}
                          href={`#${loc.id}`}
                          onClick={() => setSidebarOpen(false)}
                          className={`group flex items-baseline justify-between gap-2 border-l-2 py-1.5 pr-2 pl-2.5 text-xs transition -ml-[9px] ${
                            isActive
                              ? 'border-[#FF6F57] bg-[#F6F5F2] font-semibold text-[#2A2F56]'
                              : 'border-transparent text-[#2A2F56]/75 hover:border-[#2A2F56]/30 hover:text-[#2A2F56]'
                          }`}
                          title={title}
                        >
                          <div className="flex min-w-0 items-baseline gap-2">
                            <span
                              className={`shrink-0 text-[11px] font-bold tabular-nums ${
                                isActive ? 'text-[#FF6F57]' : 'text-[#2A2F56]/40'
                              }`}
                            >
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
                            <span className="text-[10px] font-medium tabular-nums text-[#2A2F56]/45">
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

        {/* Main Editorial Content */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8 lg:px-10">
          {/* Signature MANGOAMARGO Brandbook Masthead (Page 1 Navy + Oversized Cropped Arch Watermark) */}
          <section className="relative mb-10 overflow-hidden bg-[#2A2F56] px-6 py-8 text-white sm:px-10 sm:py-11">
            {/* Giant Subtle Cropped MANGOAMARGO Arch Watermark (Brandbook Page 1) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 200 200"
              className="pointer-events-none absolute -right-10 -bottom-16 h-64 w-64 text-white/[0.045] sm:h-80 sm:w-80"
              fill="currentColor"
            >
              <path d="M58 112 L84 44 C90 28 110 28 116 44 L142 112 L118 112 L100 62 L82 112 Z" />
              <path d="M32 178 C46 134 154 134 168 178 L142 178 C132 156 68 156 58 178 Z" />
            </svg>

            <div className="relative z-10 flex flex-col justify-between gap-8 xl:flex-row xl:items-end">
              <div className="max-w-2xl">
                <div className="mb-4 flex items-center gap-3">
                  <span className="inline-block h-2 w-2 bg-[#FF6F57]" />
                  <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FFC557]">
                    Production Lookbook · Scouting Visual
                  </span>
                </div>
                <h1 className="text-3xl font-bold tracking-[-0.03em] text-white sm:text-4xl lg:text-[42px] lg:leading-[1.08]">
                  Catálogo de Locaciones
                  <span className="block text-[#FF6F57]">Zinc Nacional</span>
                </h1>
                <p className="mt-4 max-w-xl text-xs leading-relaxed text-white/75 sm:text-sm">
                  Selección visual de espacios industriales, operativos, deportivos y comunitarios.
                  Haz clic en cualquier título para adaptarlo al nombre oficial de planta, o abre
                  cualquier captura en pantalla completa y navega con{' '}
                  <span className="font-semibold text-[#FFC557]">← →</span> y{' '}
                  <span className="font-semibold text-[#FFC557]">Esc</span>.
                </p>
              </div>

              {/* Clean Brandbook Page-16 1px Coral Hairline Metrics Box */}
              <div className="grid shrink-0 grid-cols-3 border border-[#FF6F57]/75 bg-[#23274A]/70">
                <div className="border-r border-[#FF6F57]/40 px-4 py-3.5 sm:px-6">
                  <div className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                    {filteredLocations.length}
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-[#FFC557]">Locaciones</div>
                </div>
                <div className="border-r border-[#FF6F57]/40 px-4 py-3.5 sm:px-6">
                  <div className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                    {flatShots.length}
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-white/70">Capturas</div>
                </div>
                <div className="px-4 py-3.5 sm:px-6">
                  <div className="text-2xl font-bold tracking-tight text-[#FF6F57] sm:text-3xl">
                    {ZINC_CATALOG_GROUPS.length}
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-white/70">Zonas</div>
                </div>
              </div>
            </div>
          </section>

          {/* Grouped Editorial Lookbook Sections */}
          {filteredLocations.length === 0 ? (
            <div className="border border-[#2A2F56]/15 bg-white p-12 text-center">
              <p className="text-sm font-medium text-[#2A2F56]">
                No hay locaciones que coincidan con &ldquo;{query}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setActiveGroupFilter('all');
                }}
                className="mt-4 bg-[#FF6F57] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2A2F56] cursor-pointer"
              >
                Limpiar filtros
              </button>
            </div>
          ) : (
            <div className="space-y-12">
              {ZINC_CATALOG_GROUPS.map((group) => {
                const locs = filteredLocations.filter((l) => l.groupId === group.id);
                if (locs.length === 0) return null;
                return (
                  <div key={group.id} className="space-y-6">
                    {/* Crisp Editorial Chapter Header */}
                    <div className="flex items-center gap-4 border-b-2 border-[#2A2F56] pb-2.5">
                      <span className="h-2.5 w-2.5 shrink-0 bg-[#FF6F57]" />
                      <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-[#2A2F56] sm:text-sm">
                        {group.label}
                      </h2>
                      <span className="ml-auto text-xs font-semibold text-[#2A2F56]/45">
                        {locs.length} {locs.length === 1 ? 'espacio' : 'espacios'}
                      </span>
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
                          className="scroll-mt-20 border border-[#2A2F56]/12 bg-white p-5 sm:p-7"
                        >
                          {/* Section Header with Editorial Oversized Numeral */}
                          <div className="flex flex-col justify-between gap-4 border-b border-[#2A2F56]/10 pb-5 sm:flex-row sm:items-start">
                            <div className="flex min-w-0 flex-1 items-start gap-4">
                              <div className="shrink-0 text-3xl font-bold leading-none tracking-[-0.04em] text-[#FF6F57] sm:text-4xl">
                                {String(loc.index).padStart(2, '0')}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#2A2F56]/55">
                                    {loc.defaultBlock}
                                  </span>
                                  {isEdited && (
                                    <span className="bg-[#FFC557]/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2A2F56]">
                                      Renombrado
                                    </span>
                                  )}
                                </div>

                                {/* Inline Editable Heading */}
                                <div className="mt-1">
                                  {isEditing ? (
                                    <div className="mt-1 flex flex-wrap items-center gap-2">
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
                                        className="min-w-[260px] flex-1 border border-[#FF6F57] bg-[#F6F5F2] px-3 py-1.5 text-base font-bold text-[#2A2F56] focus:outline-none sm:text-lg"
                                        placeholder={loc.defaultTitle}
                                      />
                                      <button
                                        type="button"
                                        onClick={() => void commitEditing(loc)}
                                        className="inline-flex items-center gap-1 bg-[#2A2F56] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#FF6F57] cursor-pointer"
                                      >
                                        <Check className="h-3.5 w-3.5" />
                                        Guardar
                                      </button>
                                      <button
                                        type="button"
                                        onClick={cancelEditing}
                                        className="border border-[#2A2F56]/20 bg-white px-3 py-2 text-xs font-semibold text-[#2A2F56]/75 hover:border-[#2A2F56] cursor-pointer"
                                      >
                                        Cancelar
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="flex flex-wrap items-center gap-2.5">
                                      <h3
                                        onClick={() => startEditing(loc)}
                                        className="cursor-pointer text-lg font-bold tracking-[-0.02em] text-[#2A2F56] transition hover:text-[#FF6F57] sm:text-xl"
                                        title="Haz clic para cambiar el nombre de esta locación"
                                      >
                                        {title}
                                      </h3>
                                      <button
                                        type="button"
                                        onClick={() => startEditing(loc)}
                                        className="inline-flex items-center gap-1 border border-[#2A2F56]/18 bg-[#F6F5F2] px-2 py-0.5 text-[11px] font-semibold text-[#2A2F56]/75 transition hover:border-[#FF6F57] hover:bg-[#FF6F57] hover:text-white cursor-pointer"
                                      >
                                        <Pencil className="h-3 w-3" />
                                        Renombrar
                                      </button>
                                      {isEdited && (
                                        <button
                                          type="button"
                                          onClick={() => void revertSingleLocation(loc)}
                                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2A2F56]/50 underline underline-offset-2 hover:text-[#FF6F57] cursor-pointer"
                                          title={`Original: ${loc.defaultTitle}`}
                                        >
                                          Restaurar original
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="shrink-0 text-xs font-bold uppercase tracking-wider text-[#2A2F56]/55 sm:text-right">
                              {loc.shots.length}{' '}
                              {loc.shots.length === 1 ? 'referencia' : 'referencias'}
                            </div>
                          </div>

                          {/* Production Notes (Brandbook Page 16 1px Coral Accent Frame) */}
                          <div className="my-5 grid gap-4 border-l-2 border-[#FF6F57] bg-[#F6F5F2] px-4 py-3.5 text-xs leading-relaxed text-[#2A2F56]/85 sm:grid-cols-2 sm:text-[13px]">
                            <div>
                              <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#FF6F57]">
                                Planos sugeridos
                              </span>
                              <span className="mt-1 block">{loc.shotsNote}</span>
                            </div>
                            <div>
                              <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#2A2F56]">
                                Luz / Equipo / EPP
                              </span>
                              <span className="mt-1 block">{loc.lightEpp}</span>
                            </div>
                          </div>

                          {/* Editorial Contact Sheet Grid */}
                          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                            {loc.shots.map((shot) => {
                              const gIdx = shotIndexByKey.get(`${loc.id}:${shot.id}`) ?? 0;
                              return (
                                <button
                                  key={`${loc.id}-${shot.id}`}
                                  type="button"
                                  onClick={() => setLightboxIdx(gIdx)}
                                  className="group relative overflow-hidden border border-[#2A2F56]/12 bg-[#F6F5F2] text-left transition hover:border-[#FF6F57] focus:outline-none focus:ring-2 focus:ring-[#FF6F57] cursor-pointer"
                                >
                                  <div className="relative aspect-video w-full overflow-hidden bg-[#191D33]">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={shot.src}
                                      alt={`${title} — ${shot.clipName}`}
                                      loading="lazy"
                                      className="h-full w-full object-cover object-[50%_20%] transition duration-300 group-hover:scale-[1.03]"
                                    />
                                    <div className="absolute inset-0 flex items-end justify-end bg-gradient-to-t from-[#2A2F56]/60 via-transparent to-transparent p-2 opacity-0 transition group-hover:opacity-100">
                                      <span className="inline-flex items-center gap-1 bg-[#FF6F57] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                                        <Expand className="h-3 w-3" />
                                        Ampliar
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 border-t border-[#2A2F56]/8 bg-white px-2.5 py-2 text-[11px]">
                                    <span className="truncate font-medium text-[#2A2F56]">
                                      <span className="font-bold text-[#FF6F57]">#{shot.id}</span> ·{' '}
                                      {shot.clipName}
                                    </span>
                                    {shot.durationSec > 0 && (
                                      <span className="shrink-0 font-mono text-[10px] text-[#2A2F56]/45">
                                        {shot.durationSec}s
                                      </span>
                                    )}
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

          {/* Editorial Co-Branded Footer */}
          <footer className="mt-14 flex flex-col items-center justify-between gap-4 border-t-2 border-[#2A2F56] pt-6 text-xs text-[#2A2F56]/65 sm:flex-row">
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/wordmark-1.svg" alt="MANGOAMARGO" className="h-4 w-auto" />
              <span className="text-[#FF6F57] font-bold">×</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/catalogo/zinc-nacional/brand/zinc-nacional-navy.png"
                alt="Zinc Nacional"
                className="h-4 w-auto"
              />
            </div>
            <div className="font-medium">Catálogo de Locaciones · Uso interno de producción</div>
          </footer>
        </main>
      </div>

      {/* Cinema Full-Screen Lightbox (Pure dark room for optimal photo inspection + keyboard ← → Esc) */}
      {currentLbItem && lightboxIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Visualizador de capturas"
          className="fixed inset-0 z-[100] flex flex-col justify-between bg-[#0B0D14]/96 p-3 backdrop-blur-md sm:p-5"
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
          {/* Top bar */}
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="bg-[#FF6F57] px-2 py-0.5 text-xs font-bold text-white">
                  {String(currentLbItem.loc.index).padStart(2, '0')}
                </span>
                <span className="truncate text-sm font-bold text-white sm:text-base">
                  {getTitle(currentLbItem.loc)}
                </span>
              </div>
              <div className="mt-1 text-xs text-white/60">
                #{currentLbItem.shot.id} · {currentLbItem.shot.clipName}
                {currentLbItem.shot.durationSec > 0 ? ` (${currentLbItem.shot.durationSec}s)` : ''}{' '}
                · Captura {currentLbItem.idxInLoc + 1} de {currentLbItem.totalInLoc} en esta locación
              </div>
            </div>

            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              className="inline-flex shrink-0 items-center gap-1.5 border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:border-[#FF6F57] hover:bg-[#FF6F57] cursor-pointer"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">Cerrar (Esc)</span>
            </button>
          </div>

          {/* Main Photo Stage */}
          <div className="relative my-3 flex min-h-0 flex-1 items-center justify-center">
            <button
              type="button"
              onClick={() => stepLightbox(-1)}
              className="absolute left-1 z-10 flex h-11 w-11 items-center justify-center border border-white/25 bg-[#2A2F56]/90 text-white transition hover:border-[#FF6F57] hover:bg-[#FF6F57] sm:left-4 sm:h-12 sm:w-12 cursor-pointer"
              aria-label="Foto anterior"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={currentLbItem.shot.src}
              alt={`${getTitle(currentLbItem.loc)} — ${currentLbItem.shot.clipName}`}
              className="max-h-[75vh] max-w-[92vw] object-contain shadow-2xl sm:max-h-[78vh] sm:max-w-[84vw]"
            />

            <button
              type="button"
              onClick={() => stepLightbox(1)}
              className="absolute right-1 z-10 flex h-11 w-11 items-center justify-center border border-white/25 bg-[#2A2F56]/90 text-white transition hover:border-[#FF6F57] hover:bg-[#FF6F57] sm:right-4 sm:h-12 sm:w-12 cursor-pointer"
              aria-label="Foto siguiente"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>

          {/* Bottom Filmstrip */}
          <div className="mx-auto w-full max-w-5xl space-y-2">
            <div className="flex items-center justify-center gap-1.5 overflow-x-auto pb-1">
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
                    className={`h-12 w-20 shrink-0 overflow-hidden border-2 transition cursor-pointer ${
                      isSelected
                        ? 'border-[#FF6F57]'
                        : 'border-white/15 opacity-50 hover:opacity-100'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={s.src}
                      alt={s.clipName}
                      className="h-full w-full object-cover object-[50%_20%]"
                    />
                  </button>
                );
              })}
            </div>
            <div className="text-center text-[11px] text-white/55">
              {lightboxIdx + 1} / {flatShots.length} total · Usa las flechas{' '}
              <span className="font-mono text-[#FFC557]">←</span> y{' '}
              <span className="font-mono text-[#FFC557]">→</span> para navegar ·{' '}
              <span className="font-mono text-[#FFC557]">Esc</span> para cerrar
            </div>
          </div>
        </div>
      )}

      {/* Flat Editorial Toast */}
      {toast && (
        <div className="fixed right-5 bottom-5 z-[110] flex items-center gap-2.5 border-l-4 border-[#FF6F57] bg-[#2A2F56] px-4 py-3 text-xs font-semibold text-white shadow-xl">
          {syncState === 'cloud' ? (
            <Cloud className="h-4 w-4 text-[#FFC557]" />
          ) : (
            <CloudOff className="h-4 w-4 text-[#FFC557]" />
          )}
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
