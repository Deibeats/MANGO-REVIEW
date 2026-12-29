'use client';

import React, { useMemo } from 'react';
import ClientLocationCatalog, { type ClientCatalogConfig } from './ClientLocationCatalog';
import {
  CALIDRA_CATALOG_GROUPS,
  CALIDRA_CATALOG_LOCATIONS,
  CALIDRA_CATALOG_TIERS,
  CALIDRA_PRODUCTION_TAGS,
} from '@/lib/catalogs/calidra-data';

export default function CalidraCatalog() {
  const config = useMemo<ClientCatalogConfig>(() => {
    const droneLoc = CALIDRA_CATALOG_LOCATIONS.find(
      (l) => l.id === '02_MiNorte_Tomas_Aereas_Drone'
    );
    const heroBgSrc =
      droneLoc?.shots[0]?.src || CALIDRA_CATALOG_LOCATIONS[0]?.shots[0]?.src || '';

    return {
      slug: 'calidra',
      clientName: 'Calidra',
      clientLogoSrc: '/brand/calidra-white.png',
      clientLogoAlt: 'Calidra — Siempre Ahí',
      kicker: 'Scouting Digital',
      heroTitlePrefix: 'Catálogo de Locaciones',
      heroTitleAccent: 'Calidra',
      heroDescription:
        'Catálogo de referencia para la selección de locaciones y tomas en proyectos audiovisuales. Esta muestra no representa la totalidad del archivo fotográfico y de video disponible.',
      heroBgSrc,
      csvFilename: 'CATALOGO_LOCACIONES_CALIDRA.csv',
      tiersLabelPlural: 'Categorías',
      tiers: CALIDRA_CATALOG_TIERS,
      groups: CALIDRA_CATALOG_GROUPS,
      locations: CALIDRA_CATALOG_LOCATIONS,
      productionTags: CALIDRA_PRODUCTION_TAGS,
      tagsFilterLabel: 'Filtros de escaleta',
    };
  }, []);

  return <ClientLocationCatalog config={config} />;
}
