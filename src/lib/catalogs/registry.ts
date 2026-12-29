import { ZINC_CATALOG_LOCATIONS, ZINC_CATALOG_TIERS } from './zinc-nacional-data';
import { RED_CATALOG_LOCATIONS, RED_CATALOG_TIERS } from './red-ambiental-data';
import { CALIDRA_CATALOG_LOCATIONS, CALIDRA_CATALOG_TIERS } from './calidra-data';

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

const calidraHeroShot =
  CALIDRA_CATALOG_LOCATIONS.find((l) => l.id === '02_MiNorte_Tomas_Aereas_Drone')?.shots[0]?.src ||
  CALIDRA_CATALOG_LOCATIONS[0]?.shots[0]?.src ||
  '';

const calidraShotCount = CALIDRA_CATALOG_LOCATIONS.reduce((acc, l) => acc + l.shots.length, 0);

export const CLIENT_CATALOGS: ClientCatalogSummary[] = [
  {
    slug: 'zinc-nacional',
    clientName: 'Zinc Nacional',
    title: 'Catálogo de Locaciones — Zinc Nacional',
    subtitle:
      'Planta Zinc Nacional (incl. Vivero y Campos), Cartoncillo (+ Clarificador) y Locaciones Externas.',
    path: '/catalogo/zinc-nacional',
    accentColor: '#3B82F6',
    coverImage: zincHeroShot,
    locationCount: ZINC_CATALOG_LOCATIONS.length,
    shotCount: zincShotCount,
    tiersLabel: `${ZINC_CATALOG_TIERS.length} categorías`,
    updatedLabel: 'HD 1280px · Alister S-Log3',
  },
  {
    slug: 'red-ambiental',
    clientName: 'Red Ambiental',
    title: 'Catálogo Visual — Red Ambiental',
    subtitle:
      'Entregables 2025–2026 por unidad de negocio: Domiciliaria, I&C (Frontal y Lateral), CIPRES, RP/RPBI y Cultura/ESR.',
    path: '/catalogo/red-ambiental',
    accentColor: '#8CC63F',
    coverImage: redHeroShot,
    locationCount: RED_CATALOG_LOCATIONS.length,
    shotCount: redShotCount,
    tiersLabel: `${RED_CATALOG_TIERS.length} unidades de negocio`,
    updatedLabel: 'HD 1280px · Fotos + video stills',
  },
  {
    slug: 'calidra',
    clientName: 'Calidra',
    title: 'Catálogo de Locaciones — Calidra',
    subtitle:
      'Planta Mi Norte (incl. drones, lab y taller), Planta Acajete Puebla, Torre Malva, Escuela de Gerentes y Estudio.',
    path: '/catalogo/calidra',
    accentColor: '#E30613',
    coverImage: calidraHeroShot,
    locationCount: CALIDRA_CATALOG_LOCATIONS.length,
    shotCount: calidraShotCount,
    tiersLabel: `${CALIDRA_CATALOG_TIERS.length} categorías`,
    updatedLabel: 'HD 1280px · 16:9 + 9:16',
  },
];
