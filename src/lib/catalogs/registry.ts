import { ZINC_CATALOG_LOCATIONS, ZINC_CATALOG_TIERS } from './zinc-nacional-data';

export interface ClientCatalogSummary {
  slug: string;
  clientName: string;
  title: string;
  subtitle: string;
  path: string;
  accentColor: string;
  coverImage: string;
  locationCount: number;
  shotCount: number;
  tiersLabel: string;
  updatedLabel: string;
}

const zincHeroShot =
  ZINC_CATALOG_LOCATIONS.find((l) => l.id === '16_Tomas_Aereas_Planta_Drone')?.shots.find((s) =>
    s.clipName.includes('164743')
  )?.src || ZINC_CATALOG_LOCATIONS[0]?.shots[0]?.src || '';

const zincShotCount = ZINC_CATALOG_LOCATIONS.reduce((acc, l) => acc + l.shots.length, 0);

export const CLIENT_CATALOGS: ClientCatalogSummary[] = [
  {
    slug: 'zinc-nacional',
    clientName: 'Zinc Nacional',
    title: 'Catálogo de Locaciones — Zinc Nacional',
    subtitle:
      'Planta propia (incl. Vivero y Campos), Empresa Hermana (Cartoncillo + Clarificador) y Locaciones Externas.',
    path: '/catalogo/zinc-nacional',
    accentColor: '#3B82F6',
    coverImage: zincHeroShot,
    locationCount: ZINC_CATALOG_LOCATIONS.length,
    shotCount: zincShotCount,
    tiersLabel: `${ZINC_CATALOG_TIERS.length} niveles jerárquicos`,
    updatedLabel: 'HD 1280px · Etiquetas de escaleta',
  },
];
