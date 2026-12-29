'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Compass,
  Copy,
  Download,
  Expand,
  Factory,
  FolderOpen,
  HardDrive,
  Info,
  Link2,
  List,
  Monitor,
  Pencil,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import { buildPublicShareUrl } from '@/lib/public-url';
import {
  ENVIRONMENT_TYPES,
  LIGHTING_TYPES,
  PRODUCTION_TAGS,
  SHOT_TYPES,
  ZINC_CATALOG_GROUPS,
  ZINC_CATALOG_LOCATIONS,
  ZINC_CATALOG_TIERS,
  type CatalogLocation,
  type CatalogShot,
  type EnvironmentType,
  type LightingType,
  type OrientationType,
  type ShotType,
  type TierId,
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
  General: 'bg-white/15 text-white border-white/25',
  Ubicación: 'bg-[#FFC557]/20 text-[#FFC557] border-[#FFC557]/45',
  'Close-up': 'bg-sky-500/20 text-sky-200 border-sky-400/35',
  OTS: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35',
  Aérea: 'bg-[#2A2F56] text-[#FFC557] border-[#FFC557]/45',
};

const TIER_STYLES: Record<TierId, { badge: string; border: string; icon: React.ReactNode }> = {
  planta_zn: {
    badge: 'bg-[#FF6F57]/18 text-[#FFC557] border-[#FF6F57]/40',
    border: 'border-white/12',
    icon: <Factory className="h-3.5 w-3.5 text-[#FF6F57]" />,
  },
  empresa_hermana: {
    badge: 'bg-amber-400/18 text-amber-300 border-amber-400/45',
    border: 'border-amber-400/30',
    icon: <Building2 className="h-3.5 w-3.5 text-amber-300" />,
  },
  externas: {
    badge: 'bg-sky-400/18 text-sky-300 border-sky-400/45',
    border: 'border-sky-400/30',
    icon: <Compass className="h-3.5 w-3.5 text-sky-300" />,
  },
};

export default function ZincLocationCatalog() {
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [shotTagOverrides, setShotTagOverrides] = useState<Record<string, ShotType>>({});
  const [syncState, setSyncState] = useState<'loading' | 'cloud' | 'local'>('loading');

  // Combinable multi-level filters
  const [query, setQuery] = useState('');
  const [activeTier, setActiveTier] = useState<TierId | 'all'>('all');
  const [activeGroupFilter, setActiveGroupFilter] = useState<string>('all');
  const [activeOrientation, setActiveOrientation] = useState<OrientationType | 'all'>('all');
  const [activeEnv, setActiveEnv] = useState<EnvironmentType | 'all'>('all');
  const [activeShotTypeFilter, setActiveShotTypeFilter] = useState<ShotType | 'all'>('all');
  const [activeLighting, setActiveLighting] = useState<LightingType | 'all'>('all');
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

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
    const droneLoc = ZINC_CATALOG_LOCATIONS.find((l) => l.id === '16_Tomas_Aereas_Planta_Drone');
    const preferred =
      droneLoc?.shots.find((s) => s.clipName.includes('164743')) || droneLoc?.shots[0];
    return preferred?.src || ZINC_CATALOG_LOCATIONS[0]?.shots[0]?.src || '';
  }, []);

  // Load saved names + shot types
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
    } catch {}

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

  const toggleProdTag = (tag: string) => {
    setActiveTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const activeAdvancedCount = (activeLighting !== 'all' ? 1 : 0) + activeTags.length;
  const hasAnyFilter =
    activeTier !== 'all' ||
    activeGroupFilter !== 'all' ||
    activeOrientation !== 'all' ||
    activeEnv !== 'all' ||
    activeShotTypeFilter !== 'all' ||
    activeLighting !== 'all' ||
    activeTags.length > 0 ||
    query.trim().length > 0;

  const clearAllFilters = () => {
    setQuery('');
    setActiveTier('all');
    setActiveGroupFilter('all');
    setActiveOrientation('all');
    setActiveEnv('all');
    setActiveShotTypeFilter('all');
    setActiveLighting('all');
    setActiveTags([]);
  };

  const orientationCounts = useMemo(() => {
    let h = 0;
    let v = 0;
    for (const loc of ZINC_CATALOG_LOCATIONS) {
      for (const s of loc.shots) {
        if (s.orientation === 'vertical') v++;
        else h++;
      }
    }
    return { h, v };
  }, []);

  const editedCount = Object.keys(overrides).length;
  const totalShotsAll = useMemo(
    () => ZINC_CATALOG_LOCATIONS.reduce((acc, l) => acc + l.shots.length, 0),
    []
  );

  const visibleGroupsForTier = useMemo(() => {
    if (activeTier === 'all') return ZINC_CATALOG_GROUPS.filter((g) => g.tierId === 'planta_zn');
    return ZINC_CATALOG_GROUPS.filter((g) => g.tierId === activeTier);
  }, [activeTier]);

  // Combinable filtering across tier, zone, INT/EXT, shot type, lighting, production tags, and search
  const filteredLocations = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ZINC_CATALOG_LOCATIONS.map((loc) => {
      if (activeTier !== 'all' && loc.tierId !== activeTier) return null;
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
          loc.contextNote || '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);

      const matchingShots = loc.shots.filter((shot) => {
        const sType = getShotType(loc.id, shot);
        if (activeOrientation !== 'all' && shot.orientation !== activeOrientation) return false;
        if (activeEnv !== 'all' && shot.environment !== activeEnv) return false;
        if (activeShotTypeFilter !== 'all' && sType !== activeShotTypeFilter) return false;
        if (activeLighting !== 'all' && shot.lighting !== activeLighting) return false;
        if (activeTags.length > 0 && !activeTags.every((t) => shot.tags.includes(t))) {
          return false;
        }
        if (locMatchesText) return true;
        return [
          shot.clipName,
          `#${shot.id}`,
          sType,
          shot.environment,
          shot.lighting,
          shot.subArea || '',
          ...shot.tags,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });

      if (matchingShots.length === 0) return null;
      return { loc, shots: matchingShots };
    }).filter((x): x is { loc: CatalogLocation; shots: CatalogShot[] } => x !== null);
  }, [
    query,
    activeTier,
    activeGroupFilter,
    activeOrientation,
    activeEnv,
    activeShotTypeFilter,
    activeLighting,
    activeTags,
    getTitle,
    getShotType,
  ]);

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
      await navigator.clipboard.writeText(buildPublicShareUrl(window.location.pathname));
      showToast('Enlace público copiado');
    } catch {
      showToast('Copia la URL desde tu navegador');
    }
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label}: ${text}`);
    } catch {
      showToast(text);
    }
  };

  const handleExportCsv = () => {
    const rows: (string | number)[][] = [
      [
        '#',
        'Nivel_Jerarquico',
        'Locacion',
        'Ambiente',
        'Tomas_HD',
        'Tipos_de_Plano',
        'Etiquetas_Escaleta',
        'Planos_Sugeridos',
        'Luz_Equipo_EPP',
      ],
    ];
    const tierNameById = Object.fromEntries(ZINC_CATALOG_TIERS.map((t) => [t.id, t.label]));
    ZINC_CATALOG_LOCATIONS.forEach((loc) => {
      const envs = Array.from(new Set(loc.shots.map((s) => s.environment))).join(' / ');
      const types = Array.from(new Set(loc.shots.map((s) => getShotType(loc.id, s)))).join(' / ');
      const tags = Array.from(new Set(loc.shots.flatMap((s) => s.tags))).join(', ');
      rows.push([
        String(loc.index).padStart(2, '0'),
        tierNameById[loc.tierId] || '',
        getTitle(loc),
        envs,
        loc.shots.length,
        types,
        tags,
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
    showToast('CSV exportado con jerarquía y etiquetas');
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
                  ? 'Nombres y planos sincronizados en la nube'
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
                className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-amber-400/30 bg-amber-400/10 text-[#FFC557] transition hover:bg-amber-400/20 cursor-pointer"
                title={`Restablecer ${editedCount} nombres editados`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Slide-out Quick Index Drawer — Organized by the 3 Hierarchical Tiers */}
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
                  Índice por nivel jerárquico
                </div>
                <div className="mt-0.5 text-sm font-bold text-white">
                  {ZINC_CATALOG_LOCATIONS.length} Locaciones · {totalShotsAll} Tomas HD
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

            <nav className="space-y-7 pb-8">
              {ZINC_CATALOG_TIERS.map((tier) => {
                const tierGroups = ZINC_CATALOG_GROUPS.filter((g) => g.tierId === tier.id);
                return (
                  <div key={tier.id} className="space-y-3">
                    <div className="flex items-center gap-2 border-b border-white/10 pb-2">
                      {TIER_STYLES[tier.id].icon}
                      <span className="text-xs font-bold uppercase tracking-wider text-white">
                        {tier.label}
                      </span>
                    </div>

                    {tierGroups.map((group) => {
                      const locs = ZINC_CATALOG_LOCATIONS.filter((l) => l.groupId === group.id);
                      return (
                        <div key={group.id} className="pl-1">
                          {tierGroups.length > 1 && (
                            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#FFC557]">
                              {group.label}
                            </div>
                          )}
                          <div className="space-y-0.5">
                            {locs.map((loc) => (
                              <a
                                key={loc.id}
                                href={`#${loc.id}`}
                                onClick={() => {
                                  clearAllFilters();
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
                  </div>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Full-Bleed Cinematic Photo Hero */}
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

        <div className="relative z-10 mx-auto max-w-[1680px] px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#FF6F57]/40 bg-[#FF6F57]/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FFC557]">
                <Camera className="h-3.5 w-3.5 text-[#FF6F57]" />
                <span>Scouting Visual · Storyboard &amp; Escaleta</span>
              </div>
              <h1 className="text-3xl font-bold tracking-[-0.03em] text-white sm:text-5xl lg:text-[52px] lg:leading-[1.04]">
                Catálogo de Locaciones
                <span className="mt-1 block text-[#FF6F57]">Zinc Nacional</span>
              </h1>
              <p className="mt-4 max-w-xl text-xs leading-relaxed text-zinc-300 sm:text-sm">
                Separado por nivel jerárquico: <strong>Planta Zinc Nacional</strong> (incluyendo
                Vivero y Campos), <strong>Empresa Hermana (Cartoncillo + Clarificador)</strong> y{' '}
                <strong>Locaciones Externas</strong>. Combina filtros de Interior/Exterior, plano,
                luz y elementos para armar tu escaleta.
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
                <div className="text-3xl font-bold tracking-tight text-[#FF6F57]">3</div>
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">Niveles</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sticky 3-Tier & Storyboard Multi-Filter Deck */}
      <div className="sticky top-15 z-30 border-b border-white/[0.08] bg-[#0F0F14]/94 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1680px] flex-col gap-2.5 px-4 py-3 sm:px-6 lg:px-8">
          {/* Row 1: Top-Level Hierarchical Tiers + Search */}
          <div className="flex flex-col justify-between gap-2.5 lg:flex-row lg:items-center">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => {
                  setActiveTier('all');
                  setActiveGroupFilter('all');
                }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  activeTier === 'all'
                    ? 'bg-white text-[#0A0A0D]'
                    : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12] hover:text-white'
                }`}
              >
                Todo ({ZINC_CATALOG_LOCATIONS.length})
              </button>
              {ZINC_CATALOG_TIERS.map((tier) => {
                const count = ZINC_CATALOG_LOCATIONS.filter((l) => l.tierId === tier.id).length;
                const isSelected = activeTier === tier.id;
                const activeCls =
                  tier.id === 'empresa_hermana'
                    ? 'bg-amber-400 text-[#0A0A0D]'
                    : tier.id === 'externas'
                      ? 'bg-sky-400 text-[#0A0A0D]'
                      : 'bg-[#FF6F57] text-white';
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      setActiveTier(tier.id);
                      setActiveGroupFilter('all');
                    }}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      isSelected
                        ? activeCls
                        : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12] hover:text-white'
                    }`}
                  >
                    <span>
                      {tier.id === 'planta_zn'
                        ? 'Planta Zinc Nacional'
                        : tier.id === 'empresa_hermana'
                          ? 'Hermana: Cartoncillo'
                          : 'Externas: Comunidad'}
                    </span>
                    <span className="opacity-75">({count})</span>
                  </button>
                );
              })}

              {/* Sub-zone pills when browsing Planta ZN or Todo */}
              {(activeTier === 'all' || activeTier === 'planta_zn') && (
                <>
                  <span className="mx-1 h-4 w-px shrink-0 bg-white/15" />
                  {visibleGroupsForTier.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        setActiveTier('planta_zn');
                        setActiveGroupFilter(activeGroupFilter === g.id ? 'all' : g.id);
                      }}
                      className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                        activeGroupFilter === g.id
                          ? 'border-[#FF6F57] bg-[#FF6F57]/20 text-white'
                          : 'border-white/10 text-zinc-400 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      {g.label.split(/[\s,]+/)[0]}
                    </button>
                  ))}
                </>
              )}
            </div>

            <div className="relative w-full lg:w-72 shrink-0">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar locación, fondo, clip..."
                className="w-full rounded-full border border-white/12 bg-black/50 py-1.5 pr-4 pl-9 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF6F57] focus:outline-none"
              />
            </div>
          </div>

          {/* Row 2: INT / EXT + Shot-Type Pills + Advanced Storyboard Filters Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {/* Orientation Switch: All / Horizontal 16:9 / Vertical 9:16 */}
              <div className="inline-flex shrink-0 items-center rounded-full border border-white/12 bg-black/40 p-0.5">
                <button
                  type="button"
                  onClick={() => setActiveOrientation('all')}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                    activeOrientation === 'all'
                      ? 'bg-white/15 text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Todas
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveOrientation(activeOrientation === 'horizontal' ? 'all' : 'horizontal')
                  }
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                    activeOrientation === 'horizontal'
                      ? 'bg-[#FF6F57] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                  title="Solo tomas horizontales (16:9)"
                >
                  <Monitor className="h-3 w-3" />
                  <span>16:9 ({orientationCounts.h})</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveOrientation(activeOrientation === 'vertical' ? 'all' : 'vertical')
                  }
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                    activeOrientation === 'vertical'
                      ? 'bg-fuchsia-500 text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                  title="Solo tomas verticales (9:16 / Reels)"
                >
                  <Smartphone className="h-3 w-3" />
                  <span>9:16 ({orientationCounts.v})</span>
                </button>
              </div>

              <span className="h-4 w-px shrink-0 bg-white/12" />

              {/* INT / EXT Segmented Filter */}
              <div className="inline-flex shrink-0 items-center rounded-full border border-white/12 bg-black/40 p-0.5">
                <button
                  type="button"
                  onClick={() => setActiveEnv('all')}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                    activeEnv === 'all' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Int/Ext
                </button>
                {ENVIRONMENT_TYPES.map((env) => (
                  <button
                    key={env}
                    type="button"
                    onClick={() => setActiveEnv(activeEnv === env ? 'all' : env)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                      activeEnv === env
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

              <span className="h-4 w-px shrink-0 bg-white/12" />

              {/* Shot-Type Filter */}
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

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAdvancedFilters((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  showAdvancedFilters || activeAdvancedCount > 0
                    ? 'border-[#FFC557]/60 bg-[#FFC557]/15 text-[#FFC557]'
                    : 'border-white/12 bg-white/[0.04] text-zinc-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>Filtros de escaleta</span>
                {activeAdvancedCount > 0 && (
                  <span className="rounded-full bg-[#FFC557] px-1.5 text-[10px] font-bold text-[#0A0A0D]">
                    {activeAdvancedCount}
                  </span>
                )}
                <ChevronDown
                  className={`h-3 w-3 transition-transform ${showAdvancedFilters ? 'rotate-180' : ''}`}
                />
              </button>

              {hasAnyFilter && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-[11px] font-medium text-[#FF6F57] hover:underline cursor-pointer"
                >
                  Limpiar
                </button>
              )}
            </div>
          </div>

          {/* Row 3 (Expandable): Lighting + Storyboard Subject/Background Tags */}
          {showAdvancedFilters && (
            <div className="space-y-2.5 border-t border-white/[0.08] pt-2.5 pb-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 pr-2 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  <Sun className="h-3 w-3 text-[#FFC557]" />
                  Iluminación:
                </span>
                {LIGHTING_TYPES.map((lt) => (
                  <button
                    key={lt}
                    type="button"
                    onClick={() => setActiveLighting(activeLighting === lt ? 'all' : lt)}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                      activeLighting === lt
                        ? 'border-[#FFC557] bg-[#FFC557]/20 text-[#FFC557]'
                        : 'border-white/10 text-zinc-400 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {lt}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="pr-2 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Elementos / Fondo (combinables):
                </span>
                {PRODUCTION_TAGS.map((tag) => {
                  const on = activeTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleProdTag(tag)}
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                        on
                          ? 'border-[#FF6F57] bg-[#FF6F57] text-white'
                          : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      {on ? '✓ ' : '+ '}
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Full-Width Cinema Gallery — Grouped Clearly by the 3 Hierarchical Tiers */}
      <main className="mx-auto max-w-[1680px] px-4 py-10 sm:px-6 lg:px-8">
        {filteredLocations.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#121218] p-14 text-center">
            <p className="text-sm text-zinc-300">
              No hay tomas que coincidan con esa combinación de filtros.
            </p>
            <button
              type="button"
              onClick={clearAllFilters}
              className="mt-4 rounded-full bg-[#FF6F57] px-5 py-2 text-xs font-semibold text-white hover:bg-[#ff826d] cursor-pointer"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="space-y-16">
            {ZINC_CATALOG_TIERS.map((tier) => {
              const tierEntries = filteredLocations.filter((e) => e.loc.tierId === tier.id);
              if (tierEntries.length === 0) return null;
              const tierShotsCount = tierEntries.reduce((acc, e) => acc + e.shots.length, 0);
              const tStyle = TIER_STYLES[tier.id];

              return (
                <div key={tier.id} className="space-y-12">
                  {/* Distinct Top-Level Hierarchical Tier Banner */}
                  <div
                    className={`flex flex-col justify-between gap-3 rounded-2xl border ${tStyle.border} bg-[#121218] px-5 py-4 sm:flex-row sm:items-center`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] ${tStyle.badge}`}
                        >
                          {tStyle.icon}
                          {tier.badge}
                        </span>
                        <h2 className="text-base font-bold tracking-tight text-white sm:text-lg">
                          {tier.label}
                        </h2>
                      </div>
                      <p className="mt-1 text-xs text-zinc-400">{tier.subtitle}</p>
                    </div>
                    <div className="shrink-0 font-mono text-xs text-zinc-400">
                      {tierEntries.length}{' '}
                      {tierEntries.length === 1 ? 'locación' : 'locaciones'} · {tierShotsCount}{' '}
                      tomas
                    </div>
                  </div>

                  {/* Locations inside this Tier */}
                  {tierEntries.map(({ loc, shots }) => {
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
                        className="scroll-mt-40"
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
                                  <h3
                                    onClick={() => startEditing(loc)}
                                    className="cursor-pointer text-xl font-bold tracking-[-0.02em] text-white transition hover:text-[#FFC557] sm:text-2xl"
                                    title="Haz clic para renombrar esta locación"
                                  >
                                    {title}
                                  </h3>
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

                        {/* Context note for Sister Company / External Sites */}
                        {loc.contextNote && (
                          <div className="mb-4 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-4 py-2.5 text-xs text-amber-200/90">
                            {loc.contextNote}
                          </div>
                        )}

                        {/* Collapsible Production Notes */}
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

                        {/* Large Cinema Frame Grid (automatically flips to sleek 9:16 Reels grid when Vertical filter is active!) */}
                        <div
                          className={
                            activeOrientation === 'vertical'
                              ? 'grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5'
                              : 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'
                          }
                        >
                          {shots.map((shot) => {
                            const shotKey = getShotKey(loc.id, shot.id);
                            const gIdx = shotIndexByKey.get(shotKey) ?? 0;
                            const currentType = getShotType(loc.id, shot);
                            const menuOpen = openTagMenuKey === shotKey;
                            const isVertical = shot.orientation === 'vertical';

                            return (
                              <div
                                key={shotKey}
                                className={`group relative rounded-xl border border-white/[0.08] bg-[#121218] transition duration-200 hover:border-[#FF6F57]/65 ${
                                  menuOpen ? 'z-30' : ''
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => setLightboxIdx(gIdx)}
                                  className={`relative block w-full overflow-hidden rounded-xl bg-black text-left cursor-pointer focus:outline-none ${
                                    activeOrientation === 'vertical'
                                      ? 'aspect-[9/16]'
                                      : 'aspect-video'
                                  }`}
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={shot.src}
                                    alt={`${title} — ${shot.clipName}`}
                                    loading="lazy"
                                    className={`h-full w-full transition duration-500 group-hover:scale-[1.04] ${
                                      isVertical && activeOrientation !== 'vertical'
                                        ? 'object-contain bg-[#09090D]'
                                        : 'object-cover object-[50%_20%]'
                                    }`}
                                  />
                                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/35 opacity-70 transition group-hover:opacity-90" />

                                  <span className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
                                    <Expand className="h-3 w-3 text-[#FF6F57]" />
                                    HD
                                  </span>
                                </button>

                                {/* Bottom-Left Clickable Filename -> 1-Click Copy for Editors */}
                                <div className="absolute right-14 bottom-2.5 left-3 z-10 flex flex-col items-start gap-1 pointer-events-none">
                                  {shot.subArea && (
                                    <span className="inline-block rounded bg-emerald-500/25 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-200 backdrop-blur-sm">
                                      {shot.subArea}
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      void handleCopyText(shot.clipName, 'Nombre copiado');
                                    }}
                                    title="Clic para copiar el nombre del archivo"
                                    className="pointer-events-auto inline-flex max-w-full items-center gap-1.5 rounded-md bg-black/45 px-1.5 py-0.5 text-[11px] font-medium text-white/95 backdrop-blur-sm transition hover:bg-[#FF6F57] hover:text-white cursor-pointer"
                                  >
                                    <span className="shrink-0 font-mono text-[#FFC557]">#{shot.id}</span>
                                    <span className="truncate">· {shot.clipName}</span>
                                    <Copy className="h-2.5 w-2.5 shrink-0 opacity-65" />
                                  </button>
                                </div>

                                {/* Top-Left Compact Badges: Clickable Shot Type + INT/EXT */}
                                <div
                                  className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <div className="relative">
                                    <button
                                      type="button"
                                      onClick={() => setOpenTagMenuKey(menuOpen ? null : shotKey)}
                                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition cursor-pointer ${SHOT_TYPE_STYLES[currentType]}`}
                                      title="Cambiar tipo de plano"
                                    >
                                      {currentType}
                                    </button>

                                    {menuOpen && (
                                      <div className="absolute left-0 z-40 mt-1.5 w-36 overflow-hidden rounded-xl border border-white/15 bg-[#16161F]/98 p-1 shadow-2xl backdrop-blur-xl">
                                        <div className="px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-zinc-500">
                                          Tipo de plano
                                        </div>
                                        {SHOT_TYPES.map((st) => (
                                          <button
                                            key={st}
                                            type="button"
                                            onClick={() =>
                                              void handleChangeShotType(loc.id, shot, st)
                                            }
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

                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider backdrop-blur-md ${
                                      shot.environment === 'Exterior'
                                        ? 'border-sky-400/40 bg-sky-950/75 text-sky-200'
                                        : 'border-white/20 bg-black/65 text-zinc-200'
                                    }`}
                                  >
                                    {shot.environment === 'Exterior' ? 'EXT' : 'INT'}
                                  </span>

                                  {isVertical && (
                                    <span className="rounded-full border border-fuchsia-400/45 bg-fuchsia-950/80 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-fuchsia-200 backdrop-blur-md">
                                      9:16
                                    </span>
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
              );
            })}
          </div>
        )}

        {/* Minimal Cinema Footer */}
        <footer className="mt-20 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-zinc-500 sm:flex-row">
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/wordmark-2.svg"
              alt="MANGOAMARGO"
              className="h-3.5 w-auto opacity-75"
            />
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

      {/* Full-Screen 1280px HD Cinema Lightbox with Full Storyboard Tags + Live Shot-Type Selector */}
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
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-[#FF6F57] px-2 py-0.5 font-mono text-xs font-bold text-white">
                  {String(currentLbItem.loc.index).padStart(2, '0')}
                </span>
                <span className="truncate text-sm font-bold text-white sm:text-base">
                  {getTitle(currentLbItem.loc)}
                </span>
                {currentLbItem.shot.subArea && (
                  <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                    {currentLbItem.shot.subArea}
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
                <button
                  type="button"
                  onClick={() => void handleCopyText(currentLbItem.shot.clipName, 'Nombre copiado')}
                  title="Copiar nombre del archivo"
                  className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-white/[0.06] px-2 py-0.5 font-medium text-white transition hover:border-[#FF6F57] hover:bg-[#FF6F57] cursor-pointer"
                >
                  <span className="font-mono text-[#FFC557]">#{currentLbItem.shot.id}</span>
                  <span>· {currentLbItem.shot.clipName}</span>
                  <Copy className="h-3 w-3 opacity-80" />
                </button>
                {currentLbItem.shot.subfolder && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText(
                        `${currentLbItem.shot.subfolder}\\${currentLbItem.shot.clipName}`,
                        'Ubicación copiada'
                      )
                    }
                    title={`Ubicación en disco: ${currentLbItem.shot.subfolder} (clic para copiar)`}
                    className="inline-flex max-w-[340px] items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10.5px] text-zinc-300 transition hover:border-[#FFC557]/60 hover:text-white cursor-pointer"
                  >
                    <FolderOpen className="h-3 w-3 shrink-0 text-[#FFC557]" />
                    <span className="truncate">{currentLbItem.shot.subfolder}</span>
                  </button>
                )}
                <span>·</span>
                <span className="font-semibold text-sky-300">
                  {currentLbItem.shot.environment}
                </span>
                <span>·</span>
                <span className="text-[#FFC557]">{currentLbItem.shot.lighting}</span>
                {currentLbItem.shot.tags.map((tg) => (
                  <span
                    key={tg}
                    className="rounded-full border border-white/12 bg-white/[0.05] px-2 py-0.2 text-[10px] text-zinc-300"
                  >
                    {tg}
                  </span>
                ))}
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
              className="max-h-[74vh] max-w-[92vw] rounded-lg object-contain shadow-2xl sm:max-h-[78vh] sm:max-w-[86vw]"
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
