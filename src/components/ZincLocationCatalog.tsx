'use client';

import React, { useMemo } from 'react';
import ClientLocationCatalog, { type ClientCatalogConfig } from './ClientLocationCatalog';
import {
  PRODUCTION_TAGS,
  ZINC_CATALOG_GROUPS,
  ZINC_CATALOG_LOCATIONS,
  ZINC_CATALOG_TIERS,
} from '@/lib/catalogs/zinc-nacional-data';

const ZINC_TIER_META: Record<string, { shortLabel: string; tone: 'coral' | 'amber' | 'sky' }> = {
  planta_zn: { shortLabel: 'Planta Zinc Nacional', tone: 'coral' },
  empresa_hermana: { shortLabel: 'Hermana: Cartoncillo', tone: 'amber' },
  externas: { shortLabel: 'Externas: Comunidad', tone: 'sky' },
};

export default function ZincLocationCatalog() {
  const config = useMemo<ClientCatalogConfig>(() => {
    const droneLoc = ZINC_CATALOG_LOCATIONS.find((l) => l.id === '16_Tomas_Aereas_Planta_Drone');
    const preferred =
      droneLoc?.shots.find((s) => s.clipName.includes('164743')) || droneLoc?.shots[0];
    const heroBgSrc = preferred?.src || ZINC_CATALOG_LOCATIONS[0]?.shots[0]?.src || '';

    return {
      slug: 'zinc-nacional',
      clientName: 'Zinc Nacional',
      clientLogoSrc: '/catalogo/zinc-nacional/brand/zinc-nacional-white.png',
      clientLogoAlt: 'Zinc Nacional',
      kicker: 'Scouting Visual · Storyboard & Escaleta',
      heroTitlePrefix: 'Catálogo de Locaciones',
      heroTitleAccent: 'Zinc Nacional',
      heroDescription:
        'Separado por nivel jerárquico: Planta Zinc Nacional (incluyendo Vivero y Campos), Empresa Hermana (Cartoncillo + Clarificador) y Locaciones Externas. Combina filtros de 16:9 / 9:16, Interior/Exterior, plano, luz y elementos para armar tu escaleta.',
      heroBgSrc,
      csvFilename: 'CATALOGO_LOCACIONES_ZINC_NACIONAL.csv',
      tiersLabelPlural: 'Niveles',
      tiers: ZINC_CATALOG_TIERS.map((t) => ({
        ...t,
        shortLabel: ZINC_TIER_META[t.id]?.shortLabel || t.label,
        tone: ZINC_TIER_META[t.id]?.tone || 'coral',
      })),
      groups: ZINC_CATALOG_GROUPS,
      locations: ZINC_CATALOG_LOCATIONS,
      productionTags: PRODUCTION_TAGS,
      tagsFilterLabel: 'Filtros de escaleta',
      defaultSubGroupsTierId: 'planta_zn',
    };
  }, []);

  return <ClientLocationCatalog config={config} />;
}
