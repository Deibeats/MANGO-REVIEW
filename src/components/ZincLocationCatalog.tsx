'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Download,
  Expand,
  HardDrive,
  Info,
  Link2,
  List,
  Pencil,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  SHOT_TYPES,
  ZINC_CATALOG_GROUPS,
  ZINC_CATALOG_LOCATIONS,
  type CatalogLocation,
  type CatalogShot,
  type ShotType,
} from '@/lib/catalogs/zinc-nacional-data';

const LOCAL_TITLES_KEY = 'zinc-nacional-catalog-overrides-v1';
const LOCAL_TAGS_KEY = 'zinc-nacional-catalog-shot-tags-v1';

interface FlatShotItem {
  loc: CatalogLocation;
  shot: CatalogShot;
  shotKey: string;
  shotType: ShotType;
  idxInLoc: number;
  totalInLoc: number;
  globalIdx: number;
}

const SHOT_TYPE_STYLES: Record<ShotType, string> = {
  Hero: 'bg-[#FF6F57] text-white border-[#FF6F57]',
  General: 'bg-white/14 text-white border-white/20',
  Ubicación: 'bg-[#FFC557]/20 text-[#FFC557] border-[#FFC557]/40',
  'Close-up': 'bg-sky-500/20 text-sky-200 border-sky-400/35',
  OTS: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35',
  Aérea: 'bg-[#2A2F56] text-[#FFC557] border-[#FFC557]/40',
};

export default function ZincLocationCatalog() {
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [shotTagOverrides, setShotTagOverrides] = useState<Record<string, ShotType>>({});
  const [syncState, setSyncState] = useState<'loading' | 'cloud' | 'local'>('loading');

  const [query, setQuery] = useState('');
  const [activeGroupFilter, setActiveGroupFilter] = useState<string>('all');
  const [activeShotTypeFilter, setActiveShotTypeFilter] = useState<ShotType | 'all'>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>({});
  const [openTagMenuKey, setOpenTagMenuKey] = useState<string | null>(null);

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
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2400);
  }, []);

  // Pick real golden-hour plant aerial for the cinematic hero banner
  const heroBgSrc = useMemo(() => {
    const droneLoc = ZINC_CATALOG_LOCATIONS.find((l) => l.id === '19_Tomas_Aereas_Planta_Drone');
    const preferred = droneLoc?.shots.find((s) => s.clipName.includes('164743')) || droneLoc?.shots[0];
    return preferred?.src || ZINC_CATALOG_LOCATIONS[0]?.shots[0]?.src || '';
  }, []);

  // Load saved names + shot types (localStorage + cloud sync)
  useEffect(() => {
    try {
      const rawTitles = window.localStorage.getItem(LOCAL_TITLES_KEY);
      if (rawTitles) {
        const parsed = JSON.parse(rawTitles) as Record<string, string | { title?: string }>;
        const localMap: Record<string, string> = {};
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'string' && v.trim()) localMap[k] = v.trim();
          else if (v && typeof v === 'object' && v.title?.trim()) localMap[k] = v.title.trim();
        }
        setOverrides(localMap);
      }
      const rawTags = window.localStorage.getItem(LOCAL_TAGS_KEY);
      if (rawTags) {
        setShotTagOverrides(JSON.parse(rawTags) as Record<string, ShotType>);
      }
    } catch {
      // ignore malformed localStorage
    }

    fetch('/api/catalogs/zinc-nacional/overrides', { cache: 'no-store' })
      .then((r) => r.json())
      .then(
        (data: {
          synced?: boolean;
          overrides?: Record<string, { title: string }>;
          shotTags?: Record<string, string>;
        }) => {
          if (data.synced) {
            setSyncState('cloud');
            const cloudTitles: Record<string, string> = {};
            for (const [k, v] of Object.entries(data.overrides || {})) {
              if (v?.title?.trim()) cloudTitles[k] = v.title.trim();
            }
            if (Object.keys(cloudTitles).length > 0) {
              setOverrides(cloudTitles);
              try {
                window.localStorage.setItem(LOCAL_TITLES_KEY, JSON.stringify(cloudTitles));
              } catch {}
            }
            const cloudTags: Record<string, ShotType> = {};
            for (const [k, v] of Object.entries(data.shotTags || {})) {
              if (SHOT_TYPES.includes(v as ShotType)) cloudTags[k] = v as ShotType;
            }
            if (Object.keys(cloudTags).length > 0) {
              setShotTagOverrides(cloudTags);
              try {
                window.localStorage.setItem(LOCAL_TAGS_KEY, JSON.stringify(cloudTags));
              } catch {}
            }
          } else {
            setSyncState('local');
          }
        }
      )
      .catch(() => setSyncState('local'));
  }, []);

  // Close tag menu on outside click
  useEffect(() => {
    if (!openTagMenuKey) return;
    const onClick = () => setOpenTagMenuKey(null);
    window.addEventListener('click', onClick);
    return () => window.removeEventListener('click', onClick);
  }, [openTagMenuKey]);

  const getTitle = useCallback(
    (loc: CatalogLocation) => overrides[loc.id]?.trim() || loc.defaultTitle,
    [overrides]
  );

  const getShotKey = (locId: string, shotId: number) => `${locId}:${shotId}`;

  const getShotType = useCallback(
    (locId: string, shot: CatalogShot): ShotType => {
      const k = getShotKey(locId, shot.id);
      return shotTagOverrides[k] || shot.defaultShotType || 'General';
    },
    [shotTagOverrides]
  );

  const editedCount = Object.keys(overrides).length;
  const totalShotsAll = useMemo(
    () => ZINC_CATALOG_LOCATIONS.reduce((acc, l) => acc + l.shots.length, 0),
    []
  );

  // Filter locations & shots by zone, search query, and shot type
  const filteredLocations = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ZINC_CATALOG_LOCATIONS.map((loc) => {
      if (activeGroupFilter !== 'all' && loc.groupId !== activeGroupFilter) return null;

      const locMatchesText =
        !q ||
        [
          String(loc.index).padStart(2, '0'),
          getTitle(loc),
          loc.defaultTitle,
          loc.defaultBlock,
          loc.shotsNote,
          loc.lightEpp,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);

      const matchingShots = loc.shots.filter((shot) => {
        const sType = getShotType(loc.id, shot);
        if (activeShotTypeFilter !== 'all' && sType !== activeShotTypeFilter) return false;
        if (locMatchesText) return true;
        return `${shot.clipName} #${shot.id} ${sType}`.toLowerCase().includes(q);
      });

      if (matchingShots.length === 0) return null;
      return { loc, shots: matchingShots };
    }).filter((x): x is { loc: CatalogLocation; shots: CatalogShot[] } => x !== null);
  }, [query, activeGroupFilter, activeShotTypeFilter, getTitle, getShotType]);

  const flatShots = useMemo<FlatShotItem[]>(() => {
    const list: FlatShotItem[] = [];
    let counter = 0;
    for (const entry of filteredLocations) {
      entry.shots.forEach((shot, idxInLoc) => {
        const shotKey = getShotKey(entry.loc.id, shot.id);
        list.push({
          loc: entry.loc,
          shot,
          shotKey,
          shotType: getShotType(entry.loc.id, shot),
          idxInLoc,
          totalInLoc: entry.shots.length,
          globalIdx: counter++,
        });
      });
    }
    return list;
  }, [filteredLocations, getShotType]);

  const shotIndexByKey = useMemo(() => {
    const map = new Map<string, number>();
    flatShots.forEach((item) => map.set(item.shotKey, item.globalIdx));
    return map;
  }, [flatShots]);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  const startEditing = (loc: CatalogLocation) => {
    setEditingId(loc.id);
    setDraftTitle(getTitle(loc));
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
      window.localStorage.setItem(LOCAL_TITLES_KEY, JSON.stringify(next));
    } catch {}

    try {
      const res = await fetch('/api/catalogs/zinc-nacional/overrides', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sectionId: loc.id, customTitle: isDefault ? null : trimmed }),
      });
      const data = (await res.json()) as { synced?: boolean };
      setSyncState(data.synced ? 'cloud' : 'local');
      showToast(data.synced ? 'Nombre guardado en la nube' : 'Nombre guardado localmente');
    } catch {
      setSyncState('local');
      showToast('Nombre guardado localmente');
    }
  };

  const handleChangeShotType = async (locId: string, shot: CatalogShot, newType: ShotType) => {
    const key = getShotKey(locId, shot.id);
    const next = { ...shotTagOverrides, [key]: newType };
    setShotTagOverrides(next);
    setOpenTagMenuKey(null);
    try {
      window.localStorage.setItem(LOCAL_TAGS_KEY, JSON.stringify(next));
    } catch {}

    try {
      const res = await fetch('/api/catalogs/zinc-nacional/overrides', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shotKey: key, shotType: newType }),
      });
      const data = (await res.json()) as { synced?: boolean };
      setSyncState(data.synced ? 'cloud' : 'local');
      showToast(`Plano actualizado a "${newType}"`);
    } catch {
      setSyncState('local');
      showToast(`Plano guardado: ${newType}`);
    }
  };

  const handleResetAll = async () => {
    if (editedCount === 0) return;
    if (!window.confirm('¿Restablecer todos los nombres de locaciones a sus valores originales?')) {
      return;
    }
    setOverrides({});
    try {
      window.localStorage.removeItem(LOCAL_TITLES_KEY);
    } catch {}
    try {
      await fetch('/api/catalogs/zinc-nacional/overrides', { method: 'DELETE' });
    } catch {}
    showToast('Nombres restablecidos');
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Enlace copiado');
    } catch {
      showToast('Copia la URL desde tu navegador');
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
        'Tipos_de_Plano',
        'Planos_Sugeridos',
        'Luz_Equipo_EPP',
      ],
    ];
    const groupNameById = Object.fromEntries(ZINC_CATALOG_GROUPS.map((g) => [g.id, g.label]));
    ZINC_CATALOG_LOCATIONS.forEach((loc) => {
      const typesSummary = Array.from(new Set(loc.shots.map((s) => getShotType(loc.id, s)))).join(
        ' / '
      );
      rows.push([
        String(loc.index).padStart(2, '0'),
        groupNameById[loc.groupId] || '',
        getTitle(loc),
        loc.defaultBlock,
        loc.shots.length,
        typesSummary,
        loc.shotsNote,
        loc.lightEpp,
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
    showToast('CSV exportado con nombres y tipos de plano');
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
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxIdx, stepLightbox]);

  const currentLbItem = lightboxIdx !== null ? flatShots[lightboxIdx] ?? null : null;

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#0A0A0D] text-[#F5F5F7] font-sans selection:bg-[#FF6F57] selection:text-white">
      {/* Floating Translucent Cinema Top Bar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0A0A0D]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-15 max-w-[1680px] items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-8 w-8 sm:h-9 sm:w-auto items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.05] sm:px-3 text-xs font-semibold text-white transition hover:border-[#FF6F57] hover:bg-[#FF6F57] cursor-pointer shrink-0"
              aria-label="Abrir índice rápido"
            >
              <List className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Índice</span>
              <span className="hidden sm:inline rounded-full bg-white/15 px-1.5 py-0.5 text-[10px]">
                {ZINC_CATALOG_LOCATIONS.length}
              </span>
            </button>

            <div className="flex min-w-0 items-center gap-1.5 sm:gap-3.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/wordmark-2.svg"
                alt="MANGOAMARGO"
                className="h-2.5 w-auto shrink-0 sm:h-4"
              />
              <span className="h-3.5 w-px shrink-0 bg-white/20 sm:h-4" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/catalogo/zinc-nacional/brand/zinc-nacional-white.png"
                alt="Zinc Nacional"
                className="h-3 w-auto shrink-0 sm:h-5"
              />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <span
              className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-zinc-400 lg:inline-flex"
              title={
                syncState === 'cloud'
                  ? 'Nombres y tipos de plano sincronizados en la nube'
                  : 'Cambios guardados en este navegador'
              }
            >
              {syncState === 'cloud' ? (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span>Sincronizado</span>
                </>
              ) : (
                <>
                  <HardDrive className="h-3 w-3 text-[#FFC557]" />
                  <span>Local</span>
                </>
              )}
            </span>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex h-8 w-8 sm:h-9 sm:w-auto items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] sm:px-3 text-xs font-medium text-zinc-200 transition hover:border-white/30 hover:text-white cursor-pointer"
              title="Copiar enlace directo"
            >
              <Link2 className="h-3.5 w-3.5 text-[#FFC557]" />
              <span className="hidden md:inline">Enlace</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-8 w-8 sm:h-9 sm:w-auto items-center justify-center gap-1.5 rounded-full bg-[#FF6F57] sm:px-3.5 text-xs font-semibold text-white transition hover:bg-[#ff826d] cursor-pointer"
              title="Exportar escaleta CSV"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">CSV</span>
            </button>

            {editedCount > 0 && (
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-amber-400/30 bg-amber-400/10 text-[#FFC557] transition hover:bg-amber-400/20 cursor-pointer"
                title={`Restablecer ${editedCount} nombres editados`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Slide-out Quick Index Drawer (keeps main gallery 100% edge-to-edge cinema!) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="h-full w-[86vw] max-w-sm overflow-y-auto border-r border-white/10 bg-[#111116] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#FF6F57]">
                  Navegación rápida
                </div>
                <div className="mt-0.5 text-sm font-bold text-white">
                  {ZINC_CATALOG_LOCATIONS.length} Locaciones · {totalShotsAll} Capturas HD
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/8 text-zinc-300 hover:bg-[#FF6F57] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="space-y-6 pb-8">
              {ZINC_CATALOG_GROUPS.map((group) => {
                const locs = ZINC_CATALOG_LOCATIONS.filter((l) => l.groupId === group.id);
                return (
                  <div key={group.id}>
                    <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFC557]">
                      {group.label}
                    </div>
                    <div className="space-y-1">
                      {locs.map((loc) => (
                        <a
                          key={loc.id}
                          href={`#${loc.id}`}
                          onClick={() => {
                            setActiveGroupFilter('all');
                            setActiveShotTypeFilter('all');
                            setQuery('');
                            setDrawerOpen(false);
                          }}
                          className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs text-zinc-300 transition hover:bg-white/[0.07] hover:text-white"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="font-mono text-[11px] font-bold text-[#FF6F57]">
                              {String(loc.index).padStart(2, '0')}
                            </span>
                            <span className="truncate">{getTitle(loc)}</span>
                          </div>
                          <span className="shrink-0 text-[10px] text-zinc-500">
                            {loc.shots.length}
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Full-Bleed Cinematic Photo Hero (uses real golden-hour Zinc Nacional drone frame!) */}
      <section className="relative overflow-hidden border-b border-white/[0.08]">
        {heroBgSrc && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={heroBgSrc}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-35 scale-[1.02]"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0D] via-[#0A0A0D]/72 to-[#0A0A0D]/45" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0D]/90 via-[#0A0A0D]/45 to-transparent" />

        <div className="relative z-10 mx-auto max-w-[1680px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#FF6F57]/40 bg-[#FF6F57]/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FFC557]">
                <Camera className="h-3.5 w-3.5 text-[#FF6F57]" />
                <span>Scouting Visual · Director&apos;s Lookbook</span>
              </div>
              <h1 className="text-3xl font-bold tracking-[-0.03em] text-white sm:text-5xl lg:text-[54px] lg:leading-[1.04]">
                Catálogo de Locaciones
                <span className="mt-1 block text-[#FF6F57]">Zinc Nacional</span>
              </h1>
              <p className="mt-4 max-w-xl text-xs leading-relaxed text-zinc-300 sm:text-sm">
                Archivo visual en HD para planeación de rodajes. Renombra cualquier locación con un
                clic, etiqueta cada foto por tipo de plano (Hero, General, OTS, Close-up, Aérea) y
                recorre en pantalla completa con <span className="font-semibold text-white">← →</span>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6 border-t border-white/15 pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
              <div>
                <div className="text-3xl font-bold tracking-tight text-white">
                  {filteredLocations.length}
                </div>
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">Locaciones</div>
              </div>
              <div>
                <div className="text-3xl font-bold tracking-tight text-[#FFC557]">
                  {flatShots.length}
                </div>
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">Tomas HD</div>
              </div>
              <div>
                <div className="text-3xl font-bold tracking-tight text-[#FF6F57]">
                  {ZINC_CATALOG_GROUPS.length}
                </div>
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">Zonas</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sleek Sticky Filter & Shot-Type Control Strip */}
      <div className="sticky top-15 z-30 border-b border-white/[0.08] bg-[#0F0F14]/92 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1680px] flex-col gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-2.5 lg:flex-row lg:items-center">
            {/* Zone filter tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setActiveGroupFilter('all')}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  activeGroupFilter === 'all'
                    ? 'bg-white text-[#0A0A0D]'
                    : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12] hover:text-white'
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
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      activeGroupFilter === g.id
                        ? 'bg-[#FF6F57] text-white'
                        : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12] hover:text-white'
                    }`}
                    title={g.label}
                  >
                    {shortLabel} ({count})
                  </button>
                );
              })}
            </div>

            {/* Search input */}
            <div className="relative w-full lg:w-72 shrink-0">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar locación, clip o plano..."
                className="w-full rounded-full border border-white/12 bg-black/50 py-1.5 pr-4 pl-9 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF6F57] focus:outline-none"
              />
            </div>
          </div>

          {/* Shot-Type Filter Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-t border-white/[0.06] pt-2.5">
            <span className="inline-flex shrink-0 items-center gap-1.5 pr-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <SlidersHorizontal className="h-3 w-3 text-[#FFC557]" />
              Plano:
            </span>
            <button
              type="button"
              onClick={() => setActiveShotTypeFilter('all')}
              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                activeShotTypeFilter === 'all'
                  ? 'border-[#FFC557] bg-[#FFC557]/15 text-[#FFC557]'
                  : 'border-white/10 bg-transparent text-zinc-400 hover:border-white/25 hover:text-white'
              }`}
            >
              Todos
            </button>
            {SHOT_TYPES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setActiveShotTypeFilter(activeShotTypeFilter === st ? 'all' : st)}
                className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                  activeShotTypeFilter === st
                    ? SHOT_TYPE_STYLES[st]
                    : 'border-white/10 bg-transparent text-zinc-400 hover:border-white/25 hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Full-Width Cinema Lookbook Gallery */}
      <main className="mx-auto max-w-[1680px] px-4 py-10 sm:px-6 lg:px-8">
        {filteredLocations.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#121218] p-14 text-center">
            <p className="text-sm text-zinc-300">
              No hay tomas que coincidan con los filtros actuales.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setActiveGroupFilter('all');
                setActiveShotTypeFilter('all');
              }}
              className="mt-4 rounded-full bg-[#FF6F57] px-5 py-2 text-xs font-semibold text-white hover:bg-[#ff826d] cursor-pointer"
            >
              Mostrar todo el catálogo
            </button>
          </div>
        ) : (
          <div className="space-y-16">
            {filteredLocations.map(({ loc, shots }) => {
              const title = getTitle(loc);
              const isEditing = editingId === loc.id;
              const isEdited = Boolean(overrides[loc.id]);
              const showNotes = Boolean(openNotes[loc.id]);
              const groupLabel =
                ZINC_CATALOG_GROUPS.find((g) => g.id === loc.groupId)?.label || '';

              return (
                <section
                  key={loc.id}
                  id={loc.id}
                  data-loc-section={loc.id}
                  className="scroll-mt-36"
                >
                  {/* Clean Cinema Section Header */}
                  <div className="mb-5 flex flex-col justify-between gap-4 border-b border-white/[0.1] pb-4 md:flex-row md:items-end">
                    <div className="flex min-w-0 flex-1 items-baseline gap-4">
                      <span className="shrink-0 font-mono text-3xl font-bold tracking-tighter text-[#FF6F57]/90 sm:text-4xl">
                        {String(loc.index).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400">
                          <span className="text-[#FFC557]">{groupLabel}</span>
                          <span>·</span>
                          <span>{loc.defaultBlock}</span>
                          {isEdited && (
                            <span className="rounded-full bg-[#FF6F57]/20 px-2 py-0.5 text-[10px] font-semibold text-[#FF6F57]">
                              Editado
                            </span>
                          )}
                        </div>

                        {isEditing ? (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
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
                                  setEditingId(null);
                                }
                              }}
                              maxLength={160}
                              className="min-w-[260px] flex-1 rounded-lg border border-[#FF6F57] bg-[#16161D] px-3 py-1.5 text-lg font-bold text-white focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => void commitEditing(loc)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#FF6F57] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#ff826d] cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Guardar
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-lg border border-white/15 px-3 py-2 text-xs text-zinc-300 hover:bg-white/10 cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div className="mt-1 flex flex-wrap items-center gap-2.5">
                            <h2
                              onClick={() => startEditing(loc)}
                              className="cursor-pointer text-xl font-bold tracking-[-0.02em] text-white transition hover:text-[#FFC557] sm:text-2xl"
                              title="Haz clic para renombrar esta locación"
                            >
                              {title}
                            </h2>
                            <button
                              type="button"
                              onClick={() => startEditing(loc)}
                              className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-zinc-400 transition hover:border-[#FF6F57] hover:text-white cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                              Renombrar
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenNotes((prev) => ({ ...prev, [loc.id]: !prev[loc.id] }))
                        }
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                          showNotes
                            ? 'border-[#FFC557]/50 bg-[#FFC557]/15 text-[#FFC557]'
                            : 'border-white/12 bg-white/[0.04] text-zinc-300 hover:border-white/30 hover:text-white'
                        }`}
                      >
                        <Info className="h-3.5 w-3.5" />
                        <span>Notas de rodaje</span>
                      </button>
                      <span className="font-mono text-xs text-zinc-500">
                        {shots.length} {shots.length === 1 ? 'toma' : 'tomas'}
                      </span>
                    </div>
                  </div>

                  {/* Collapsible Production Notes (keeps photography clean & uncluttered!) */}
                  {showNotes && (
                    <div className="mb-5 grid gap-4 rounded-xl border border-white/10 bg-[#14141B] p-4 text-xs leading-relaxed text-zinc-300 sm:grid-cols-2">
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#FF6F57]">
                          Planos sugeridos
                        </span>
                        <p className="mt-1">{loc.shotsNote}</p>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFC557]">
                          Luz / Equipo / EPP
                        </span>
                        <p className="mt-1">{loc.lightEpp}</p>
                      </div>
                    </div>
                  )}

                  {/* Large Edge-to-Edge Cinema Frame Grid (3-col lg, 4-col 2xl) */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                    {shots.map((shot) => {
                      const shotKey = getShotKey(loc.id, shot.id);
                      const gIdx = shotIndexByKey.get(shotKey) ?? 0;
                      const currentType = getShotType(loc.id, shot);
                      const menuOpen = openTagMenuKey === shotKey;

                      return (
                        <div
                          key={shotKey}
                          className="group relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#121218] transition duration-200 hover:border-[#FF6F57]/65"
                        >
                          {/* Clickable Photo Frame -> Opens Full HD Lightbox */}
                          <button
                            type="button"
                            onClick={() => setLightboxIdx(gIdx)}
                            className="relative block aspect-video w-full overflow-hidden bg-black text-left cursor-pointer focus:outline-none"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={shot.src}
                              alt={`${title} — ${shot.clipName}`}
                              loading="lazy"
                              className="h-full w-full object-cover object-[50%_20%] transition duration-500 group-hover:scale-[1.04]"
                            />
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/30 opacity-65 transition group-hover:opacity-85" />

                            {/* Expand icon bottom-right on hover */}
                            <span className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
                              <Expand className="h-3 w-3 text-[#FF6F57]" />
                              HD
                            </span>

                            {/* Bottom-left subtle clip caption */}
                            <div className="pointer-events-none absolute right-14 bottom-2.5 left-3 truncate text-[11px] font-medium text-white/90 drop-shadow">
                              <span className="font-mono text-[#FFC557]">#{shot.id}</span> ·{' '}
                              {shot.clipName}
                            </div>
                          </button>

                          {/* Interactive Shot-Type Badge (Top-Left, 1-click reclassify!) */}
                          <div
                            className="absolute top-2.5 left-2.5 z-10"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => setOpenTagMenuKey(menuOpen ? null : shotKey)}
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition cursor-pointer ${SHOT_TYPE_STYLES[currentType]}`}
                              title="Cambiar tipo de plano"
                            >
                              {currentType}
                            </button>

                            {menuOpen && (
                              <div className="mt-1.5 w-36 overflow-hidden rounded-xl border border-white/15 bg-[#16161F]/98 p-1 shadow-2xl backdrop-blur-xl">
                                <div className="px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-zinc-500">
                                  Tipo de plano
                                </div>
                                {SHOT_TYPES.map((st) => (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() => void handleChangeShotType(loc.id, shot, st)}
                                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition cursor-pointer ${
                                      st === currentType
                                        ? 'bg-[#FF6F57] font-semibold text-white'
                                        : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                                    }`}
                                  >
                                    <span>{st}</span>
                                    {st === currentType && <Check className="h-3 w-3" />}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {/* Minimal Cinema Footer */}
        <footer className="mt-20 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-zinc-500 sm:flex-row">
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/wordmark-2.svg" alt="MANGOAMARGO" className="h-3.5 w-auto opacity-75" />
            <span className="text-[#FF6F57]">×</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/catalogo/zinc-nacional/brand/zinc-nacional-white.png"
              alt="Zinc Nacional"
              className="h-4 w-auto opacity-75"
            />
          </div>
          <div>Catálogo de Locaciones · Producción Audiovisual</div>
        </footer>
      </main>

      {/* Full-Screen 1280px HD Cinema Lightbox (← → Esc + Live Shot-Type Tagging) */}
      {currentLbItem && lightboxIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Visualizador HD de capturas"
          className="fixed inset-0 z-[100] flex flex-col justify-between bg-[#050508]/97 p-3 backdrop-blur-xl sm:p-5"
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
            if (Math.abs(diff) > 45) stepLightbox(diff < 0 ? 1 : -1);
          }}
        >
          {/* Top Bar: Location + Live Shot-Type Selector + Close */}
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <span className="rounded bg-[#FF6F57] px-2 py-0.5 font-mono text-xs font-bold text-white">
                  {String(currentLbItem.loc.index).padStart(2, '0')}
                </span>
                <span className="truncate text-sm font-bold text-white sm:text-base">
                  {getTitle(currentLbItem.loc)}
                </span>
              </div>
              <div className="mt-1 text-xs text-zinc-400">
                #{currentLbItem.shot.id} · {currentLbItem.shot.clipName} · Toma{' '}
                {currentLbItem.idxInLoc + 1} de {currentLbItem.totalInLoc}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {SHOT_TYPES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() =>
                    void handleChangeShotType(currentLbItem.loc.id, currentLbItem.shot, st)
                  }
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    currentLbItem.shotType === st
                      ? SHOT_TYPE_STYLES[st]
                      : 'border-white/12 bg-white/[0.04] text-zinc-400 hover:border-white/30 hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                className="ml-2 inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#FF6F57] hover:bg-[#FF6F57] cursor-pointer"
              >
                <X className="h-4 w-4" />
                <span className="hidden sm:inline">Esc</span>
              </button>
            </div>
          </div>

          {/* High-Res Cinema Image Stage */}
          <div className="relative my-3 flex min-h-0 flex-1 items-center justify-center">
            <button
              type="button"
              onClick={() => stepLightbox(-1)}
              className="absolute left-1 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/75 text-white transition hover:border-[#FF6F57] hover:bg-[#FF6F57] sm:left-4 sm:h-12 sm:w-12 cursor-pointer"
              aria-label="Anterior"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={currentLbItem.shot.src}
              alt={`${getTitle(currentLbItem.loc)} — ${currentLbItem.shot.clipName}`}
              className="max-h-[76vh] max-w-[92vw] rounded-lg object-contain shadow-2xl sm:max-h-[80vh] sm:max-w-[86vw]"
            />

            <button
              type="button"
              onClick={() => stepLightbox(1)}
              className="absolute right-1 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/75 text-white transition hover:border-[#FF6F57] hover:bg-[#FF6F57] sm:right-4 sm:h-12 sm:w-12 cursor-pointer"
              aria-label="Siguiente"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>

          {/* Bottom Filmstrip */}
          <div className="mx-auto w-full max-w-5xl space-y-2">
            <div className="flex items-center justify-center gap-1.5 overflow-x-auto pb-1">
              {currentLbItem.loc.shots.map((s) => {
                const targetKey = getShotKey(currentLbItem.loc.id, s.id);
                const targetIdx = shotIndexByKey.get(targetKey);
                if (targetIdx === undefined) return null;
                const isSelected = targetIdx === lightboxIdx;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setLightboxIdx(targetIdx)}
                    className={`h-12 w-20 shrink-0 overflow-hidden rounded-md border-2 transition cursor-pointer ${
                      isSelected
                        ? 'border-[#FF6F57] opacity-100'
                        : 'border-white/10 opacity-45 hover:opacity-100'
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
            <div className="text-center text-[11px] text-zinc-500">
              {lightboxIdx + 1} / {flatShots.length} total · Usa{' '}
              <span className="font-mono text-zinc-300">←</span>{' '}
              <span className="font-mono text-zinc-300">→</span> para cambiar ·{' '}
              <span className="font-mono text-zinc-300">Esc</span> para cerrar
            </div>
          </div>
        </div>
      )}

      {/* Subtle Cinema Toast */}
      {toast && (
        <div className="fixed right-5 bottom-5 z-[110] flex items-center gap-2 rounded-full border border-white/15 bg-[#16161F] px-4 py-2.5 text-xs font-medium text-white shadow-2xl">
          {syncState === 'cloud' ? (
            <Cloud className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <CloudOff className="h-3.5 w-3.5 text-[#FFC557]" />
          )}
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
