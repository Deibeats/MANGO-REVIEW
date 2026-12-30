'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Ban,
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
  ExternalLink,
  Eye,
  EyeOff,
  Factory,
  FolderOpen,
  HardDrive,
  Info,
  Layers,
  Link2,
  List,
  Maximize2,
  Monitor,
  Pencil,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Truck,
  X,
} from 'lucide-react';
import { buildPublicShareUrl } from '@/lib/public-url';
import { triggerGlobalFullscreen } from './GlobalFullscreenControl';
import MangoSplash from './MangoSplash';
import {
  ENVIRONMENT_TYPES,
  LIGHTING_TYPES,
  SHOT_TYPES,
  shotHasPeople,
  type CatalogGroup,
  type CatalogLocation,
  type CatalogShot,
  type CatalogTier,
  type EnvironmentType,
  type LightingType,
  type OrientationType,
  type PeopleFilterType,
  type ShotMetaOverride,
  type ShotType,
} from '@/lib/catalogs/types';

export interface ClientCatalogConfig {
  slug: string;
  clientName: string;
  clientLogoSrc: string;
  clientLogoAlt: string;
  kicker: string;
  heroTitlePrefix: string;
  heroTitleAccent: string;
  heroDescription: string;
  heroBgSrc: string;
  csvFilename: string;
  tiersLabelPlural: string;
  tiers: CatalogTier[];
  groups: CatalogGroup[];
  locations: CatalogLocation[];
  productionTags: string[];
  tagsFilterLabel?: string;
  defaultSubGroupsTierId?: string;
}

interface EffectiveShot extends CatalogShot {
  shotKey: string;
  originalLocId: string;
  effectiveLocId: string;
  driveUrl?: string;
  hidden?: boolean;
  doNotUse?: boolean;
  doNotUseBy?: string;
}

interface FlatShotItem {
  loc: CatalogLocation;
  shot: EffectiveShot;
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

const TIER_TONES: Record<
  string,
  { badge: string; border: string; activeBtn: string; icon: React.ReactNode }
> = {
  coral: {
    badge: 'bg-[#FF6F57]/18 text-[#FFC557] border-[#FF6F57]/40',
    border: 'border-white/12',
    activeBtn: 'bg-[#FF6F57] text-white',
    icon: <Factory className="h-3.5 w-3.5 text-[#FF6F57]" />,
  },
  lime: {
    badge: 'bg-[#8CC63F]/18 text-[#C7F084] border-[#8CC63F]/45',
    border: 'border-[#8CC63F]/30',
    activeBtn: 'bg-[#8CC63F] text-[#0A0A0D]',
    icon: <Truck className="h-3.5 w-3.5 text-[#8CC63F]" />,
  },
  sky: {
    badge: 'bg-sky-400/18 text-sky-300 border-sky-400/45',
    border: 'border-sky-400/30',
    activeBtn: 'bg-sky-400 text-[#0A0A0D]',
    icon: <Compass className="h-3.5 w-3.5 text-sky-300" />,
  },
  amber: {
    badge: 'bg-amber-400/18 text-amber-300 border-amber-400/45',
    border: 'border-amber-400/30',
    activeBtn: 'bg-amber-400 text-[#0A0A0D]',
    icon: <Building2 className="h-3.5 w-3.5 text-amber-300" />,
  },
  rose: {
    badge: 'bg-rose-400/18 text-rose-200 border-rose-400/45',
    border: 'border-rose-400/30',
    activeBtn: 'bg-rose-400 text-[#0A0A0D]',
    icon: <Layers className="h-3.5 w-3.5 text-rose-300" />,
  },
  violet: {
    badge: 'bg-violet-400/18 text-violet-200 border-violet-400/45',
    border: 'border-violet-400/30',
    activeBtn: 'bg-violet-400 text-[#0A0A0D]',
    icon: <Camera className="h-3.5 w-3.5 text-violet-300" />,
  },
};

export default function ClientLocationCatalog({ config }: { config: ClientCatalogConfig }) {
  const localTitlesKey = `${config.slug}-catalog-overrides-v1`;
  const localTagsKey = `${config.slug}-catalog-shot-tags-v1`;
  const localMetaKey = `${config.slug}-catalog-shot-meta-v1`;

  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [shotTagOverrides, setShotTagOverrides] = useState<Record<string, ShotType>>({});
  const [shotMetaOverrides, setShotMetaOverrides] = useState<Record<string, ShotMetaOverride>>({});
  const [syncState, setSyncState] = useState<'loading' | 'cloud' | 'local'>('loading');

  // Non-invasive Organize Mode (OFF by default for clean client browsing)
  const [organizeMode, setOrganizeMode] = useState(false);
  const [showHiddenShots, setShowHiddenShots] = useState(false);
  const [showDoNotUseShots, setShowDoNotUseShots] = useState(false);

  // Combinable filters
  const [query, setQuery] = useState('');
  const [activeTier, setActiveTier] = useState<string>('all');
  const [activeGroupFilter, setActiveGroupFilter] = useState<string>('all');
  const [activeOrientation, setActiveOrientation] = useState<OrientationType | 'all'>('all');
  const [activePeopleFilter, setActivePeopleFilter] = useState<PeopleFilterType>('all');
  const [activeEnv, setActiveEnv] = useState<EnvironmentType | 'all'>('all');
  const [activeShotTypeFilter, setActiveShotTypeFilter] = useState<ShotType | 'all'>('all');
  const [activeLighting, setActiveLighting] = useState<LightingType | 'all'>('all');
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>({});
  const [openTagMenuKey, setOpenTagMenuKey] = useState<string | null>(null);

  // Section title editing
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const editInputRef = useRef<HTMLInputElement | null>(null);

  // Lightbox + Lightbox inline meta editor
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [lbEditOpen, setLbEditOpen] = useState(false);
  const [lbSubfolderDraft, setLbSubfolderDraft] = useState('');
  const [lbDriveDraft, setLbDriveDraft] = useState('');
  const touchStartX = useRef<number | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const [focusedShotIds, setFocusedShotIds] = useState<number[]>([]);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2400);
  }, []);

  // Support deep-link highlight from Storyboard: /catalogo/zinc-nacional?focus=107,111#sectionId
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const raw = sp.get('focus');
      if (!raw) return;
      const ids = raw
        .split(',')
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      if (ids.length === 0) return;
      setFocusedShotIds(ids);

      const scrollTimer = window.setTimeout(() => {
        const el = document.getElementById(`catalog-shot-${ids[0]}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 320);

      const clearTimer = window.setTimeout(() => {
        setFocusedShotIds([]);
      }, 5200);

      return () => {
        window.clearTimeout(scrollTimer);
        window.clearTimeout(clearTimer);
      };
    } catch {}
  }, []);

  useEffect(() => {
    try {
      const rawTitles = window.localStorage.getItem(localTitlesKey);
      if (rawTitles) {
        const parsed = JSON.parse(rawTitles) as Record<string, string | { title?: string }>;
        const localMap: Record<string, string> = {};
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'string' && v.trim()) localMap[k] = v.trim();
          else if (v && typeof v === 'object' && v.title?.trim()) localMap[k] = v.title.trim();
        }
        setOverrides(localMap);
      }
      const rawTags = window.localStorage.getItem(localTagsKey);
      if (rawTags) {
        setShotTagOverrides(JSON.parse(rawTags) as Record<string, ShotType>);
      }
      const rawMeta = window.localStorage.getItem(localMetaKey);
      if (rawMeta) {
        setShotMetaOverrides(JSON.parse(rawMeta) as Record<string, ShotMetaOverride>);
      }
    } catch {}

    fetch(`/api/catalogs/${encodeURIComponent(config.slug)}/overrides`, { cache: 'no-store' })
      .then((r) => r.json())
      .then(
        (data: {
          synced?: boolean;
          overrides?: Record<string, { title: string }>;
          shotTags?: Record<string, string>;
          shotMeta?: Record<string, ShotMetaOverride>;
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
                window.localStorage.setItem(localTitlesKey, JSON.stringify(cloudTitles));
              } catch {}
            }
            const cloudTags: Record<string, ShotType> = {};
            for (const [k, v] of Object.entries(data.shotTags || {})) {
              if (SHOT_TYPES.includes(v as ShotType)) cloudTags[k] = v as ShotType;
            }
            if (Object.keys(cloudTags).length > 0) {
              setShotTagOverrides(cloudTags);
              try {
                window.localStorage.setItem(localTagsKey, JSON.stringify(cloudTags));
              } catch {}
            }
            if (data.shotMeta && Object.keys(data.shotMeta).length > 0) {
              setShotMetaOverrides(data.shotMeta);
              try {
                window.localStorage.setItem(localMetaKey, JSON.stringify(data.shotMeta));
              } catch {}
            }
          } else {
            setSyncState('local');
          }
        }
      )
      .catch(() => setSyncState('local'));
  }, [config.slug, localTitlesKey, localTagsKey, localMetaKey]);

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

  const getShotType = useCallback(
    (shot: EffectiveShot): ShotType => {
      return shotTagOverrides[shot.shotKey] || shot.defaultShotType || 'General';
    },
    [shotTagOverrides]
  );

  // Persist per-shot meta override (move section, tags, env, lighting, subfolder, driveUrl, hidden)
  const updateShotMeta = useCallback(
    async (
      shotKey: string,
      patch: Partial<ShotMetaOverride>,
      feedbackMsg?: string
    ) => {
      let nextMerged: ShotMetaOverride = {};
      setShotMetaOverrides((prev) => {
        const current = prev[shotKey] || {};
        nextMerged = { ...current, ...patch };
        // Clean empty keys
        if (!nextMerged.targetSectionId) delete nextMerged.targetSectionId;
        if (!nextMerged.environment) delete nextMerged.environment;
        if (!nextMerged.lighting) delete nextMerged.lighting;
        if (!nextMerged.subfolder) delete nextMerged.subfolder;
        if (!nextMerged.driveUrl) delete nextMerged.driveUrl;
        if (!nextMerged.hidden) delete nextMerged.hidden;
        if (!nextMerged.doNotUse) {
          delete nextMerged.doNotUse;
          delete nextMerged.doNotUseBy;
        }

        const nextAll = { ...prev };
        if (Object.keys(nextMerged).length === 0) {
          delete nextAll[shotKey];
        } else {
          nextAll[shotKey] = nextMerged;
        }
        try {
          window.localStorage.setItem(localMetaKey, JSON.stringify(nextAll));
        } catch {}
        return nextAll;
      });

      try {
        const res = await fetch(`/api/catalogs/${encodeURIComponent(config.slug)}/overrides`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            shotKey,
            shotMeta: Object.keys(nextMerged).length === 0 ? null : nextMerged,
          }),
        });
        const data = (await res.json()) as { synced?: boolean };
        setSyncState(data.synced ? 'cloud' : 'local');
        if (feedbackMsg) showToast(feedbackMsg);
      } catch {
        setSyncState('local');
        if (feedbackMsg) showToast(feedbackMsg);
      }
    },
    [config.slug, localMetaKey, showToast]
  );

  // Build effective locations after applying moved shots, edited tags/paths/driveUrl, and hidden/vetoed flags
  const { effectiveLocations, hiddenCount, doNotUseCount } = useMemo(() => {
    const validLocIds = new Set(config.locations.map((l) => l.id));
    const bucket = new Map<string, EffectiveShot[]>();
    config.locations.forEach((l) => bucket.set(l.id, []));
    let hidden = 0;
    let doNotUse = 0;

    for (const loc of config.locations) {
      for (const shot of loc.shots) {
        const shotKey = `${loc.id}:${shot.id}`;
        const meta = shotMetaOverrides[shotKey];
        const targetId =
          meta?.targetSectionId && validLocIds.has(meta.targetSectionId)
            ? meta.targetSectionId
            : loc.id;
        const isHidden = Boolean(meta?.hidden);
        const isDoNotUse = Boolean(meta?.doNotUse);
        if (isHidden) hidden++;
        if (isDoNotUse) doNotUse++;

        const effShot: EffectiveShot = {
          ...shot,
          shotKey,
          originalLocId: loc.id,
          effectiveLocId: targetId,
          environment: (meta?.environment as EnvironmentType) || shot.environment,
          lighting: (meta?.lighting as LightingType) || shot.lighting,
          tags: meta?.tags !== undefined ? meta.tags : shot.tags,
          subfolder: meta?.subfolder !== undefined ? meta.subfolder : shot.subfolder,
          driveUrl: meta?.driveUrl || undefined,
          hidden: isHidden,
          doNotUse: isDoNotUse,
          doNotUseBy: meta?.doNotUseBy || undefined,
        };
        bucket.get(targetId)?.push(effShot);
      }
    }

    return {
      effectiveLocations: config.locations.map((loc) => ({
        loc,
        shots: bucket.get(loc.id) || [],
      })),
      hiddenCount: hidden,
      doNotUseCount: doNotUse,
    };
  }, [config.locations, shotMetaOverrides]);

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
    for (const { shots } of effectiveLocations) {
      for (const s of shots) {
        if (s.hidden && !(organizeMode && showHiddenShots)) continue;
        if (s.doNotUse && !(organizeMode && showDoNotUseShots)) continue;
        if (s.orientation === 'vertical') v++;
        else h++;
      }
    }
    return { h, v };
  }, [effectiveLocations, organizeMode, showHiddenShots, showDoNotUseShots]);

  const editedCount = Object.keys(overrides).length;
  const totalShotsVisible = orientationCounts.h + orientationCounts.v;

  const visibleGroupsForTier = useMemo(() => {
    if (activeTier === 'all') {
      if (config.defaultSubGroupsTierId) {
        return config.groups.filter((g) => g.tierId === config.defaultSubGroupsTierId);
      }
      return [];
    }
    const tierGroups = config.groups.filter((g) => g.tierId === activeTier);
    return tierGroups.length > 1 ? tierGroups : [];
  }, [activeTier, config.groups, config.defaultSubGroupsTierId]);

  const filteredLocations = useMemo(() => {
    const q = query.trim().toLowerCase();
    return effectiveLocations
      .map(({ loc, shots }) => {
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

        const matchingShots = shots.filter((shot) => {
          if (shot.hidden && !(organizeMode && showHiddenShots)) return false;
          if (shot.doNotUse && !(organizeMode && showDoNotUseShots)) return false;
          const sType = getShotType(shot);
          if (activeOrientation !== 'all' && shot.orientation !== activeOrientation) return false;
          if (activePeopleFilter !== 'all') {
            const hasPeople = shotHasPeople(shot, shot.tags);
            if (activePeopleFilter === 'with_people' && !hasPeople) return false;
            if (activePeopleFilter === 'without_people' && hasPeople) return false;
          }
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
            shot.subfolder || '',
            shot.subArea || '',
            ...shot.tags,
          ]
            .join(' ')
            .toLowerCase()
            .includes(q);
        });

        if (matchingShots.length === 0) return null;
        return { loc, shots: matchingShots };
      })
      .filter((x): x is { loc: CatalogLocation; shots: EffectiveShot[] } => x !== null);
  }, [
    effectiveLocations,
    query,
    activeTier,
    activeGroupFilter,
    activeOrientation,
    activePeopleFilter,
    activeEnv,
    activeShotTypeFilter,
    activeLighting,
    activeTags,
    organizeMode,
    showHiddenShots,
    showDoNotUseShots,
    getTitle,
    getShotType,
  ]);

  const flatShots = useMemo<FlatShotItem[]>(() => {
    const list: FlatShotItem[] = [];
    let counter = 0;
    for (const entry of filteredLocations) {
      entry.shots.forEach((shot, idxInLoc) => {
        list.push({
          loc: entry.loc,
          shot,
          shotKey: shot.shotKey,
          shotType: getShotType(shot),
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

  const currentLbItem = lightboxIdx !== null ? flatShots[lightboxIdx] ?? null : null;

  // Lock background page scroll whenever the Lightbox or Index Drawer is open
  useEffect(() => {
    if (lightboxIdx === null && !drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [lightboxIdx, drawerOpen]);

  // Keep Lightbox editable path/drive drafts in sync with currently viewed photo
  useEffect(() => {
    if (currentLbItem) {
      setLbSubfolderDraft(currentLbItem.shot.subfolder || '');
      setLbDriveDraft(currentLbItem.shot.driveUrl || '');
    }
  }, [currentLbItem?.shotKey, currentLbItem?.shot.subfolder, currentLbItem?.shot.driveUrl]);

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
      window.localStorage.setItem(localTitlesKey, JSON.stringify(next));
    } catch {}

    try {
      const res = await fetch(`/api/catalogs/${encodeURIComponent(config.slug)}/overrides`, {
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

  const handleChangeShotType = async (shot: EffectiveShot, newType: ShotType) => {
    const key = shot.shotKey;
    const next = { ...shotTagOverrides, [key]: newType };
    setShotTagOverrides(next);
    setOpenTagMenuKey(null);
    try {
      window.localStorage.setItem(localTagsKey, JSON.stringify(next));
    } catch {}

    try {
      const res = await fetch(`/api/catalogs/${encodeURIComponent(config.slug)}/overrides`, {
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

  const handleMoveShot = async (shot: EffectiveShot, targetSectionId: string) => {
    const targetLoc = config.locations.find((l) => l.id === targetSectionId);
    const isOriginal = targetSectionId === shot.originalLocId;
    await updateShotMeta(
      shot.shotKey,
      { targetSectionId: isOriginal ? undefined : targetSectionId },
      targetLoc ? `Movida a ${String(targetLoc.index).padStart(2, '0')}. ${getTitle(targetLoc)}` : 'Ubicación actualizada'
    );
  };

  const handleToggleShotTag = async (shot: EffectiveShot, tag: string) => {
    const exists = shot.tags.includes(tag);
    const nextTags = exists ? shot.tags.filter((t) => t !== tag) : [...shot.tags, tag];
    await updateShotMeta(
      shot.shotKey,
      { tags: nextTags },
      exists ? `Etiqueta quitada: ${tag}` : `Etiqueta añadida: ${tag}`
    );
  };

  const handleSaveLbPaths = async (shot: EffectiveShot) => {
    const cleanSub = lbSubfolderDraft.trim();
    const cleanDrive = lbDriveDraft.trim();
    await updateShotMeta(
      shot.shotKey,
      {
        subfolder: cleanSub || undefined,
        driveUrl: cleanDrive || undefined,
      },
      'Ubicación y enlace guardados'
    );
  };

  const handleResetAll = async () => {
    if (editedCount === 0) return;
    if (!window.confirm('¿Restablecer todos los nombres de secciones a sus valores originales?')) {
      return;
    }
    setOverrides({});
    try {
      window.localStorage.removeItem(localTitlesKey);
    } catch {}
    try {
      await fetch(`/api/catalogs/${encodeURIComponent(config.slug)}/overrides`, {
        method: 'DELETE',
      });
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
        'Unidad_Nivel',
        'Seccion',
        'Archivo',
        'Plano',
        'Ambiente',
        'Iluminacion',
        'Etiquetas',
        'Ubicacion_PC',
        'Enlace_Drive',
      ],
    ];
    const tierNameById = Object.fromEntries(config.tiers.map((t) => [t.id, t.label]));
    effectiveLocations.forEach(({ loc, shots }) => {
      shots
        .filter((s) => !s.hidden)
        .forEach((s) => {
          rows.push([
            `#${s.id}`,
            tierNameById[loc.tierId] || '',
            `${String(loc.index).padStart(2, '0')} · ${getTitle(loc)}`,
            s.clipName,
            getShotType(s),
            s.environment,
            s.lighting,
            s.tags.join(', '),
            s.subfolder || '',
            s.driveUrl || '',
          ]);
        });
    });
    const csv =
      '\uFEFF' +
      rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = config.csvFilename;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV exportado con rutas, etiquetas y Drive');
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
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        if (e.key === 'Escape') {
          target.blur();
        }
        return;
      }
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

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#0A0A0D] text-[#F5F5F7] font-sans selection:bg-[#FF6F57] selection:text-white">
      <MangoSplash
        clientName={config.clientName}
        clientLogoSrc={config.clientLogoSrc}
        subtitle={`${config.kicker || 'Catálogo de Locaciones'}`}
      />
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
                {config.locations.length}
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
                src={config.clientLogoSrc}
                alt={config.clientLogoAlt}
                className="h-3.5 w-auto shrink-0 sm:h-5"
              />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <span
              className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-zinc-400 lg:inline-flex"
              title={
                syncState === 'cloud'
                  ? 'Cambios sincronizados en la nube'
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

            {/* Single clean Organize toggle — keeps client view uncluttered by default */}
            <button
              type="button"
              onClick={() => {
                setOrganizeMode((v) => !v);
                if (!organizeMode) {
                  setLbEditOpen(true);
                }
              }}
              className={`inline-flex h-8 sm:h-9 items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition cursor-pointer ${
                organizeMode
                  ? 'border-[#FFC557] bg-[#FFC557] text-[#0A0A0D] shadow-lg'
                  : 'border-white/12 bg-white/[0.05] text-zinc-200 hover:border-[#FFC557]/60 hover:text-white'
              }`}
              title="Activar modo organizar: mover tomas, editar etiquetas, rutas y enlaces de Drive"
            >
              {organizeMode ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Listo</span>
                </>
              ) : (
                <>
                  <ArrowRightLeft className="h-3.5 w-3.5 text-[#FFC557]" />
                  <span className="hidden sm:inline">Organizar</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-white/12 bg-white/[0.05] text-zinc-300 transition hover:border-white/30 hover:text-[#FFC557] cursor-pointer shrink-0"
              title="Copiar enlace público del catálogo"
              aria-label="Copiar enlace público del catálogo"
            >
              <Link2 className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={triggerGlobalFullscreen}
              className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-white/12 bg-white/[0.05] text-zinc-300 transition hover:border-[#FFC557]/60 hover:text-[#FFC557] cursor-pointer shrink-0"
              title="Ver en pantalla completa"
              aria-label="Ver en pantalla completa"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-8 w-8 sm:h-9 sm:w-auto items-center justify-center gap-1.5 rounded-full bg-[#FF6F57] sm:px-3.5 text-xs font-semibold text-white transition hover:bg-[#ff826d] cursor-pointer"
              title="Exportar CSV con rutas y Drive"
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

      {/* Slide-out Quick Index Drawer */}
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
                  Índice rápido
                </div>
                <div className="mt-0.5 text-sm font-bold text-white">
                  {config.locations.length} Secciones · {totalShotsVisible} Stills y fotos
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
              {config.tiers.map((tier) => {
                const tStyle = TIER_TONES[tier.tone || 'coral'] || TIER_TONES.coral;
                const tierLocs = effectiveLocations.filter((e) => e.loc.tierId === tier.id);
                if (tierLocs.length === 0) return null;
                return (
                  <div key={tier.id} className="space-y-2">
                    <div className="flex items-center gap-2 border-b border-white/10 pb-2">
                      {tStyle.icon}
                      <span className="text-xs font-bold uppercase tracking-wider text-white">
                        {tier.label}
                      </span>
                    </div>
                    <div className="space-y-0.5 pl-1">
                      {tierLocs.map(({ loc, shots }) => {
                        const visibleCnt = shots.filter((s) => !s.hidden).length;
                        return (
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
                            <span className="shrink-0 text-[10px] text-zinc-500">{visibleCnt}</span>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Full-Bleed Cinematic Photo Hero */}
      <section className="relative overflow-hidden border-b border-white/[0.08]">
        {config.heroBgSrc && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={config.heroBgSrc}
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
                <span>{config.kicker}</span>
              </div>
              <h1 className="text-3xl font-bold tracking-[-0.03em] text-white sm:text-5xl lg:text-[52px] lg:leading-[1.04]">
                {config.heroTitlePrefix}
                <span className="mt-1 block text-[#FF6F57]">{config.heroTitleAccent}</span>
              </h1>
              <p className="mt-4 max-w-xl text-xs leading-relaxed text-zinc-300 sm:text-sm">
                {config.heroDescription}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6 border-t border-white/15 pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
              <div>
                <div className="text-3xl font-bold tracking-tight text-white">
                  {filteredLocations.length}
                </div>
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">Secciones</div>
              </div>
              <div>
                <div className="text-3xl font-bold tracking-tight text-[#FFC557]">
                  {flatShots.length}
                </div>
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                  Stills y fotografías
                </div>
              </div>
              <div>
                <div className="text-3xl font-bold tracking-tight text-[#FF6F57]">
                  {config.tiers.length}
                </div>
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                  {config.tiersLabelPlural}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sticky Multi-Filter Deck */}
      <div className="sticky top-15 z-30 border-b border-white/[0.08] bg-[#0F0F14]/94 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1680px] flex-col gap-2.5 px-4 py-3 sm:px-6 lg:px-8">
          {/* Row 1: Business Unit / Tier Pills + Search */}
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
                Todo ({config.locations.length})
              </button>
              {config.tiers.map((tier) => {
                const count = config.locations.filter((l) => l.tierId === tier.id).length;
                const isSelected = activeTier === tier.id;
                const tStyle = TIER_TONES[tier.tone || 'coral'] || TIER_TONES.coral;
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
                        ? tStyle.activeBtn
                        : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12] hover:text-white'
                    }`}
                  >
                    <span>{tier.shortLabel || tier.label}</span>
                    <span className="opacity-75">({count})</span>
                  </button>
                );
              })}

              {visibleGroupsForTier.length > 0 && (
                <>
                  <span className="mx-1 h-4 w-px shrink-0 bg-white/15" />
                  {visibleGroupsForTier.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        if (activeTier === 'all' && config.defaultSubGroupsTierId) {
                          setActiveTier(config.defaultSubGroupsTierId);
                        }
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
                placeholder="Buscar sección, archivo, carpeta..."
                className="w-full rounded-full border border-white/12 bg-black/50 py-1.5 pr-4 pl-9 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF6F57] focus:outline-none"
              />
            </div>
          </div>

          {/* Row 2: 16:9 / 9:16 + INT/EXT + Shot-Type + Action/Storyboard Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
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
                >
                  <Monitor className="h-3 w-3" />
                  <span>16:9 ({orientationCounts.h})</span>
                </button>
                {orientationCounts.v > 0 && (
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
                  >
                    <Smartphone className="h-3 w-3" />
                    <span>9:16 ({orientationCounts.v})</span>
                  </button>
                )}
              </div>

              <span className="h-4 w-px shrink-0 bg-white/12" />

              {/* People switch: Con personas (incl. manos/trabajo) vs Sin personas (B-roll/producto/dron) */}
              <div className="inline-flex shrink-0 items-center rounded-full border border-white/12 bg-black/40 p-0.5">
                <button
                  type="button"
                  onClick={() =>
                    setActivePeopleFilter(
                      activePeopleFilter === 'with_people' ? 'all' : 'with_people'
                    )
                  }
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                    activePeopleFilter === 'with_people'
                      ? 'bg-[#FFC557] text-[#111428]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                  title="Tomas con personas, rostros, manos o colaboradores trabajando"
                >
                  Con personas
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActivePeopleFilter(
                      activePeopleFilter === 'without_people' ? 'all' : 'without_people'
                    )
                  }
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                    activePeopleFilter === 'without_people'
                      ? 'bg-sky-400 text-[#0A0A0D]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                  title="Solo B-rolls, producto, instalaciones, maquinaria y tomas de dron sin personas"
                >
                  Sin personas
                </button>
              </div>

              <span className="h-4 w-px shrink-0 bg-white/12" />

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
                <span>{config.tagsFilterLabel || 'Filtros de escaleta'}</span>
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

          {/* Slim Organize Mode Hint Bar (only shown when user clicks "Organizar") */}
          {organizeMode && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FFC557]/35 bg-[#FFC557]/10 px-3.5 py-2 text-xs text-[#FFE5A3]">
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="h-3.5 w-3.5 shrink-0 text-[#FFC557]" />
                <span>
                  <strong>Modo Organizar:</strong> usa <strong>Mover a</strong> en cada foto para cambiarla de sección, o ábrela en grande para editar etiquetas, ruta de PC y link de Drive.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {doNotUseCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowDoNotUseShots((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      showDoNotUseShots
                        ? 'border-rose-400 bg-rose-500 text-white'
                        : 'border-rose-400/45 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                    }`}
                  >
                    <Ban className="h-3 w-3" />
                    <span>
                      {showDoNotUseShots ? 'Mostrando quitadas' : 'Ver quitadas del catálogo'} ({doNotUseCount})
                    </span>
                  </button>
                )}
                {hiddenCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowHiddenShots((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      showHiddenShots
                        ? 'border-[#FFC557] bg-[#FFC557] text-[#0A0A0D]'
                        : 'border-[#FFC557]/40 bg-black/30 text-[#FFC557] hover:bg-black/50'
                    }`}
                  >
                    {showHiddenShots ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                    <span>
                      {showHiddenShots ? 'Mostrando ocultas' : 'Ver ocultas'} ({hiddenCount})
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Row 3 (Expandable): Action / Storyboard Tags + Lighting */}
          {showAdvancedFilters && (
            <div className="space-y-2.5 border-t border-white/[0.08] pt-2.5 pb-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="pr-2 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Etiquetas (combinables):
                </span>
                {config.productionTags.map((tag) => {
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
            </div>
          )}
        </div>
      </div>

      {/* Main Cinema Gallery */}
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
            {config.tiers.map((tier) => {
              const tierEntries = filteredLocations.filter((e) => e.loc.tierId === tier.id);
              if (tierEntries.length === 0) return null;
              const tierShotsCount = tierEntries.reduce((acc, e) => acc + e.shots.length, 0);
              const tStyle = TIER_TONES[tier.tone || 'coral'] || TIER_TONES.coral;

              return (
                <div key={tier.id} className="space-y-12">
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
                      {tierEntries.length === 1 ? 'sección' : 'secciones'} · {tierShotsCount}{' '}
                      {tierShotsCount === 1 ? 'still/foto' : 'stills y fotos'}
                    </div>
                  </div>

                  {tierEntries.map(({ loc, shots }) => {
                    const title = getTitle(loc);
                    const isEditing = editingId === loc.id;
                    const isEdited = Boolean(overrides[loc.id]);
                    const showNotes = Boolean(openNotes[loc.id]);
                    const groupLabel =
                      config.groups.find((g) => g.id === loc.groupId)?.label || tier.label;

                    return (
                      <section
                        key={loc.id}
                        id={loc.id}
                        data-loc-section={loc.id}
                        className="scroll-mt-44"
                      >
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
                                    title="Haz clic para renombrar esta sección"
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
                              {shots.length} {shots.length === 1 ? 'archivo' : 'archivos'}
                            </span>
                          </div>
                        </div>

                        {loc.contextNote && (
                          <div className="mb-4 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-4 py-2.5 text-xs text-amber-200/90">
                            {loc.contextNote}
                          </div>
                        )}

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
                                Luz / Equipo / Referencia
                              </span>
                              <p className="mt-1">{loc.lightEpp}</p>
                            </div>
                          </div>
                        )}

                        <div
                          className={
                            activeOrientation === 'vertical'
                              ? 'grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5'
                              : 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'
                          }
                        >
                          {shots.map((shot) => {
                            const shotKey = shot.shotKey;
                            const gIdx = shotIndexByKey.get(shotKey) ?? 0;
                            const currentType = getShotType(shot);
                            const menuOpen = openTagMenuKey === shotKey;
                            const isVertical = shot.orientation === 'vertical';
                            const isFocusedFromStoryboard = focusedShotIds.includes(shot.id);

                            return (
                              <div
                                key={shotKey}
                                id={`catalog-shot-${shot.id}`}
                                className={`group relative rounded-xl border bg-[#121218] transition duration-300 ${
                                  isFocusedFromStoryboard
                                    ? 'animate-catalog-focus border-[#FFC557] ring-2 ring-[#FFC557] z-20'
                                    : shot.hidden
                                      ? 'border-rose-500/40 opacity-55'
                                      : 'border-white/[0.08] hover:border-[#FF6F57]/65'
                                } ${menuOpen ? 'z-30' : ''}`}
                              >
                                {isFocusedFromStoryboard && (
                                  <span className="pointer-events-none absolute -top-2.5 left-1/2 z-30 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#FF6F57] to-[#FFC557] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#111428] shadow-lg">
                                    Seleccionada en Storyboard
                                  </span>
                                )}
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
                                    } ${shot.doNotUse ? 'grayscale opacity-35' : ''}`}
                                  />
                                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/35 opacity-70 transition group-hover:opacity-90" />

                                  {shot.doNotUse && (
                                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/40">
                                      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/50 bg-black/85 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-rose-200 backdrop-blur-md shadow-lg">
                                        <Ban className="h-3.5 w-3.5 text-rose-400" />
                                        <span>Quitada del catálogo</span>
                                      </span>
                                      {shot.doNotUseBy && (
                                        <span className="rounded bg-black/75 px-2 py-0.5 text-[10px] text-zinc-300">
                                          Marcada por {shot.doNotUseBy}
                                        </span>
                                      )}
                                    </div>
                                  )}

                                  <span className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
                                    <Expand className="h-3 w-3 text-[#FF6F57]" />
                                    HD
                                  </span>
                                </button>

                                {/* Top-Right Discrete "Quitar del catálogo" Button (synced with Storyboard + Studio!) */}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const nextVal = !shot.doNotUse;
                                    void updateShotMeta(
                                      shot.shotKey,
                                      { doNotUse: nextVal },
                                      nextVal
                                        ? `#${shot.id} quitada del catálogo (reversible desde Organizar / Studio)`
                                        : `#${shot.id} restaurada al catálogo`
                                    );
                                  }}
                                  title={
                                    shot.doNotUse
                                      ? 'Restaurar esta imagen al catálogo visible'
                                      : 'Quitar esta imagen del catálogo (se oculta aquí y se marca en el Storyboard; siempre recuperable)'
                                  }
                                  className={`absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold backdrop-blur-md transition cursor-pointer ${
                                    shot.doNotUse
                                      ? 'border-emerald-400/60 bg-emerald-600/90 text-white hover:bg-emerald-500'
                                      : 'border-white/15 bg-black/65 text-zinc-200 opacity-0 group-hover:opacity-100 hover:border-rose-400/60 hover:bg-rose-500/85 hover:text-white'
                                  }`}
                                >
                                  <Ban className="h-3 w-3" />
                                  <span>{shot.doNotUse ? 'Restaurar' : 'Quitar del catálogo'}</span>
                                </button>

                                {/* Bottom-Left Clickable Filename -> 1-Click Copy for Editors */}
                                <div className="pointer-events-none absolute right-14 bottom-2.5 left-3 z-10 flex flex-col items-start gap-1">
                                  {shot.subArea && (
                                    <span className="inline-block rounded bg-emerald-500/25 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-200 backdrop-blur-sm">
                                      {shot.subArea}
                                    </span>
                                  )}
                                  <div className="flex max-w-full items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        void handleCopyText(shot.clipName, 'Nombre copiado');
                                      }}
                                      title="Clic para copiar el nombre del archivo"
                                      className="pointer-events-auto inline-flex max-w-full items-center gap-1.5 rounded-md bg-black/50 px-1.5 py-0.5 text-[11px] font-medium text-white/95 backdrop-blur-sm transition hover:bg-[#FF6F57] hover:text-white cursor-pointer"
                                    >
                                      <span className="shrink-0 font-mono text-[#FFC557]">
                                        #{shot.id}
                                      </span>
                                      <span className="truncate">· {shot.clipName}</span>
                                      <Copy className="h-2.5 w-2.5 shrink-0 opacity-65" />
                                    </button>
                                    {shot.driveUrl && (
                                      <a
                                        href={shot.driveUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        title="Abrir original en Google Drive"
                                        className="pointer-events-auto inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-emerald-500/80 text-white hover:bg-emerald-400"
                                      >
                                        <ExternalLink className="h-2.5 w-2.5" />
                                      </a>
                                    )}
                                  </div>
                                </div>

                                {/* Top-Left Compact Badges: Clickable Shot Type + INT/EXT + 9:16 */}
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
                                            onClick={() => void handleChangeShotType(shot, st)}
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

                                {/* Organize Mode Controls (ONLY shown when user toggles "Organizar") */}
                                {organizeMode && (
                                  <div
                                    className="flex items-center justify-between gap-1.5 border-t border-white/10 bg-[#171722] px-2.5 py-2 rounded-b-xl"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                                      <ArrowRightLeft className="h-3 w-3 shrink-0 text-[#FFC557]" />
                                      <select
                                        aria-label="Mover a otra sección"
                                        value={shot.effectiveLocId}
                                        onChange={(e) => void handleMoveShot(shot, e.target.value)}
                                        className="min-w-0 flex-1 truncate rounded-lg border border-white/15 bg-[#0E0E14] px-2 py-1 text-[11px] text-zinc-100 focus:border-[#FFC557] focus:outline-none cursor-pointer"
                                      >
                                        {config.locations.map((optLoc) => (
                                          <option key={optLoc.id} value={optLoc.id}>
                                            {String(optLoc.index).padStart(2, '0')} · {getTitle(optLoc)}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void updateShotMeta(
                                          shot.shotKey,
                                          { hidden: !shot.hidden },
                                          shot.hidden ? 'Toma restaurada' : 'Toma ocultada (reversible)'
                                        )
                                      }
                                      title={shot.hidden ? 'Restaurar toma' : 'Ocultar toma'}
                                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-semibold transition cursor-pointer ${
                                        shot.hidden
                                          ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                                          : 'border-white/12 bg-white/[0.05] text-zinc-300 hover:border-rose-400/50 hover:text-rose-200'
                                      }`}
                                    >
                                      {shot.hidden ? (
                                        <>
                                          <Eye className="h-3 w-3" />
                                          <span>Restaurar</span>
                                        </>
                                      ) : (
                                        <EyeOff className="h-3 w-3" />
                                      )}
                                    </button>
                                  </div>
                                )}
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
              src={config.clientLogoSrc}
              alt={config.clientLogoAlt}
              className="h-4.5 w-auto opacity-80"
            />
          </div>
          <div className="text-center sm:text-right leading-relaxed text-zinc-400">
            © {new Date().getFullYear()} Derechos reservados. Todo el material aquí expuesto es
            propiedad de MANGOAMARGO y {config.clientName}.
          </div>
        </footer>
      </main>

      {/* HD Cinema Lightbox — Translucent Dark Glass + Click Anywhere Outside Photo to Close (like Esc) */}
      {currentLbItem && lightboxIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Visualizador HD de capturas"
          className="fixed inset-0 z-[100] flex flex-col justify-between bg-[#05050A]/78 p-3 backdrop-blur-md sm:p-5"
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
          {/* Top Controls Bar */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0D0D14]/88 px-3.5 py-2.5 backdrop-blur-xl"
          >
            <div className="min-w-0 flex-1">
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
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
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
                    className="inline-flex max-w-[320px] items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10.5px] text-zinc-300 transition hover:border-[#FFC557]/60 hover:text-white cursor-pointer"
                  >
                    <FolderOpen className="h-3 w-3 shrink-0 text-[#FFC557]" />
                    <span className="truncate">{currentLbItem.shot.subfolder}</span>
                  </button>
                )}
                {currentLbItem.shot.driveUrl && (
                  <a
                    href={currentLbItem.shot.driveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/20 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-200 transition hover:bg-emerald-500/35"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span>Abrir en Drive</span>
                  </a>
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
                  onClick={() => void handleChangeShotType(currentLbItem.shot, st)}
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
                onClick={() => {
                  const target = currentLbItem.shot;
                  const nextVal = !target.doNotUse;
                  void updateShotMeta(
                    target.shotKey,
                    { doNotUse: nextVal },
                    nextVal
                      ? `#${target.id} quitada del catálogo (reversible desde Organizar / Studio)`
                      : `#${target.id} restaurada al catálogo`
                  );
                  if (nextVal && !(organizeMode && showDoNotUseShots)) {
                    setLightboxIdx(null);
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  currentLbItem.shot.doNotUse
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/35'
                    : 'border-rose-400/35 bg-rose-500/12 text-rose-200 hover:border-rose-400 hover:bg-rose-500/30'
                }`}
                title="Quitar esta foto del catálogo visible (siempre recuperable)"
              >
                <Ban className="h-3.5 w-3.5" />
                <span>{currentLbItem.shot.doNotUse ? 'Restaurar' : 'Quitar del catálogo'}</span>
              </button>

              <button
                type="button"
                onClick={() => setLbEditOpen((v) => !v)}
                className={`ml-1 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  lbEditOpen
                    ? 'border-[#FFC557] bg-[#FFC557] text-[#0A0A0D]'
                    : 'border-white/15 bg-white/[0.06] text-zinc-200 hover:border-[#FFC557]/60 hover:text-white'
                }`}
                title="Editar etiquetas, mover de sección, ruta en disco o enlace de Drive"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Editar</span>
              </button>

              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#FF6F57] hover:bg-[#FF6F57] cursor-pointer"
              >
                <X className="h-4 w-4" />
                <span className="hidden sm:inline">Esc</span>
              </button>
            </div>
          </div>

          {/* Center Photo Stage — Clicking the translucent empty margins closes Lightbox! */}
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setLightboxIdx(null);
            }}
            className="relative my-3 flex min-h-0 flex-1 items-center justify-center gap-4"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                stepLightbox(-1);
              }}
              className="absolute left-1 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white transition hover:border-[#FF6F57] hover:bg-[#FF6F57] sm:left-4 sm:h-12 sm:w-12 cursor-pointer"
              aria-label="Anterior"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={currentLbItem.shot.src}
              alt={`${getTitle(currentLbItem.loc)} — ${currentLbItem.shot.clipName}`}
              onClick={(e) => e.stopPropagation()}
              className={`rounded-lg object-contain shadow-2xl ${
                lbEditOpen
                  ? 'max-h-[58vh] max-w-[86vw] sm:max-h-[62vh] sm:max-w-[78vw]'
                  : 'max-h-[72vh] max-w-[92vw] sm:max-h-[76vh] sm:max-w-[86vw]'
              }`}
            />

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                stepLightbox(1);
              }}
              className="absolute right-1 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white transition hover:border-[#FF6F57] hover:bg-[#FF6F57] sm:right-4 sm:h-12 sm:w-12 cursor-pointer"
              aria-label="Siguiente"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>

          {/* Collapsible Clean Metadata & Move Editor inside Lightbox */}
          {lbEditOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="mx-auto mb-2.5 w-full max-w-[1200px] rounded-2xl border border-white/15 bg-[#12121B]/95 p-3.5 text-xs shadow-2xl backdrop-blur-xl"
            >
              <div className="grid gap-3 md:grid-cols-3">
                {/* 1. Move Section + Environment + Lighting */}
                <div className="space-y-2">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Sección / Locación
                  </label>
                  <select
                    value={currentLbItem.shot.effectiveLocId}
                    onChange={(e) => void handleMoveShot(currentLbItem.shot, e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-xs text-white focus:border-[#FFC557] focus:outline-none cursor-pointer"
                  >
                    {config.locations.map((optLoc) => (
                      <option key={optLoc.id} value={optLoc.id}>
                        {String(optLoc.index).padStart(2, '0')} · {getTitle(optLoc)}
                      </option>
                    ))}
                  </select>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {ENVIRONMENT_TYPES.map((env) => (
                      <button
                        key={env}
                        type="button"
                        onClick={() =>
                          void updateShotMeta(
                            currentLbItem.shot.shotKey,
                            { environment: env },
                            `Ambiente: ${env}`
                          )
                        }
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                          currentLbItem.shot.environment === env
                            ? 'border-sky-400 bg-sky-400 text-[#0A0A0D]'
                            : 'border-white/12 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {env}
                      </button>
                    ))}
                    <span className="mx-0.5 h-3.5 w-px bg-white/15" />
                    {LIGHTING_TYPES.map((lt) => (
                      <button
                        key={lt}
                        type="button"
                        onClick={() =>
                          void updateShotMeta(
                            currentLbItem.shot.shotKey,
                            { lighting: lt },
                            `Iluminación: ${lt}`
                          )
                        }
                        className={`rounded-full border px-2 py-0.5 text-[10.5px] transition cursor-pointer ${
                          currentLbItem.shot.lighting === lt
                            ? 'border-[#FFC557] bg-[#FFC557]/20 text-[#FFC557] font-semibold'
                            : 'border-white/10 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {lt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Editable Tags */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Etiquetas (clic para activar/quitar)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {config.productionTags.map((tag) => {
                      const on = currentLbItem.shot.tags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => void handleToggleShotTag(currentLbItem.shot, tag)}
                          className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium transition cursor-pointer ${
                            on
                              ? 'border-[#FF6F57] bg-[#FF6F57] text-white'
                              : 'border-white/12 bg-white/[0.04] text-zinc-400 hover:border-white/30 hover:text-white'
                          }`}
                        >
                          {on ? '✓ ' : '+ '}
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Editable PC Path + Optional Google Drive URL */}
                <div className="space-y-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                      Ubicación en PC / Disco
                    </label>
                    <input
                      type="text"
                      value={lbSubfolderDraft}
                      onChange={(e) => setLbSubfolderDraft(e.target.value)}
                      placeholder="Ej. 2026\Proyectos\Sesión de Stock\..."
                      className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-[11px] text-white placeholder:text-zinc-500 focus:border-[#FFC557] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end gap-1.5">
                    <div className="flex-1 min-w-0">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                        Enlace de Google Drive (opcional)
                      </label>
                      <input
                        type="url"
                        value={lbDriveDraft}
                        onChange={(e) => setLbDriveDraft(e.target.value)}
                        placeholder="https://drive.google.com/file/d/..."
                        className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-[11px] text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleSaveLbPaths(currentLbItem.shot)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#FF6F57] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#ff826d] cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Guardar
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Bottom Strip */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="mx-auto w-full max-w-5xl space-y-1.5"
          >
            <div className="flex items-center justify-center gap-1.5 overflow-x-auto pb-1">
              {filteredLocations
                .find((fl) => fl.loc.id === currentLbItem.loc.id)
                ?.shots.map((s) => {
                  const targetIdx = shotIndexByKey.get(s.shotKey);
                  if (targetIdx === undefined) return null;
                  const isSelected = targetIdx === lightboxIdx;
                  return (
                    <button
                      key={s.shotKey}
                      type="button"
                      onClick={() => setLightboxIdx(targetIdx)}
                      className={`h-11 w-18 shrink-0 overflow-hidden rounded-md border-2 transition cursor-pointer ${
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
            <div className="text-center text-[11px] text-zinc-400">
              {lightboxIdx + 1} / {flatShots.length} total · Clic fuera de la foto o{' '}
              <span className="font-mono text-zinc-200">Esc</span> para cerrar ·{' '}
              <span className="font-mono text-zinc-200">← →</span> para cambiar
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
