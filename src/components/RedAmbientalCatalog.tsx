'use client';

import React, { useMemo } from 'react';
import ClientLocationCatalog, { type ClientCatalogConfig } from './ClientLocationCatalog';
import {
  RED_CATALOG_GROUPS,
  RED_CATALOG_LOCATIONS,
  RED_CATALOG_TIERS,
  RED_PRODUCTION_TAGS,
} from '@/lib/catalogs/red-ambiental-data';

export default function RedAmbientalCatalog() {
  const config = useMemo<ClientCatalogConfig>(() => {
    const icFrontal = RED_CATALOG_LOCATIONS.find((l) => l.id === '02_IC_Carga_Frontal_Pesada');
    const heroBgSrc =
      icFrontal?.shots[0]?.src || RED_CATALOG_LOCATIONS[0]?.shots[0]?.src || '';

    return {
      slug: 'red-ambiental',
      clientName: 'Red Ambiental',
      clientLogoSrc: '/brand/red-ambiental-white.png',
      clientLogoAlt: 'Red Ambiental',
      kicker: 'Catálogo de Unidades y Acción · 2025–2026',
      heroTitlePrefix: 'Catálogo Visual',
      heroTitleAccent: 'Red Ambiental',
      heroDescription:
        'Selección curada de entregables 2025–2026 organizada por Unidad de Negocio (Domiciliaria, I&C Carga Frontal y Lateral, CIPRES, RP/RPBI y Cultura/ESR). Filtra por unidad, formato 16:9 / 9:16 y acciones clave como recolección de bolsa o carga de contenedores.',
      heroBgSrc,
      csvFilename: 'CATALOGO_UNIDADES_RED_AMBIENTAL.csv',
      tiersLabelPlural: 'Unidades',
      tiers: RED_CATALOG_TIERS,
      groups: RED_CATALOG_GROUPS,
      locations: RED_CATALOG_LOCATIONS,
      productionTags: RED_PRODUCTION_TAGS,
      tagsFilterLabel: 'Filtros de acción',
    };
  }, []);

  return <ClientLocationCatalog config={config} />;
}
