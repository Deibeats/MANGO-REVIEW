import { ZINC_CATALOG_LOCATIONS, ZINC_CATALOG_TIERS } from './zinc-nacional-data';
import { RED_CATALOG_LOCATIONS, RED_CATALOG_TIERS } from './red-ambiental-data';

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

const redHeroShot =
  RED_CATALOG_LOCATIONS.find((l) => l.id === '02_IC_Carga_Frontal_Pesada')?.shots[0]?.src ||
  RED_CATALOG_LOCATIONS[0]?.shots[0]?.src ||
  '';

const redShotCount = RED_CATALOG_LOCATIONS.reduce((acc, l) => acc + l.shots.length, 0);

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
    updatedLabel: 'HD 1280px · 16:9 + 9:16',
  },
  {
    slug: 'red-ambiental',
    clientName: 'Red Ambiental',
    title: 'Catálogo de Unidades y Acción — Red Ambiental',
    subtitle:
      'Entregables 2025–2026 por unidad de negocio: Domiciliaria, I&C (Frontal y Lateral), CIPRES, RP/RPBI y Cultura/ESR.',
    path: '/catalogo/red-ambiental',
    accentColor: '#8CC63F',
    coverImage: redHeroShot,
    locationCount: RED_CATALOG_LOCATIONS.length,
    shotCount: redShotCount,
    tiersLabel: `${RED_CATALOG_TIERS.length} unidades de negocio`,
    updatedLabel: 'HD 1280px · Filtros de acción',
  },
];
