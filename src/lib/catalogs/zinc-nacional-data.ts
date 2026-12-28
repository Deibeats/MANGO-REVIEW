// Auto-generated from Zinc Nacional visual scouting catalog (v5 — Sister Company hierarchy + Storyboard Tags)
export type ShotType = 'Hero' | 'General' | 'Ubicación' | 'Close-up' | 'OTS' | 'Aérea';
export type EnvironmentType = 'Interior' | 'Exterior';
export type LightingType = 'Luz natural' | 'Luz industrial' | 'Cálida / horno' | 'Luz controlada';

export const SHOT_TYPES: ShotType[] = ['Hero', 'General', 'Ubicación', 'Close-up', 'OTS', 'Aérea'];
export const ENVIRONMENT_TYPES: EnvironmentType[] = ['Exterior', 'Interior'];
export const LIGHTING_TYPES: LightingType[] = ['Luz natural', 'Luz industrial', 'Cálida / horno', 'Luz controlada'];
export const PRODUCTION_TAGS: string[] = [
  'Colaboradores',
  'Maquinaria',
  'Proceso',
  'Producto',
  'Montaña / Cielo',
  'Apta entrevistas',
  'Sustentabilidad / Agua',
  'Comunidad',
  'EPP completo',
];

export type TierId = 'planta_zn' | 'empresa_hermana' | 'externas';

export interface CatalogTier {
  id: TierId;
  label: string;
  subtitle: string;
  badge: string;
}

export interface CatalogGroup {
  id: string;
  tierId: TierId;
  label: string;
}

export interface CatalogShot {
  id: number;
  file: string;
  src: string;
  localSrc: string;
  clipName: string;
  durationSec: number;
  subfolder: string;
  defaultShotType: ShotType;
  environment: EnvironmentType;
  lighting: LightingType;
  tags: string[];
  subArea?: string | null;
}

export interface CatalogLocation {
  index: number;
  id: string;
  tierId: TierId;
  groupId: string;
  folder: string;
  defaultTitle: string;
  defaultBlock: string;
  isSisterCompany: boolean;
  contextNote?: string | null;
  shotsNote: string;
  lightEpp: string;
  shots: CatalogShot[];
}

export const ZINC_CATALOG_TIERS: CatalogTier[] = [
  {
    "id": "planta_zn",
    "label": "Planta Zinc Nacional",
    "subtitle": "Instalaciones propias (incluye Vivero y Campos Deportivos)",
    "badge": "PLANTA PROPIA"
  },
  {
    "id": "empresa_hermana",
    "label": "Empresa Hermana — Planta Cartoncillo",
    "subtitle": "Instalación hermana separada (incluye Planta de Tratamiento de Agua / Clarificador)",
    "badge": "EMPRESA HERMANA"
  },
  {
    "id": "externas",
    "label": "Locaciones Externas — Comunidad y Vecinos",
    "subtitle": "Espacios fuera de planta (Escuelas 'Apoyando la Educación' y Parque Comunitario)",
    "badge": "LOCACIÓN EXTERNA"
  }
];

export const ZINC_CATALOG_GROUPS: CatalogGroup[] = [
  {
    "id": "procesos",
    "tierId": "planta_zn",
    "label": "Procesos Industriales y Producto"
  },
  {
    "id": "logistica",
    "tierId": "planta_zn",
    "label": "Logística y Almacén"
  },
  {
    "id": "soporte",
    "tierId": "planta_zn",
    "label": "Calidad, Control y Soporte"
  },
  {
    "id": "cultura",
    "tierId": "planta_zn",
    "label": "Cultura, Campos, Vivero y Aéreas"
  },
  {
    "id": "hermana_cartoncillo",
    "tierId": "empresa_hermana",
    "label": "Planta Cartoncillo y Clarificador"
  },
  {
    "id": "externas_comunidad",
    "tierId": "externas",
    "label": "Escuelas y Parque Comunitario"
  }
];

export const ZINC_CATALOG_LOCATIONS: CatalogLocation[] = [
  {
    "index": 1,
    "id": "01_Hornos_Rotatorios_Waelz",
    "tierId": "planta_zn",
    "groupId": "procesos",
    "folder": "01_Hornos_Rotatorios_Waelz",
    "defaultTitle": "Hornos Rotatorios Waelz (Exterior, Ductos y Horno Activo)",
    "defaultBlock": "Corazón Industrial / Escala",
    "isSisterCompany": false,
    "contextNote": null,
    "shotsNote": "Contrapicada épica al horno rotatorio, vaciado de metal fundido en horno activo, ingenieros revisando planos con horno de fondo y retratos heroicos.",
    "lightEpp": "Luz natural nublada/hora dorada en exterior; alto contraste en zona de hornos activos. EPP completo: casco, lentes, traje térmico/uniforme y botas.",
    "shots": [
      {
        "id": 1,
        "file": "001_C1539.jpg",
        "src": "/catalogo/zinc-nacional/shots/01_Hornos_Rotatorios_Waelz/001_C1539.jpg",
        "localSrc": "Locaciones_Por_Espacio/01_Hornos_Rotatorios_Waelz/001_C1539.jpg",
        "clipName": "C1539.MP4",
        "durationSec": 26.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Scouting",
        "defaultShotType": "OTS",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 2,
        "file": "002_C1543.jpg",
        "src": "/catalogo/zinc-nacional/shots/01_Hornos_Rotatorios_Waelz/002_C1543.jpg",
        "localSrc": "Locaciones_Por_Espacio/01_Hornos_Rotatorios_Waelz/002_C1543.jpg",
        "clipName": "C1543.MP4",
        "durationSec": 8.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Scouting",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Maquinaria",
          "Proceso"
        ],
        "subArea": null
      },
      {
        "id": 3,
        "file": "003_C1545.jpg",
        "src": "/catalogo/zinc-nacional/shots/01_Hornos_Rotatorios_Waelz/003_C1545.jpg",
        "localSrc": "Locaciones_Por_Espacio/01_Hornos_Rotatorios_Waelz/003_C1545.jpg",
        "clipName": "C1545.MP4",
        "durationSec": 9.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Scouting",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 4,
        "file": "004_C1546.jpg",
        "src": "/catalogo/zinc-nacional/shots/01_Hornos_Rotatorios_Waelz/004_C1546.jpg",
        "localSrc": "Locaciones_Por_Espacio/01_Hornos_Rotatorios_Waelz/004_C1546.jpg",
        "clipName": "C1546.MP4",
        "durationSec": 4.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Scouting",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 6,
        "file": "006_C1549.jpg",
        "src": "/catalogo/zinc-nacional/shots/01_Hornos_Rotatorios_Waelz/006_C1549.jpg",
        "localSrc": "Locaciones_Por_Espacio/01_Hornos_Rotatorios_Waelz/006_C1549.jpg",
        "clipName": "C1549.MP4",
        "durationSec": 8.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Scouting",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 61,
        "file": "061_C2268.jpg",
        "src": "/catalogo/zinc-nacional/shots/01_Hornos_Rotatorios_Waelz/061_C2268.jpg",
        "localSrc": "Locaciones_Por_Espacio/01_Hornos_Rotatorios_Waelz/061_C2268.jpg",
        "clipName": "C2268.MP4",
        "durationSec": 18.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Día 3",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 63,
        "file": "063_C2271.jpg",
        "src": "/catalogo/zinc-nacional/shots/01_Hornos_Rotatorios_Waelz/063_C2271.jpg",
        "localSrc": "Locaciones_Por_Espacio/01_Hornos_Rotatorios_Waelz/063_C2271.jpg",
        "clipName": "C2271.MP4",
        "durationSec": 11.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Día 3",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 82,
        "file": "082_IMG_1751.jpg",
        "src": "/catalogo/zinc-nacional/shots/01_Hornos_Rotatorios_Waelz/082_IMG_1751.jpg",
        "localSrc": "Locaciones_Por_Espacio/01_Hornos_Rotatorios_Waelz/082_IMG_1751.jpg",
        "clipName": "IMG_1751.MOV",
        "durationSec": 5.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Footage compartido por Zinc\\OneDrive_2025-10-20\\Recorrido 26 Sept\\Horizontales",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 301,
        "file": "301__DSC2588.jpg",
        "src": "/catalogo/zinc-nacional/shots/01_Hornos_Rotatorios_Waelz/301__DSC2588.jpg",
        "localSrc": "Locaciones_Por_Espacio/01_Hornos_Rotatorios_Waelz/301__DSC2588.jpg",
        "clipName": "_DSC2588.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 2\\Entregable\\Hornero",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Cálida / horno",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 302,
        "file": "302__DSC2616.jpg",
        "src": "/catalogo/zinc-nacional/shots/01_Hornos_Rotatorios_Waelz/302__DSC2616.jpg",
        "localSrc": "Locaciones_Por_Espacio/01_Hornos_Rotatorios_Waelz/302__DSC2616.jpg",
        "clipName": "_DSC2616.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 2\\Entregable\\Hornero",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Cálida / horno",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 303,
        "file": "303__DSC2540.jpg",
        "src": "/catalogo/zinc-nacional/shots/01_Hornos_Rotatorios_Waelz/303__DSC2540.jpg",
        "localSrc": "Locaciones_Por_Espacio/01_Hornos_Rotatorios_Waelz/303__DSC2540.jpg",
        "clipName": "_DSC2540.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 2\\Entregable\\Planta 1",
        "defaultShotType": "Hero",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Montaña / Cielo",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 304,
        "file": "304__DSC2561.jpg",
        "src": "/catalogo/zinc-nacional/shots/01_Hornos_Rotatorios_Waelz/304__DSC2561.jpg",
        "localSrc": "Locaciones_Por_Espacio/01_Hornos_Rotatorios_Waelz/304__DSC2561.jpg",
        "clipName": "_DSC2561.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 2\\Entregable\\Planta 1",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      }
    ]
  },
  {
    "index": 2,
    "id": "02_Grua_Viajera_y_Bandas",
    "tierId": "planta_zn",
    "groupId": "procesos",
    "folder": "02_Grua_Viajera_y_Bandas",
    "defaultTitle": "Nave de Grúa Viajera (Almeja), Engranes y Bandas",
    "defaultBlock": "Proceso / Fuerza Industrial",
    "isSisterCompany": false,
    "contextNote": null,
    "shotsNote": "Grúa almeja operando en penumbra con focos cenitales dramáticos, detalles macro de engranes gigantes y bandas transportadoras en movimiento.",
    "lightEpp": "Contraste cinematográfico alto (penumbra + LEDs de nave). Usar lentes luminosos f/1.4–f/2.8 y FX3. Mascarilla/respirador + casco.",
    "shots": [
      {
        "id": 7,
        "file": "007_C1553.jpg",
        "src": "/catalogo/zinc-nacional/shots/02_Grua_Viajera_y_Bandas/007_C1553.jpg",
        "localSrc": "Locaciones_Por_Espacio/02_Grua_Viajera_y_Bandas/007_C1553.jpg",
        "clipName": "C1553.MP4",
        "durationSec": 5.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Scouting",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Maquinaria",
          "Proceso",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 8,
        "file": "008_C1554.jpg",
        "src": "/catalogo/zinc-nacional/shots/02_Grua_Viajera_y_Bandas/008_C1554.jpg",
        "localSrc": "Locaciones_Por_Espacio/02_Grua_Viajera_y_Bandas/008_C1554.jpg",
        "clipName": "C1554.MP4",
        "durationSec": 58.6,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Scouting",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Maquinaria",
          "Proceso",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 9,
        "file": "009_C1557.jpg",
        "src": "/catalogo/zinc-nacional/shots/02_Grua_Viajera_y_Bandas/009_C1557.jpg",
        "localSrc": "Locaciones_Por_Espacio/02_Grua_Viajera_y_Bandas/009_C1557.jpg",
        "clipName": "C1557.MP4",
        "durationSec": 5.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Scouting",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Maquinaria",
          "Proceso",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 10,
        "file": "010_C1558.jpg",
        "src": "/catalogo/zinc-nacional/shots/02_Grua_Viajera_y_Bandas/010_C1558.jpg",
        "localSrc": "Locaciones_Por_Espacio/02_Grua_Viajera_y_Bandas/010_C1558.jpg",
        "clipName": "C1558.MP4",
        "durationSec": 8.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Scouting",
        "defaultShotType": "Close-up",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Maquinaria",
          "Proceso",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 12,
        "file": "012_C1560.jpg",
        "src": "/catalogo/zinc-nacional/shots/02_Grua_Viajera_y_Bandas/012_C1560.jpg",
        "localSrc": "Locaciones_Por_Espacio/02_Grua_Viajera_y_Bandas/012_C1560.jpg",
        "clipName": "C1560.MP4",
        "durationSec": 16.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Scouting",
        "defaultShotType": "Close-up",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Maquinaria",
          "Proceso",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 13,
        "file": "013_C1561.jpg",
        "src": "/catalogo/zinc-nacional/shots/02_Grua_Viajera_y_Bandas/013_C1561.jpg",
        "localSrc": "Locaciones_Por_Espacio/02_Grua_Viajera_y_Bandas/013_C1561.jpg",
        "clipName": "C1561.MP4",
        "durationSec": 5.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Scouting",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Maquinaria",
          "Proceso",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 14,
        "file": "014_C1562.jpg",
        "src": "/catalogo/zinc-nacional/shots/02_Grua_Viajera_y_Bandas/014_C1562.jpg",
        "localSrc": "Locaciones_Por_Espacio/02_Grua_Viajera_y_Bandas/014_C1562.jpg",
        "clipName": "C1562.MP4",
        "durationSec": 12.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Scouting",
        "defaultShotType": "Close-up",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Maquinaria",
          "Proceso",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 16,
        "file": "016_C1566.jpg",
        "src": "/catalogo/zinc-nacional/shots/02_Grua_Viajera_y_Bandas/016_C1566.jpg",
        "localSrc": "Locaciones_Por_Espacio/02_Grua_Viajera_y_Bandas/016_C1566.jpg",
        "clipName": "C1566.MP4",
        "durationSec": 5.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Scouting",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Maquinaria",
          "Proceso",
          "EPP completo"
        ],
        "subArea": null
      }
    ]
  },
  {
    "index": 3,
    "id": "03_Oxzinal_Silos_y_Envasadora",
    "tierId": "planta_zn",
    "groupId": "procesos",
    "folder": "03_Oxzinal_Silos_y_Envasadora",
    "defaultTitle": "Planta Óxido de Zinc / Oxzinal (Silos 20 TON y Envasadora)",
    "defaultBlock": "Transformación y Producto",
    "isSisterCompany": false,
    "contextNote": null,
    "shotsNote": "Hornos cálidos en Oxzinal (luz naranja espectacular), silos de 20 toneladas, llenado y estiba de sacos MAXIMO 360.",
    "lightEpp": "Ambiente claro/polvo blanco en envasadora; luz cálida dramática en hornos Oxzinal. Respirador obligatorio + protección de lentes contra polvo.",
    "shots": [
      {
        "id": 46,
        "file": "046_C2142.jpg",
        "src": "/catalogo/zinc-nacional/shots/03_Oxzinal_Silos_y_Envasadora/046_C2142.jpg",
        "localSrc": "Locaciones_Por_Espacio/03_Oxzinal_Silos_y_Envasadora/046_C2142.jpg",
        "clipName": "C2142.MP4",
        "durationSec": 7.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 2",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 47,
        "file": "047_C2145.jpg",
        "src": "/catalogo/zinc-nacional/shots/03_Oxzinal_Silos_y_Envasadora/047_C2145.jpg",
        "localSrc": "Locaciones_Por_Espacio/03_Oxzinal_Silos_y_Envasadora/047_C2145.jpg",
        "clipName": "C2145.MP4",
        "durationSec": 6.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 2",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 48,
        "file": "048_C2157.jpg",
        "src": "/catalogo/zinc-nacional/shots/03_Oxzinal_Silos_y_Envasadora/048_C2157.jpg",
        "localSrc": "Locaciones_Por_Espacio/03_Oxzinal_Silos_y_Envasadora/048_C2157.jpg",
        "clipName": "C2157.MP4",
        "durationSec": 5.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 2",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 49,
        "file": "049_C2173.jpg",
        "src": "/catalogo/zinc-nacional/shots/03_Oxzinal_Silos_y_Envasadora/049_C2173.jpg",
        "localSrc": "Locaciones_Por_Espacio/03_Oxzinal_Silos_y_Envasadora/049_C2173.jpg",
        "clipName": "C2173.MP4",
        "durationSec": 9.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 2",
        "defaultShotType": "OTS",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 50,
        "file": "050_C2183.jpg",
        "src": "/catalogo/zinc-nacional/shots/03_Oxzinal_Silos_y_Envasadora/050_C2183.jpg",
        "localSrc": "Locaciones_Por_Espacio/03_Oxzinal_Silos_y_Envasadora/050_C2183.jpg",
        "clipName": "C2183.MP4",
        "durationSec": 7.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 2",
        "defaultShotType": "Close-up",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 51,
        "file": "051_C2203.jpg",
        "src": "/catalogo/zinc-nacional/shots/03_Oxzinal_Silos_y_Envasadora/051_C2203.jpg",
        "localSrc": "Locaciones_Por_Espacio/03_Oxzinal_Silos_y_Envasadora/051_C2203.jpg",
        "clipName": "C2203.MP4",
        "durationSec": 10.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 2",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 53,
        "file": "053_C2215.jpg",
        "src": "/catalogo/zinc-nacional/shots/03_Oxzinal_Silos_y_Envasadora/053_C2215.jpg",
        "localSrc": "Locaciones_Por_Espacio/03_Oxzinal_Silos_y_Envasadora/053_C2215.jpg",
        "clipName": "C2215.MP4",
        "durationSec": 8.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 2",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 74,
        "file": "074_IMG_1686.jpg",
        "src": "/catalogo/zinc-nacional/shots/03_Oxzinal_Silos_y_Envasadora/074_IMG_1686.jpg",
        "localSrc": "Locaciones_Por_Espacio/03_Oxzinal_Silos_y_Envasadora/074_IMG_1686.jpg",
        "clipName": "IMG_1686.MOV",
        "durationSec": 1.7,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Footage compartido por Zinc\\OneDrive_2025-10-20\\Recorrido 26 Sept\\Horizontales",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 86,
        "file": "086_Oxzinal - 3.jpg",
        "src": "/catalogo/zinc-nacional/shots/03_Oxzinal_Silos_y_Envasadora/086_Oxzinal - 3.jpg",
        "localSrc": "Locaciones_Por_Espacio/03_Oxzinal_Silos_y_Envasadora/086_Oxzinal - 3.jpg",
        "clipName": "Oxzinal - 3.MOV",
        "durationSec": 9.9,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Footage compartido por Zinc\\OneDrive_2025-10-20\\Recorrido 26 Sept\\Horizontales",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Cálida / horno",
        "tags": [
          "Maquinaria",
          "Proceso"
        ],
        "subArea": null
      },
      {
        "id": 87,
        "file": "087_Oxzinal - 4.jpg",
        "src": "/catalogo/zinc-nacional/shots/03_Oxzinal_Silos_y_Envasadora/087_Oxzinal - 4.jpg",
        "localSrc": "Locaciones_Por_Espacio/03_Oxzinal_Silos_y_Envasadora/087_Oxzinal - 4.jpg",
        "clipName": "Oxzinal - 4.MOV",
        "durationSec": 8.9,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Footage compartido por Zinc\\OneDrive_2025-10-20\\Recorrido 26 Sept\\Horizontales",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Cálida / horno",
        "tags": [
          "Maquinaria",
          "Proceso"
        ],
        "subArea": null
      },
      {
        "id": 88,
        "file": "088_Oxzinal - 7.jpg",
        "src": "/catalogo/zinc-nacional/shots/03_Oxzinal_Silos_y_Envasadora/088_Oxzinal - 7.jpg",
        "localSrc": "Locaciones_Por_Espacio/03_Oxzinal_Silos_y_Envasadora/088_Oxzinal - 7.jpg",
        "clipName": "Oxzinal - 7.MOV",
        "durationSec": 15.3,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Footage compartido por Zinc\\OneDrive_2025-10-20\\Recorrido 26 Sept\\Horizontales",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Cálida / horno",
        "tags": [
          "Maquinaria",
          "Proceso"
        ],
        "subArea": null
      },
      {
        "id": 110,
        "file": "110_C6738.jpg",
        "src": "/catalogo/zinc-nacional/shots/03_Oxzinal_Silos_y_Envasadora/110_C6738.jpg",
        "localSrc": "Locaciones_Por_Espacio/03_Oxzinal_Silos_y_Envasadora/110_C6738.jpg",
        "clipName": "C6738.MP4",
        "durationSec": 7.5,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Metalúrgica\\Diversos tiros",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      }
    ]
  },
  {
    "index": 4,
    "id": "04_Patio_Lingotes_Zinc",
    "tierId": "planta_zn",
    "groupId": "procesos",
    "folder": "04_Patio_Lingotes_Zinc",
    "defaultTitle": "Área de Lingotes / Bloques de Zinc",
    "defaultBlock": "Producto / Retratos Heroicos",
    "isSisterCompany": false,
    "contextNote": null,
    "shotsNote": "Retratos grupales y planos heroicos frente a estibas metálicas de bloques de zinc.",
    "lightEpp": "Excelente textura metálica limpia de fondo; ideal con luz suave (mañana o tarde) o rebote.",
    "shots": [
      {
        "id": 24,
        "file": "024_C1720.jpg",
        "src": "/catalogo/zinc-nacional/shots/04_Patio_Lingotes_Zinc/024_C1720.jpg",
        "localSrc": "Locaciones_Por_Espacio/04_Patio_Lingotes_Zinc/024_C1720.jpg",
        "clipName": "C1720.MP4",
        "durationSec": 8.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 1\\FX3",
        "defaultShotType": "Hero",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 26,
        "file": "026_C1727.jpg",
        "src": "/catalogo/zinc-nacional/shots/04_Patio_Lingotes_Zinc/026_C1727.jpg",
        "localSrc": "Locaciones_Por_Espacio/04_Patio_Lingotes_Zinc/026_C1727.jpg",
        "clipName": "C1727.MP4",
        "durationSec": 80.1,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 1\\FX3",
        "defaultShotType": "Hero",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 126,
        "file": "126_C6863.jpg",
        "src": "/catalogo/zinc-nacional/shots/04_Patio_Lingotes_Zinc/126_C6863.jpg",
        "localSrc": "Locaciones_Por_Espacio/04_Patio_Lingotes_Zinc/126_C6863.jpg",
        "clipName": "C6863.MP4",
        "durationSec": 10.5,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Metalúrgica\\Diversos tiros",
        "defaultShotType": "Hero",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      }
    ]
  },
  {
    "index": 5,
    "id": "05_Vias_Ferrocarril_y_Tolvas",
    "tierId": "planta_zn",
    "groupId": "logistica",
    "folder": "05_Vias_Ferrocarril_y_Tolvas",
    "defaultTitle": "Espuela Ferroviaria y Vagones Tolva",
    "defaultBlock": "Logística / Alcance Global",
    "isSisterCompany": false,
    "contextNote": null,
    "shotsNote": "Operador caminando sobre vías arboladas, maniobras en vagones tolva, coordinación por radio.",
    "lightEpp": "Exterior con sombra moteada de árboles; gran profundidad visual para narrar exportación y conexión industrial.",
    "shots": [
      {
        "id": 27,
        "file": "027_C1728.jpg",
        "src": "/catalogo/zinc-nacional/shots/05_Vias_Ferrocarril_y_Tolvas/027_C1728.jpg",
        "localSrc": "Locaciones_Por_Espacio/05_Vias_Ferrocarril_y_Tolvas/027_C1728.jpg",
        "clipName": "C1728.MP4",
        "durationSec": 29.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 1\\FX3",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 28,
        "file": "028_C1730.jpg",
        "src": "/catalogo/zinc-nacional/shots/05_Vias_Ferrocarril_y_Tolvas/028_C1730.jpg",
        "localSrc": "Locaciones_Por_Espacio/05_Vias_Ferrocarril_y_Tolvas/028_C1730.jpg",
        "clipName": "C1730.MP4",
        "durationSec": 22.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 1\\FX3",
        "defaultShotType": "Hero",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 29,
        "file": "029_C1731.jpg",
        "src": "/catalogo/zinc-nacional/shots/05_Vias_Ferrocarril_y_Tolvas/029_C1731.jpg",
        "localSrc": "Locaciones_Por_Espacio/05_Vias_Ferrocarril_y_Tolvas/029_C1731.jpg",
        "clipName": "C1731.MP4",
        "durationSec": 4.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 1\\FX3",
        "defaultShotType": "OTS",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 30,
        "file": "030_C1733.jpg",
        "src": "/catalogo/zinc-nacional/shots/05_Vias_Ferrocarril_y_Tolvas/030_C1733.jpg",
        "localSrc": "Locaciones_Por_Espacio/05_Vias_Ferrocarril_y_Tolvas/030_C1733.jpg",
        "clipName": "C1733.MP4",
        "durationSec": 30.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 1\\FX3",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 31,
        "file": "031_C1734.jpg",
        "src": "/catalogo/zinc-nacional/shots/05_Vias_Ferrocarril_y_Tolvas/031_C1734.jpg",
        "localSrc": "Locaciones_Por_Espacio/05_Vias_Ferrocarril_y_Tolvas/031_C1734.jpg",
        "clipName": "C1734.MP4",
        "durationSec": 6.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 1\\FX3",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 32,
        "file": "032_C1737.jpg",
        "src": "/catalogo/zinc-nacional/shots/05_Vias_Ferrocarril_y_Tolvas/032_C1737.jpg",
        "localSrc": "Locaciones_Por_Espacio/05_Vias_Ferrocarril_y_Tolvas/032_C1737.jpg",
        "clipName": "C1737.MP4",
        "durationSec": 12.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 1\\FX3",
        "defaultShotType": "Hero",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 35,
        "file": "035_C1742.jpg",
        "src": "/catalogo/zinc-nacional/shots/05_Vias_Ferrocarril_y_Tolvas/035_C1742.jpg",
        "localSrc": "Locaciones_Por_Espacio/05_Vias_Ferrocarril_y_Tolvas/035_C1742.jpg",
        "clipName": "C1742.MP4",
        "durationSec": 35.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 1\\FX3",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 36,
        "file": "036_C1744.jpg",
        "src": "/catalogo/zinc-nacional/shots/05_Vias_Ferrocarril_y_Tolvas/036_C1744.jpg",
        "localSrc": "Locaciones_Por_Espacio/05_Vias_Ferrocarril_y_Tolvas/036_C1744.jpg",
        "clipName": "C1744.MP4",
        "durationSec": 21.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 1\\FX3",
        "defaultShotType": "OTS",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      }
    ]
  },
  {
    "index": 6,
    "id": "06_Almacen_SuperSacos_y_Montacargas",
    "tierId": "planta_zn",
    "groupId": "logistica",
    "folder": "06_Almacen_SuperSacos_y_Montacargas",
    "defaultTitle": "Almacén de Producto Terminado y Montacargas",
    "defaultBlock": "Logística / Distribución",
    "isSisterCompany": false,
    "contextNote": null,
    "shotsNote": "Plano simétrico central de pasillo de racks con montacargas CAT avanzando con luz LED azul, primeros planos del operador y maniobras de carga.",
    "lightEpp": "Iluminación interior limpia de nave; las luces LED azules del montacargas dan un look muy moderno.",
    "shots": [
      {
        "id": 37,
        "file": "037_C2113.jpg",
        "src": "/catalogo/zinc-nacional/shots/06_Almacen_SuperSacos_y_Montacargas/037_C2113.jpg",
        "localSrc": "Locaciones_Por_Espacio/06_Almacen_SuperSacos_y_Montacargas/037_C2113.jpg",
        "clipName": "C2113.MP4",
        "durationSec": 11.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 2",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 38,
        "file": "038_C2115.jpg",
        "src": "/catalogo/zinc-nacional/shots/06_Almacen_SuperSacos_y_Montacargas/038_C2115.jpg",
        "localSrc": "Locaciones_Por_Espacio/06_Almacen_SuperSacos_y_Montacargas/038_C2115.jpg",
        "clipName": "C2115.MP4",
        "durationSec": 9.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 2",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 40,
        "file": "040_C2119.jpg",
        "src": "/catalogo/zinc-nacional/shots/06_Almacen_SuperSacos_y_Montacargas/040_C2119.jpg",
        "localSrc": "Locaciones_Por_Espacio/06_Almacen_SuperSacos_y_Montacargas/040_C2119.jpg",
        "clipName": "C2119.MP4",
        "durationSec": 9.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 2",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 41,
        "file": "041_C2124.jpg",
        "src": "/catalogo/zinc-nacional/shots/06_Almacen_SuperSacos_y_Montacargas/041_C2124.jpg",
        "localSrc": "Locaciones_Por_Espacio/06_Almacen_SuperSacos_y_Montacargas/041_C2124.jpg",
        "clipName": "C2124.MP4",
        "durationSec": 16.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 2",
        "defaultShotType": "Close-up",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 42,
        "file": "042_C2126.jpg",
        "src": "/catalogo/zinc-nacional/shots/06_Almacen_SuperSacos_y_Montacargas/042_C2126.jpg",
        "localSrc": "Locaciones_Por_Espacio/06_Almacen_SuperSacos_y_Montacargas/042_C2126.jpg",
        "clipName": "C2126.MP4",
        "durationSec": 32.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 2",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 43,
        "file": "043_C2131.jpg",
        "src": "/catalogo/zinc-nacional/shots/06_Almacen_SuperSacos_y_Montacargas/043_C2131.jpg",
        "localSrc": "Locaciones_Por_Espacio/06_Almacen_SuperSacos_y_Montacargas/043_C2131.jpg",
        "clipName": "C2131.MP4",
        "durationSec": 22.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 2",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 45,
        "file": "045_C2140.jpg",
        "src": "/catalogo/zinc-nacional/shots/06_Almacen_SuperSacos_y_Montacargas/045_C2140.jpg",
        "localSrc": "Locaciones_Por_Espacio/06_Almacen_SuperSacos_y_Montacargas/045_C2140.jpg",
        "clipName": "C2140.MP4",
        "durationSec": 7.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 2",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 66,
        "file": "066_C2279.jpg",
        "src": "/catalogo/zinc-nacional/shots/06_Almacen_SuperSacos_y_Montacargas/066_C2279.jpg",
        "localSrc": "Locaciones_Por_Espacio/06_Almacen_SuperSacos_y_Montacargas/066_C2279.jpg",
        "clipName": "C2279.MP4",
        "durationSec": 21.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Día 3",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 70,
        "file": "070_C2284.jpg",
        "src": "/catalogo/zinc-nacional/shots/06_Almacen_SuperSacos_y_Montacargas/070_C2284.jpg",
        "localSrc": "Locaciones_Por_Espacio/06_Almacen_SuperSacos_y_Montacargas/070_C2284.jpg",
        "clipName": "C2284.MP4",
        "durationSec": 15.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Día 3",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 71,
        "file": "071_C2285.jpg",
        "src": "/catalogo/zinc-nacional/shots/06_Almacen_SuperSacos_y_Montacargas/071_C2285.jpg",
        "localSrc": "Locaciones_Por_Espacio/06_Almacen_SuperSacos_y_Montacargas/071_C2285.jpg",
        "clipName": "C2285.MP4",
        "durationSec": 13.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Día 3",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 72,
        "file": "072_C2287.jpg",
        "src": "/catalogo/zinc-nacional/shots/06_Almacen_SuperSacos_y_Montacargas/072_C2287.jpg",
        "localSrc": "Locaciones_Por_Espacio/06_Almacen_SuperSacos_y_Montacargas/072_C2287.jpg",
        "clipName": "C2287.MP4",
        "durationSec": 39.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Día 3",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 75,
        "file": "075_IMG_1699.jpg",
        "src": "/catalogo/zinc-nacional/shots/06_Almacen_SuperSacos_y_Montacargas/075_IMG_1699.jpg",
        "localSrc": "Locaciones_Por_Espacio/06_Almacen_SuperSacos_y_Montacargas/075_IMG_1699.jpg",
        "clipName": "IMG_1699.MOV",
        "durationSec": 28.3,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Footage compartido por Zinc\\OneDrive_2025-10-20\\Recorrido 26 Sept\\Horizontales",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Producto",
          "EPP completo"
        ],
        "subArea": null
      }
    ]
  },
  {
    "index": 7,
    "id": "07_Laboratorios_Calidad",
    "tierId": "planta_zn",
    "groupId": "soporte",
    "folder": "07_Laboratorios_Calidad",
    "defaultTitle": "Laboratorios de Calidad (Químico y Pruebas Físicas)",
    "defaultBlock": "Innovación / Calidad y Precisión",
    "isSisterCompany": false,
    "contextNote": null,
    "shotsNote": "Tamices automáticos, espectrómetro PerkinElmer, pipeteo/muestras en vidrio, equipo de pruebas físicas.",
    "lightEpp": "Luz blanca limpia de laboratorio; llevar luz COB suave (Amaran 120W) para modelar rostro en entrevistas/retratos.",
    "shots": [
      {
        "id": 55,
        "file": "055_C2253.jpg",
        "src": "/catalogo/zinc-nacional/shots/07_Laboratorios_Calidad/055_C2253.jpg",
        "localSrc": "Locaciones_Por_Espacio/07_Laboratorios_Calidad/055_C2253.jpg",
        "clipName": "C2253.MP4",
        "durationSec": 26.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Día 3",
        "defaultShotType": "Close-up",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Proceso",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 57,
        "file": "057_C2260.jpg",
        "src": "/catalogo/zinc-nacional/shots/07_Laboratorios_Calidad/057_C2260.jpg",
        "localSrc": "Locaciones_Por_Espacio/07_Laboratorios_Calidad/057_C2260.jpg",
        "clipName": "C2260.MP4",
        "durationSec": 12.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Día 3",
        "defaultShotType": "Close-up",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Proceso",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 58,
        "file": "058_C2261.jpg",
        "src": "/catalogo/zinc-nacional/shots/07_Laboratorios_Calidad/058_C2261.jpg",
        "localSrc": "Locaciones_Por_Espacio/07_Laboratorios_Calidad/058_C2261.jpg",
        "clipName": "C2261.MP4",
        "durationSec": 35.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Día 3",
        "defaultShotType": "Close-up",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Proceso",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 59,
        "file": "059_C2262.jpg",
        "src": "/catalogo/zinc-nacional/shots/07_Laboratorios_Calidad/059_C2262.jpg",
        "localSrc": "Locaciones_Por_Espacio/07_Laboratorios_Calidad/059_C2262.jpg",
        "clipName": "C2262.MP4",
        "durationSec": 9.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Día 3",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Proceso",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 60,
        "file": "060_C2266.jpg",
        "src": "/catalogo/zinc-nacional/shots/07_Laboratorios_Calidad/060_C2266.jpg",
        "localSrc": "Locaciones_Por_Espacio/07_Laboratorios_Calidad/060_C2266.jpg",
        "clipName": "C2266.MP4",
        "durationSec": 12.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Día 3",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Proceso",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 79,
        "file": "079_IMG_1720.jpg",
        "src": "/catalogo/zinc-nacional/shots/07_Laboratorios_Calidad/079_IMG_1720.jpg",
        "localSrc": "Locaciones_Por_Espacio/07_Laboratorios_Calidad/079_IMG_1720.jpg",
        "clipName": "IMG_1720.MOV",
        "durationSec": 6.3,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Footage compartido por Zinc\\OneDrive_2025-10-20\\Recorrido 26 Sept\\Horizontales",
        "defaultShotType": "Close-up",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Proceso",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 142,
        "file": "142_C7010.jpg",
        "src": "/catalogo/zinc-nacional/shots/07_Laboratorios_Calidad/142_C7010.jpg",
        "localSrc": "Locaciones_Por_Espacio/07_Laboratorios_Calidad/142_C7010.jpg",
        "clipName": "C7010.MP4",
        "durationSec": 9.0,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Cartoncillo",
        "defaultShotType": "Hero",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Proceso",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 143,
        "file": "143_C7013.jpg",
        "src": "/catalogo/zinc-nacional/shots/07_Laboratorios_Calidad/143_C7013.jpg",
        "localSrc": "Locaciones_Por_Espacio/07_Laboratorios_Calidad/143_C7013.jpg",
        "clipName": "C7013.MP4",
        "durationSec": 11.5,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Cartoncillo",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Proceso",
          "Apta entrevistas"
        ],
        "subArea": null
      }
    ]
  },
  {
    "index": 8,
    "id": "08_Cuartos_Control_y_Subestacion",
    "tierId": "planta_zn",
    "groupId": "soporte",
    "folder": "08_Cuartos_Control_y_Subestacion",
    "defaultTitle": "Cuartos de Control y Tableros Eléctricos",
    "defaultBlock": "Tecnología / Operación Segura",
    "isSisterCompany": false,
    "contextNote": null,
    "shotsNote": "Cabina de control con ventanal panorámico hacia planta Waelz, monitoreo en pantallas SCADA y técnico inspeccionando tableros Square D.",
    "lightEpp": "Espacios con mezcla de luz de pantallas y ventanal; lente angular (24–35mm) + detalle cerrado de manos y monitores.",
    "shots": [
      {
        "id": 17,
        "file": "017_C1570.jpg",
        "src": "/catalogo/zinc-nacional/shots/08_Cuartos_Control_y_Subestacion/017_C1570.jpg",
        "localSrc": "Locaciones_Por_Espacio/08_Cuartos_Control_y_Subestacion/017_C1570.jpg",
        "clipName": "C1570.MP4",
        "durationSec": 4.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Scouting",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 81,
        "file": "081_IMG_1742.jpg",
        "src": "/catalogo/zinc-nacional/shots/08_Cuartos_Control_y_Subestacion/081_IMG_1742.jpg",
        "localSrc": "Locaciones_Por_Espacio/08_Cuartos_Control_y_Subestacion/081_IMG_1742.jpg",
        "clipName": "IMG_1742.MOV",
        "durationSec": 3.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Footage compartido por Zinc\\OneDrive_2025-10-20\\Recorrido 26 Sept\\Horizontales",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 119,
        "file": "119_C6838.jpg",
        "src": "/catalogo/zinc-nacional/shots/08_Cuartos_Control_y_Subestacion/119_C6838.jpg",
        "localSrc": "Locaciones_Por_Espacio/08_Cuartos_Control_y_Subestacion/119_C6838.jpg",
        "clipName": "C6838.MP4",
        "durationSec": 5.0,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Metalúrgica\\Diversos tiros",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 120,
        "file": "120_C6844.jpg",
        "src": "/catalogo/zinc-nacional/shots/08_Cuartos_Control_y_Subestacion/120_C6844.jpg",
        "localSrc": "Locaciones_Por_Espacio/08_Cuartos_Control_y_Subestacion/120_C6844.jpg",
        "clipName": "C6844.MP4",
        "durationSec": 8.0,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Metalúrgica\\Diversos tiros",
        "defaultShotType": "Close-up",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 305,
        "file": "305__DSC2511.jpg",
        "src": "/catalogo/zinc-nacional/shots/08_Cuartos_Control_y_Subestacion/305__DSC2511.jpg",
        "localSrc": "Locaciones_Por_Espacio/08_Cuartos_Control_y_Subestacion/305__DSC2511.jpg",
        "clipName": "_DSC2511.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 2\\Entregable\\Planta 1",
        "defaultShotType": "OTS",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 306,
        "file": "306__DSC2521.jpg",
        "src": "/catalogo/zinc-nacional/shots/08_Cuartos_Control_y_Subestacion/306__DSC2521.jpg",
        "localSrc": "Locaciones_Por_Espacio/08_Cuartos_Control_y_Subestacion/306__DSC2521.jpg",
        "clipName": "_DSC2521.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 2\\Entregable\\Planta 1",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Apta entrevistas"
        ],
        "subArea": null
      }
    ]
  },
  {
    "index": 9,
    "id": "09_Talleres_Mantenimiento_y_Maquinaria",
    "tierId": "planta_zn",
    "groupId": "soporte",
    "folder": "09_Talleres_Mantenimiento_y_Maquinaria",
    "defaultTitle": "Talleres de Mantenimiento, Refacciones y Maquinaria Pesada",
    "defaultBlock": "Soporte Técnico / Oficio",
    "isSisterCompany": false,
    "contextNote": null,
    "shotsNote": "Taller mecánico y automotriz, cargador frontal CAT en exterior, almacén de refacciones con anaqueles rojos.",
    "lightEpp": "Luz mixta taller/exterior; gran autenticidad humana para mostrar el detrás de cámaras de planta.",
    "shots": [
      {
        "id": 76,
        "file": "076_IMG_1701.jpg",
        "src": "/catalogo/zinc-nacional/shots/09_Talleres_Mantenimiento_y_Maquinaria/076_IMG_1701.jpg",
        "localSrc": "Locaciones_Por_Espacio/09_Talleres_Mantenimiento_y_Maquinaria/076_IMG_1701.jpg",
        "clipName": "IMG_1701.MOV",
        "durationSec": 5.2,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Footage compartido por Zinc\\OneDrive_2025-10-20\\Recorrido 26 Sept\\Horizontales",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 78,
        "file": "078_IMG_1715.jpg",
        "src": "/catalogo/zinc-nacional/shots/09_Talleres_Mantenimiento_y_Maquinaria/078_IMG_1715.jpg",
        "localSrc": "Locaciones_Por_Espacio/09_Talleres_Mantenimiento_y_Maquinaria/078_IMG_1715.jpg",
        "clipName": "IMG_1715.MOV",
        "durationSec": 9.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Footage compartido por Zinc\\OneDrive_2025-10-20\\Recorrido 26 Sept\\Horizontales",
        "defaultShotType": "OTS",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 84,
        "file": "084_IMG_1775.jpg",
        "src": "/catalogo/zinc-nacional/shots/09_Talleres_Mantenimiento_y_Maquinaria/084_IMG_1775.jpg",
        "localSrc": "Locaciones_Por_Espacio/09_Talleres_Mantenimiento_y_Maquinaria/084_IMG_1775.jpg",
        "clipName": "IMG_1775.MOV",
        "durationSec": 9.6,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Footage compartido por Zinc\\OneDrive_2025-10-20\\Recorrido 26 Sept\\Horizontales",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 85,
        "file": "085_Mtto Auto - 25.jpg",
        "src": "/catalogo/zinc-nacional/shots/09_Talleres_Mantenimiento_y_Maquinaria/085_Mtto Auto - 25.jpg",
        "localSrc": "Locaciones_Por_Espacio/09_Talleres_Mantenimiento_y_Maquinaria/085_Mtto Auto - 25.jpg",
        "clipName": "Mtto Auto - 25.MOV",
        "durationSec": 5.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Footage compartido por Zinc\\OneDrive_2025-10-20\\Recorrido 26 Sept\\Horizontales",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 116,
        "file": "116_C6760.jpg",
        "src": "/catalogo/zinc-nacional/shots/09_Talleres_Mantenimiento_y_Maquinaria/116_C6760.jpg",
        "localSrc": "Locaciones_Por_Espacio/09_Talleres_Mantenimiento_y_Maquinaria/116_C6760.jpg",
        "clipName": "C6760.MP4",
        "durationSec": 13.0,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Metalúrgica\\Diversos tiros",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 144,
        "file": "144_C7016.jpg",
        "src": "/catalogo/zinc-nacional/shots/09_Talleres_Mantenimiento_y_Maquinaria/144_C7016.jpg",
        "localSrc": "Locaciones_Por_Espacio/09_Talleres_Mantenimiento_y_Maquinaria/144_C7016.jpg",
        "clipName": "C7016.MP4",
        "durationSec": 6.5,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Cartoncillo",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      }
    ]
  },
  {
    "index": 10,
    "id": "10_Servicio_Medico_Salud",
    "tierId": "planta_zn",
    "groupId": "soporte",
    "folder": "10_Servicio_Medico_Salud",
    "defaultTitle": "Servicio Médico, Enfermería y Sala de Lactancia",
    "defaultBlock": "Gente / Salud y Bienestar",
    "isSisterCompany": false,
    "contextNote": null,
    "shotsNote": "Toma de presión arterial, cabina de audiometría (operadora y paciente), consultorio médico, estación de enfermería y sala de lactancia.",
    "lightEpp": "Interiores blancos muy limpios y bien iluminados; usar luz suave de relleno (Amaran 120W) para tonos de piel cálidos.",
    "shots": [
      {
        "id": 307,
        "file": "307__DSC2045.jpg",
        "src": "/catalogo/zinc-nacional/shots/10_Servicio_Medico_Salud/307__DSC2045.jpg",
        "localSrc": "Locaciones_Por_Espacio/10_Servicio_Medico_Salud/307__DSC2045.jpg",
        "clipName": "_DSC2045.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Area Medica",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 308,
        "file": "308__DSC2050.jpg",
        "src": "/catalogo/zinc-nacional/shots/10_Servicio_Medico_Salud/308__DSC2050.jpg",
        "localSrc": "Locaciones_Por_Espacio/10_Servicio_Medico_Salud/308__DSC2050.jpg",
        "clipName": "_DSC2050.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Area Medica",
        "defaultShotType": "OTS",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 309,
        "file": "309__DSC2053.jpg",
        "src": "/catalogo/zinc-nacional/shots/10_Servicio_Medico_Salud/309__DSC2053.jpg",
        "localSrc": "Locaciones_Por_Espacio/10_Servicio_Medico_Salud/309__DSC2053.jpg",
        "clipName": "_DSC2053.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Area Medica",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 310,
        "file": "310__DSC2068.jpg",
        "src": "/catalogo/zinc-nacional/shots/10_Servicio_Medico_Salud/310__DSC2068.jpg",
        "localSrc": "Locaciones_Por_Espacio/10_Servicio_Medico_Salud/310__DSC2068.jpg",
        "clipName": "_DSC2068.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Area Medica",
        "defaultShotType": "OTS",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 311,
        "file": "311__DSC2083.jpg",
        "src": "/catalogo/zinc-nacional/shots/10_Servicio_Medico_Salud/311__DSC2083.jpg",
        "localSrc": "Locaciones_Por_Espacio/10_Servicio_Medico_Salud/311__DSC2083.jpg",
        "clipName": "_DSC2083.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Area Medica",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 312,
        "file": "312__DSC2095.jpg",
        "src": "/catalogo/zinc-nacional/shots/10_Servicio_Medico_Salud/312__DSC2095.jpg",
        "localSrc": "Locaciones_Por_Espacio/10_Servicio_Medico_Salud/312__DSC2095.jpg",
        "clipName": "_DSC2095.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Area Medica",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 313,
        "file": "313__DSC2115.jpg",
        "src": "/catalogo/zinc-nacional/shots/10_Servicio_Medico_Salud/313__DSC2115.jpg",
        "localSrc": "Locaciones_Por_Espacio/10_Servicio_Medico_Salud/313__DSC2115.jpg",
        "clipName": "_DSC2115.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Area Medica",
        "defaultShotType": "Hero",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 314,
        "file": "314__DSC2133.jpg",
        "src": "/catalogo/zinc-nacional/shots/10_Servicio_Medico_Salud/314__DSC2133.jpg",
        "localSrc": "Locaciones_Por_Espacio/10_Servicio_Medico_Salud/314__DSC2133.jpg",
        "clipName": "_DSC2133.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Area Medica",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 315,
        "file": "315__DSC1980.jpg",
        "src": "/catalogo/zinc-nacional/shots/10_Servicio_Medico_Salud/315__DSC1980.jpg",
        "localSrc": "Locaciones_Por_Espacio/10_Servicio_Medico_Salud/315__DSC1980.jpg",
        "clipName": "_DSC1980.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Dia 1\\Cuarto de Maternidad",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Apta entrevistas"
        ],
        "subArea": null
      }
    ]
  },
  {
    "index": 11,
    "id": "11_Oficinas_y_Sala_Capacitacion",
    "tierId": "planta_zn",
    "groupId": "cultura",
    "folder": "11_Oficinas_y_Sala_Capacitacion",
    "defaultTitle": "Oficinas Administrativas y Sala de Usos Múltiples",
    "defaultBlock": "Cultura / Planeación / Entrevistas",
    "isSisterCompany": false,
    "contextNote": null,
    "shotsNote": "Trabajo en equipo en oficinas operativas y administrativas, sala amplia de capacitación/eventos para entrevistas controladas.",
    "lightEpp": "Aire acondicionado y silencio relativo; excelente para entrevistas directivas con Sennheiser MKE 600 + Amaran 600W.",
    "shots": [
      {
        "id": 121,
        "file": "121_C6846.jpg",
        "src": "/catalogo/zinc-nacional/shots/11_Oficinas_y_Sala_Capacitacion/121_C6846.jpg",
        "localSrc": "Locaciones_Por_Espacio/11_Oficinas_y_Sala_Capacitacion/121_C6846.jpg",
        "clipName": "C6846.MP4",
        "durationSec": 7.5,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Metalúrgica\\Diversos tiros",
        "defaultShotType": "OTS",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 122,
        "file": "122_C6848.jpg",
        "src": "/catalogo/zinc-nacional/shots/11_Oficinas_y_Sala_Capacitacion/122_C6848.jpg",
        "localSrc": "Locaciones_Por_Espacio/11_Oficinas_y_Sala_Capacitacion/122_C6848.jpg",
        "clipName": "C6848.MP4",
        "durationSec": 3.0,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Metalúrgica\\Diversos tiros",
        "defaultShotType": "OTS",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 123,
        "file": "123_C6853.jpg",
        "src": "/catalogo/zinc-nacional/shots/11_Oficinas_y_Sala_Capacitacion/123_C6853.jpg",
        "localSrc": "Locaciones_Por_Espacio/11_Oficinas_y_Sala_Capacitacion/123_C6853.jpg",
        "clipName": "C6853.MP4",
        "durationSec": 12.5,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Metalúrgica\\Diversos tiros",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 124,
        "file": "124_C6855.jpg",
        "src": "/catalogo/zinc-nacional/shots/11_Oficinas_y_Sala_Capacitacion/124_C6855.jpg",
        "localSrc": "Locaciones_Por_Espacio/11_Oficinas_y_Sala_Capacitacion/124_C6855.jpg",
        "clipName": "C6855.MP4",
        "durationSec": 3.5,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Metalúrgica\\Diversos tiros",
        "defaultShotType": "Hero",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 201,
        "file": "201_C5264.jpg",
        "src": "/catalogo/zinc-nacional/shots/11_Oficinas_y_Sala_Capacitacion/201_C5264.jpg",
        "localSrc": "Locaciones_Por_Espacio/11_Oficinas_y_Sala_Capacitacion/201_C5264.jpg",
        "clipName": "C5264.MP4",
        "durationSec": 15.0,
        "subfolder": "2026\\Proyectos\\Eventos\\Feria Ambiental\\FX3",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 204,
        "file": "204_C5267.jpg",
        "src": "/catalogo/zinc-nacional/shots/11_Oficinas_y_Sala_Capacitacion/204_C5267.jpg",
        "localSrc": "Locaciones_Por_Espacio/11_Oficinas_y_Sala_Capacitacion/204_C5267.jpg",
        "clipName": "C5267.MP4",
        "durationSec": 18.0,
        "subfolder": "2026\\Proyectos\\Eventos\\Feria Ambiental\\FX3",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 214,
        "file": "214_C5279.jpg",
        "src": "/catalogo/zinc-nacional/shots/11_Oficinas_y_Sala_Capacitacion/214_C5279.jpg",
        "localSrc": "Locaciones_Por_Espacio/11_Oficinas_y_Sala_Capacitacion/214_C5279.jpg",
        "clipName": "C5279.MP4",
        "durationSec": 28.0,
        "subfolder": "2026\\Proyectos\\Eventos\\Feria Ambiental\\FX3",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Apta entrevistas"
        ],
        "subArea": null
      }
    ]
  },
  {
    "index": 12,
    "id": "12_Accesos_Exteriores_y_Camiones",
    "tierId": "planta_zn",
    "groupId": "cultura",
    "folder": "12_Accesos_Exteriores_y_Camiones",
    "defaultTitle": "Vialidades Arboladas, Explanada y Flotilla ZN",
    "defaultBlock": "Identidad / Exteriores de Planta",
    "isSisterCompany": false,
    "contextNote": null,
    "shotsNote": "Vialidades arboladas de acceso interno, explanada blanca con silos de fondo y camión tolva con logo ZN.",
    "lightEpp": "Programar en primera hora (7:30–9:30 am) o tarde (4:30–6:00 pm) para evitar sol duro cenital.",
    "shots": [
      {
        "id": 19,
        "file": "019_C1691.jpg",
        "src": "/catalogo/zinc-nacional/shots/12_Accesos_Exteriores_y_Camiones/019_C1691.jpg",
        "localSrc": "Locaciones_Por_Espacio/12_Accesos_Exteriores_y_Camiones/019_C1691.jpg",
        "clipName": "C1691.MP4",
        "durationSec": 23.0,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 1\\FX3",
        "defaultShotType": "Hero",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 22,
        "file": "022_C1701.jpg",
        "src": "/catalogo/zinc-nacional/shots/12_Accesos_Exteriores_y_Camiones/022_C1701.jpg",
        "localSrc": "Locaciones_Por_Espacio/12_Accesos_Exteriores_y_Camiones/022_C1701.jpg",
        "clipName": "C1701.MP4",
        "durationSec": 14.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 1\\FX3",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 23,
        "file": "023_C1705.jpg",
        "src": "/catalogo/zinc-nacional/shots/12_Accesos_Exteriores_y_Camiones/023_C1705.jpg",
        "localSrc": "Locaciones_Por_Espacio/12_Accesos_Exteriores_y_Camiones/023_C1705.jpg",
        "clipName": "C1705.MP4",
        "durationSec": 48.5,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 1\\FX3",
        "defaultShotType": "Hero",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 89,
        "file": "089_Camion - 1.jpg",
        "src": "/catalogo/zinc-nacional/shots/12_Accesos_Exteriores_y_Camiones/089_Camion - 1.jpg",
        "localSrc": "Locaciones_Por_Espacio/12_Accesos_Exteriores_y_Camiones/089_Camion - 1.jpg",
        "clipName": "Camion - 1.MOV",
        "durationSec": 4.3,
        "subfolder": "2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Footage compartido por Zinc\\OneDrive_2025-10-20\\Recorrido 26 Sept\\Verticales",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "EPP completo"
        ],
        "subArea": null
      }
    ]
  },
  {
    "index": 13,
    "id": "13_Caseta_Seguridad_y_Filtros",
    "tierId": "planta_zn",
    "groupId": "cultura",
    "folder": "13_Caseta_Seguridad_y_Filtros",
    "defaultTitle": "Caseta de Seguridad y Filtros de Acceso",
    "defaultBlock": "Seguridad / Control de Ingreso",
    "isSisterCompany": false,
    "contextNote": null,
    "shotsNote": "Caseta vehicular y pluma de acceso, filtros de ingreso, monitoreo en cabina, rondín en cuatrimoto y retratos heroicos de vigilancia.",
    "lightEpp": "Exterior con sombra parcial en caseta e interior luminoso; excelente para mostrar orden, protocolo y bienvenida a planta.",
    "shots": [
      {
        "id": 109,
        "file": "109_C6734.jpg",
        "src": "/catalogo/zinc-nacional/shots/13_Caseta_Seguridad_y_Filtros/109_C6734.jpg",
        "localSrc": "Locaciones_Por_Espacio/13_Caseta_Seguridad_y_Filtros/109_C6734.jpg",
        "clipName": "C6734.MP4",
        "durationSec": 8.0,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Metalúrgica\\Diversos tiros",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 316,
        "file": "316__DSC0937.jpg",
        "src": "/catalogo/zinc-nacional/shots/13_Caseta_Seguridad_y_Filtros/316__DSC0937.jpg",
        "localSrc": "Locaciones_Por_Espacio/13_Caseta_Seguridad_y_Filtros/316__DSC0937.jpg",
        "clipName": "_DSC0937.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Vigilancia",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Apta entrevistas"
        ],
        "subArea": null
      },
      {
        "id": 317,
        "file": "317__DSC0954.jpg",
        "src": "/catalogo/zinc-nacional/shots/13_Caseta_Seguridad_y_Filtros/317__DSC0954.jpg",
        "localSrc": "Locaciones_Por_Espacio/13_Caseta_Seguridad_y_Filtros/317__DSC0954.jpg",
        "clipName": "_DSC0954.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Vigilancia",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores"
        ],
        "subArea": null
      },
      {
        "id": 318,
        "file": "318__DSC0988.jpg",
        "src": "/catalogo/zinc-nacional/shots/13_Caseta_Seguridad_y_Filtros/318__DSC0988.jpg",
        "localSrc": "Locaciones_Por_Espacio/13_Caseta_Seguridad_y_Filtros/318__DSC0988.jpg",
        "clipName": "_DSC0988.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Vigilancia",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 319,
        "file": "319__DSC1008.jpg",
        "src": "/catalogo/zinc-nacional/shots/13_Caseta_Seguridad_y_Filtros/319__DSC1008.jpg",
        "localSrc": "Locaciones_Por_Espacio/13_Caseta_Seguridad_y_Filtros/319__DSC1008.jpg",
        "clipName": "_DSC1008.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Vigilancia",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 320,
        "file": "320__DSC1110.jpg",
        "src": "/catalogo/zinc-nacional/shots/13_Caseta_Seguridad_y_Filtros/320__DSC1110.jpg",
        "localSrc": "Locaciones_Por_Espacio/13_Caseta_Seguridad_y_Filtros/320__DSC1110.jpg",
        "clipName": "_DSC1110.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Vigilancia",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 321,
        "file": "321__DSC1139.jpg",
        "src": "/catalogo/zinc-nacional/shots/13_Caseta_Seguridad_y_Filtros/321__DSC1139.jpg",
        "localSrc": "Locaciones_Por_Espacio/13_Caseta_Seguridad_y_Filtros/321__DSC1139.jpg",
        "clipName": "_DSC1139.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Vigilancia",
        "defaultShotType": "Hero",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 322,
        "file": "322__DSC1148.jpg",
        "src": "/catalogo/zinc-nacional/shots/13_Caseta_Seguridad_y_Filtros/322__DSC1148.jpg",
        "localSrc": "Locaciones_Por_Espacio/13_Caseta_Seguridad_y_Filtros/322__DSC1148.jpg",
        "clipName": "_DSC1148.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Vigilancia",
        "defaultShotType": "Hero",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 323,
        "file": "323__DSC1155.jpg",
        "src": "/catalogo/zinc-nacional/shots/13_Caseta_Seguridad_y_Filtros/323__DSC1155.jpg",
        "localSrc": "Locaciones_Por_Espacio/13_Caseta_Seguridad_y_Filtros/323__DSC1155.jpg",
        "clipName": "_DSC1155.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Vigilancia",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "EPP completo"
        ],
        "subArea": null
      }
    ]
  },
  {
    "index": 14,
    "id": "14_Vivero_Zinc_Nacional",
    "tierId": "planta_zn",
    "groupId": "cultura",
    "folder": "14_Vivero_Zinc_Nacional",
    "defaultTitle": "Vivero Zinc Nacional",
    "defaultBlock": "Medio Ambiente / Áreas Verdes",
    "isSisterCompany": false,
    "contextNote": null,
    "shotsNote": "Invernadero de malla sombra lleno de plantas, cuidado y entrega de especies, patio de macetas y retratos de jardinería.",
    "lightEpp": "Luz difusa natural muy favorecedora bajo la malla sombra del vivero; colores verdes y flores muy vivos.",
    "shots": [
      {
        "id": 324,
        "file": "324__DSC0740.jpg",
        "src": "/catalogo/zinc-nacional/shots/14_Vivero_Zinc_Nacional/324__DSC0740.jpg",
        "localSrc": "Locaciones_Por_Espacio/14_Vivero_Zinc_Nacional/324__DSC0740.jpg",
        "clipName": "_DSC0740.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Vivero",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Sustentabilidad / Agua",
          "Comunidad"
        ],
        "subArea": null
      },
      {
        "id": 325,
        "file": "325__DSC0756.jpg",
        "src": "/catalogo/zinc-nacional/shots/14_Vivero_Zinc_Nacional/325__DSC0756.jpg",
        "localSrc": "Locaciones_Por_Espacio/14_Vivero_Zinc_Nacional/325__DSC0756.jpg",
        "clipName": "_DSC0756.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Vivero",
        "defaultShotType": "Close-up",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Sustentabilidad / Agua",
          "Comunidad"
        ],
        "subArea": null
      },
      {
        "id": 326,
        "file": "326__DSC0787.jpg",
        "src": "/catalogo/zinc-nacional/shots/14_Vivero_Zinc_Nacional/326__DSC0787.jpg",
        "localSrc": "Locaciones_Por_Espacio/14_Vivero_Zinc_Nacional/326__DSC0787.jpg",
        "clipName": "_DSC0787.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Vivero",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Sustentabilidad / Agua",
          "Comunidad"
        ],
        "subArea": null
      },
      {
        "id": 327,
        "file": "327__DSC0795.jpg",
        "src": "/catalogo/zinc-nacional/shots/14_Vivero_Zinc_Nacional/327__DSC0795.jpg",
        "localSrc": "Locaciones_Por_Espacio/14_Vivero_Zinc_Nacional/327__DSC0795.jpg",
        "clipName": "_DSC0795.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Vivero",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Sustentabilidad / Agua",
          "Comunidad"
        ],
        "subArea": null
      },
      {
        "id": 328,
        "file": "328__DSC0822.jpg",
        "src": "/catalogo/zinc-nacional/shots/14_Vivero_Zinc_Nacional/328__DSC0822.jpg",
        "localSrc": "Locaciones_Por_Espacio/14_Vivero_Zinc_Nacional/328__DSC0822.jpg",
        "clipName": "_DSC0822.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Vivero",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Sustentabilidad / Agua",
          "Comunidad"
        ],
        "subArea": null
      },
      {
        "id": 329,
        "file": "329__DSC0850.jpg",
        "src": "/catalogo/zinc-nacional/shots/14_Vivero_Zinc_Nacional/329__DSC0850.jpg",
        "localSrc": "Locaciones_Por_Espacio/14_Vivero_Zinc_Nacional/329__DSC0850.jpg",
        "clipName": "_DSC0850.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Vivero",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Sustentabilidad / Agua",
          "Comunidad"
        ],
        "subArea": null
      },
      {
        "id": 330,
        "file": "330__DSC0888.jpg",
        "src": "/catalogo/zinc-nacional/shots/14_Vivero_Zinc_Nacional/330__DSC0888.jpg",
        "localSrc": "Locaciones_Por_Espacio/14_Vivero_Zinc_Nacional/330__DSC0888.jpg",
        "clipName": "_DSC0888.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Vivero",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Sustentabilidad / Agua",
          "Comunidad"
        ],
        "subArea": null
      },
      {
        "id": 331,
        "file": "331__DSC0922.jpg",
        "src": "/catalogo/zinc-nacional/shots/14_Vivero_Zinc_Nacional/331__DSC0922.jpg",
        "localSrc": "Locaciones_Por_Espacio/14_Vivero_Zinc_Nacional/331__DSC0922.jpg",
        "clipName": "_DSC0922.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 1\\Entregable\\Vivero",
        "defaultShotType": "Hero",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Sustentabilidad / Agua",
          "Comunidad"
        ],
        "subArea": null
      }
    ]
  },
  {
    "index": 15,
    "id": "15_Campos_Deportivos_y_Eventos",
    "tierId": "planta_zn",
    "groupId": "cultura",
    "folder": "15_Campos_Deportivos_y_Eventos",
    "defaultTitle": "Campos Deportivos y de Eventos Zinc Nacional",
    "defaultBlock": "Deporte / Eventos y Convivencia",
    "isSisterCompany": false,
    "contextNote": null,
    "shotsNote": "Partidos de fútbol (Club Delfines / Christmas Cup), actividades de Feria Mundialista, Posadas familiares y tomas aéreas del campo verde.",
    "lightEpp": "Exterior amplio con pasto y montaña de fondo; ideal en mañana o tarde para eventos deportivos, convivencia familiar y tomas con dron.",
    "shots": [
      {
        "id": 173,
        "file": "173_DJI_20261206123708_0535_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/15_Campos_Deportivos_y_Eventos/173_DJI_20261206123708_0535_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/15_Campos_Deportivos_y_Eventos/173_DJI_20261206123708_0535_D.jpg",
        "clipName": "DJI_20261206123708_0535_D.MP4",
        "durationSec": 15.2,
        "subfolder": "2026\\Proyectos\\Videos\\Recap Zinc Nacional 2026\\00_APERTURA",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Comunidad",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 332,
        "file": "332__DSC4471.jpg",
        "src": "/catalogo/zinc-nacional/shots/15_Campos_Deportivos_y_Eventos/332__DSC4471.jpg",
        "localSrc": "Locaciones_Por_Espacio/15_Campos_Deportivos_y_Eventos/332__DSC4471.jpg",
        "clipName": "_DSC4471.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 4\\Entregable\\Delfines",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Comunidad",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 333,
        "file": "333__DSC4617.jpg",
        "src": "/catalogo/zinc-nacional/shots/15_Campos_Deportivos_y_Eventos/333__DSC4617.jpg",
        "localSrc": "Locaciones_Por_Espacio/15_Campos_Deportivos_y_Eventos/333__DSC4617.jpg",
        "clipName": "_DSC4617.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 4\\Entregable\\Delfines",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Comunidad",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 334,
        "file": "334_C9607.jpg",
        "src": "/catalogo/zinc-nacional/shots/15_Campos_Deportivos_y_Eventos/334_C9607.jpg",
        "localSrc": "Locaciones_Por_Espacio/15_Campos_Deportivos_y_Eventos/334_C9607.jpg",
        "clipName": "C9607.MP4",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Eventos\\Christmas Cup 2026\\Seleccion_Editor\\03_FUTBOL_ACCION_Y_GOLES",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Comunidad",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 335,
        "file": "335_DJI_20261218143049_0015_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/15_Campos_Deportivos_y_Eventos/335_DJI_20261218143049_0015_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/15_Campos_Deportivos_y_Eventos/335_DJI_20261218143049_0015_D.jpg",
        "clipName": "DJI_20261218143049_0015_D.MP4",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Eventos\\Christmas Cup 2026\\FOOTAGE\\Drone",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Comunidad",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 336,
        "file": "336_DJI_20261218143732_0031_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/15_Campos_Deportivos_y_Eventos/336_DJI_20261218143732_0031_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/15_Campos_Deportivos_y_Eventos/336_DJI_20261218143732_0031_D.jpg",
        "clipName": "DJI_20261218143732_0031_D.MP4",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Eventos\\Christmas Cup 2026\\FOOTAGE\\Drone",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Comunidad",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 337,
        "file": "337__DSC0001.jpg",
        "src": "/catalogo/zinc-nacional/shots/15_Campos_Deportivos_y_Eventos/337__DSC0001.jpg",
        "localSrc": "Locaciones_Por_Espacio/15_Campos_Deportivos_y_Eventos/337__DSC0001.jpg",
        "clipName": "_DSC0001.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Eventos\\Feria Mundialista\\Fotos\\Fotos Feria Mundialista",
        "defaultShotType": "Hero",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Comunidad",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 338,
        "file": "338__DSC0015.jpg",
        "src": "/catalogo/zinc-nacional/shots/15_Campos_Deportivos_y_Eventos/338__DSC0015.jpg",
        "localSrc": "Locaciones_Por_Espacio/15_Campos_Deportivos_y_Eventos/338__DSC0015.jpg",
        "clipName": "_DSC0015.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Eventos\\Feria Mundialista\\Fotos\\Fotos Feria Mundialista",
        "defaultShotType": "Hero",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Comunidad",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 339,
        "file": "339__DSC0029.jpg",
        "src": "/catalogo/zinc-nacional/shots/15_Campos_Deportivos_y_Eventos/339__DSC0029.jpg",
        "localSrc": "Locaciones_Por_Espacio/15_Campos_Deportivos_y_Eventos/339__DSC0029.jpg",
        "clipName": "_DSC0029.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Eventos\\Feria Mundialista\\Fotos\\Fotos Feria Mundialista",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Comunidad",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 340,
        "file": "340_DJI_20260609123649_0118_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/15_Campos_Deportivos_y_Eventos/340_DJI_20260609123649_0118_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/15_Campos_Deportivos_y_Eventos/340_DJI_20260609123649_0118_D.jpg",
        "clipName": "DJI_20260609123649_0118_D.MP4",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Eventos\\Feria Mundialista\\Drone",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Comunidad",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 341,
        "file": "341_DJI_20251207132955_0001_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/15_Campos_Deportivos_y_Eventos/341_DJI_20251207132955_0001_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/15_Campos_Deportivos_y_Eventos/341_DJI_20251207132955_0001_D.jpg",
        "clipName": "DJI_20251207132955_0001_D.MP4",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2025\\Coberturas\\Posada familiar domingo 07-12-25\\Footage Posada Zinc Nacional\\Drone",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Comunidad",
          "Montaña / Cielo"
        ],
        "subArea": null
      }
    ]
  },
  {
    "index": 16,
    "id": "16_Tomas_Aereas_Planta_Drone",
    "tierId": "planta_zn",
    "groupId": "cultura",
    "folder": "16_Tomas_Aereas_Planta_Drone",
    "defaultTitle": "Tomas Aéreas de la Planta (Dron)",
    "defaultBlock": "Establecimiento / Escala Industrial",
    "isSisterCompany": false,
    "contextNote": null,
    "shotsNote": "Panorámicas de toda la planta industrial con Cerro de la Silla de fondo, cenitales de naves y silos blancos, torres Waelz y atardeceres dorados con DJI Air 3S.",
    "lightEpp": "Solicitar permiso de vuelo interno en planta con anticipación; las horas doradas (amanecer/atardecer) dan el mayor impacto cinematográfico.",
    "shots": [
      {
        "id": 342,
        "file": "342_DJI_20260609163853_0145_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/16_Tomas_Aereas_Planta_Drone/342_DJI_20260609163853_0145_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/16_Tomas_Aereas_Planta_Drone/342_DJI_20260609163853_0145_D.jpg",
        "clipName": "DJI_20260609163853_0145_D.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 4\\Entregable\\Drone",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Maquinaria",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 343,
        "file": "343_DJI_20260609164518_0155_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/16_Tomas_Aereas_Planta_Drone/343_DJI_20260609164518_0155_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/16_Tomas_Aereas_Planta_Drone/343_DJI_20260609164518_0155_D.jpg",
        "clipName": "DJI_20260609164518_0155_D.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 4\\Entregable\\Drone",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Maquinaria",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 344,
        "file": "344_DJI_20260609164742_0159_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/16_Tomas_Aereas_Planta_Drone/344_DJI_20260609164742_0159_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/16_Tomas_Aereas_Planta_Drone/344_DJI_20260609164742_0159_D.jpg",
        "clipName": "DJI_20260609164742_0159_D.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 4\\Entregable\\Drone",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 345,
        "file": "345_DJI_20260626124952_0187_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/16_Tomas_Aereas_Planta_Drone/345_DJI_20260626124952_0187_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/16_Tomas_Aereas_Planta_Drone/345_DJI_20260626124952_0187_D.jpg",
        "clipName": "DJI_20260626124952_0187_D.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 4\\Entregable\\Drone",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Maquinaria",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 346,
        "file": "346_DJI_20260626125327_0202_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/16_Tomas_Aereas_Planta_Drone/346_DJI_20260626125327_0202_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/16_Tomas_Aereas_Planta_Drone/346_DJI_20260626125327_0202_D.jpg",
        "clipName": "DJI_20260626125327_0202_D.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 4\\Entregable\\Drone",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Maquinaria",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 347,
        "file": "347_DJI_20260626125523_0211_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/16_Tomas_Aereas_Planta_Drone/347_DJI_20260626125523_0211_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/16_Tomas_Aereas_Planta_Drone/347_DJI_20260626125523_0211_D.jpg",
        "clipName": "DJI_20260626125523_0211_D.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 4\\Entregable\\Drone",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Maquinaria",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 348,
        "file": "348_DJI_20260626125851_0224_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/16_Tomas_Aereas_Planta_Drone/348_DJI_20260626125851_0224_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/16_Tomas_Aereas_Planta_Drone/348_DJI_20260626125851_0224_D.jpg",
        "clipName": "DJI_20260626125851_0224_D.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 4\\Entregable\\Drone",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Maquinaria",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 349,
        "file": "349_DJI_20260626131233_0239_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/16_Tomas_Aereas_Planta_Drone/349_DJI_20260626131233_0239_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/16_Tomas_Aereas_Planta_Drone/349_DJI_20260626131233_0239_D.jpg",
        "clipName": "DJI_20260626131233_0239_D.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 4\\Entregable\\Drone",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Maquinaria",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 350,
        "file": "350_DJI_20260626132053_0247_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/16_Tomas_Aereas_Planta_Drone/350_DJI_20260626132053_0247_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/16_Tomas_Aereas_Planta_Drone/350_DJI_20260626132053_0247_D.jpg",
        "clipName": "DJI_20260626132053_0247_D.jpg",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2026\\Proyectos\\Sesión de Stock\\Día 4\\Entregable\\Drone",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Maquinaria",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 351,
        "file": "351_DJI_20251113164743_0001_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/16_Tomas_Aereas_Planta_Drone/351_DJI_20251113164743_0001_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/16_Tomas_Aereas_Planta_Drone/351_DJI_20251113164743_0001_D.jpg",
        "clipName": "DJI_20251113164743_0001_D.MP4",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 1\\Día 1 Drone",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Maquinaria",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 352,
        "file": "352_DJI_20251113165214_0002_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/16_Tomas_Aereas_Planta_Drone/352_DJI_20251113165214_0002_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/16_Tomas_Aereas_Planta_Drone/352_DJI_20251113165214_0002_D.jpg",
        "clipName": "DJI_20251113165214_0002_D.MP4",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 1\\Día 1 Drone",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Cálida / horno",
        "tags": [
          "Maquinaria",
          "Montaña / Cielo"
        ],
        "subArea": null
      },
      {
        "id": 353,
        "file": "353_DJI_20251113165539_0006_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/16_Tomas_Aereas_Planta_Drone/353_DJI_20251113165539_0006_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/16_Tomas_Aereas_Planta_Drone/353_DJI_20251113165539_0006_D.jpg",
        "clipName": "DJI_20251113165539_0006_D.MP4",
        "durationSec": 0,
        "subfolder": "D:\\MANGO\\PROJECTS\\Zinc Nacional\\2025\\Videos\\Producción audiovisual\\Un Compromiso de Transformación\\Footage\\Filmaciones\\Dia 1\\Día 1 Drone",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Maquinaria",
          "Montaña / Cielo"
        ],
        "subArea": null
      }
    ]
  },
  {
    "index": 17,
    "id": "17_Tomas_Extras_Brigadistas",
    "tierId": "planta_zn",
    "groupId": "cultura",
    "folder": "17_Tomas_Extras_Brigadistas",
    "defaultTitle": "Tomas Extras — Prácticas de Brigadistas (Evento Anual)",
    "defaultBlock": "Seguridad / Material Especial",
    "isSisterCompany": false,
    "contextNote": null,
    "shotsNote": "Simulacros y prácticas anuales de brigada contra incendios con equipo completo y mangueras de alta presión.",
    "lightEpp": "Actividad especial anual (no representa el uso cotidiano del campo deportivo); útil como material de respaldo de seguridad industrial.",
    "shots": [
      {
        "id": 183,
        "file": "183_C6516.jpg",
        "src": "/catalogo/zinc-nacional/shots/17_Tomas_Extras_Brigadistas/183_C6516.jpg",
        "localSrc": "Locaciones_Por_Espacio/17_Tomas_Extras_Brigadistas/183_C6516.jpg",
        "clipName": "C6516.MP4",
        "durationSec": 8.5,
        "subfolder": "2026\\Proyectos\\Eventos\\Rally de Brigadistas\\Videos\\FX3",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 190,
        "file": "190_C6534.jpg",
        "src": "/catalogo/zinc-nacional/shots/17_Tomas_Extras_Brigadistas/190_C6534.jpg",
        "localSrc": "Locaciones_Por_Espacio/17_Tomas_Extras_Brigadistas/190_C6534.jpg",
        "clipName": "C6534.MP4",
        "durationSec": 5.0,
        "subfolder": "2026\\Proyectos\\Eventos\\Rally de Brigadistas\\Videos\\FX3",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 193,
        "file": "193_C6542.jpg",
        "src": "/catalogo/zinc-nacional/shots/17_Tomas_Extras_Brigadistas/193_C6542.jpg",
        "localSrc": "Locaciones_Por_Espacio/17_Tomas_Extras_Brigadistas/193_C6542.jpg",
        "clipName": "C6542.MP4",
        "durationSec": 7.0,
        "subfolder": "2026\\Proyectos\\Eventos\\Rally de Brigadistas\\Videos\\FX3",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 194,
        "file": "194_C6544.jpg",
        "src": "/catalogo/zinc-nacional/shots/17_Tomas_Extras_Brigadistas/194_C6544.jpg",
        "localSrc": "Locaciones_Por_Espacio/17_Tomas_Extras_Brigadistas/194_C6544.jpg",
        "clipName": "C6544.MP4",
        "durationSec": 4.0,
        "subfolder": "2026\\Proyectos\\Eventos\\Rally de Brigadistas\\Videos\\FX3",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "EPP completo"
        ],
        "subArea": null
      },
      {
        "id": 195,
        "file": "195_C6546.jpg",
        "src": "/catalogo/zinc-nacional/shots/17_Tomas_Extras_Brigadistas/195_C6546.jpg",
        "localSrc": "Locaciones_Por_Espacio/17_Tomas_Extras_Brigadistas/195_C6546.jpg",
        "clipName": "C6546.MP4",
        "durationSec": 4.5,
        "subfolder": "2026\\Proyectos\\Eventos\\Rally de Brigadistas\\Videos\\FX3",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "EPP completo"
        ],
        "subArea": null
      }
    ]
  },
  {
    "index": 18,
    "id": "18_Planta_Cartoncillo_y_Clarificador",
    "tierId": "empresa_hermana",
    "groupId": "hermana_cartoncillo",
    "folder": "18_Planta_Cartoncillo_y_Clarificador",
    "defaultTitle": "Planta de Cartoncillo — Nave Papelera, Control y Planta de Tratamiento de Agua",
    "defaultBlock": "Empresa Hermana · Economía Circular y Agua",
    "isSisterCompany": true,
    "contextNote": "Planta hermana de Zinc Nacional (instalación separada). Incluye internamente la Planta de Tratamiento de Agua / Clarificador (tomas #137–#139 en exterior).",
    "shotsNote": "Nave de cartoncillo con rodillos gigantes y pasarelas amarillas, cuarto de control SCADA y recorrido exterior sobre el clarificador de agua con montañas de fondo.",
    "lightEpp": "Coordinar acceso por separado como planta hermana. Interior amplio con luz lateral de ventanales altos; exterior limpio en clarificador con cerro de fondo.",
    "shots": [
      {
        "id": 127,
        "file": "127_C6957.jpg",
        "src": "/catalogo/zinc-nacional/shots/18_Planta_Cartoncillo_y_Clarificador/127_C6957.jpg",
        "localSrc": "Locaciones_Por_Espacio/18_Planta_Cartoncillo_y_Clarificador/127_C6957.jpg",
        "clipName": "C6957.MP4",
        "durationSec": 9.0,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Cartoncillo",
        "defaultShotType": "OTS",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Proceso",
          "Apta entrevistas",
          "Empresa Hermana"
        ],
        "subArea": null
      },
      {
        "id": 129,
        "file": "129_C6965.jpg",
        "src": "/catalogo/zinc-nacional/shots/18_Planta_Cartoncillo_y_Clarificador/129_C6965.jpg",
        "localSrc": "Locaciones_Por_Espacio/18_Planta_Cartoncillo_y_Clarificador/129_C6965.jpg",
        "clipName": "C6965.MP4",
        "durationSec": 8.0,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Cartoncillo",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz controlada",
        "tags": [
          "Colaboradores",
          "Apta entrevistas",
          "Empresa Hermana"
        ],
        "subArea": null
      },
      {
        "id": 132,
        "file": "132_C6974.jpg",
        "src": "/catalogo/zinc-nacional/shots/18_Planta_Cartoncillo_y_Clarificador/132_C6974.jpg",
        "localSrc": "Locaciones_Por_Espacio/18_Planta_Cartoncillo_y_Clarificador/132_C6974.jpg",
        "clipName": "C6974.MP4",
        "durationSec": 8.0,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Cartoncillo",
        "defaultShotType": "Hero",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Sustentabilidad / Agua",
          "EPP completo",
          "Empresa Hermana"
        ],
        "subArea": null
      },
      {
        "id": 133,
        "file": "133_C6979.jpg",
        "src": "/catalogo/zinc-nacional/shots/18_Planta_Cartoncillo_y_Clarificador/133_C6979.jpg",
        "localSrc": "Locaciones_Por_Espacio/18_Planta_Cartoncillo_y_Clarificador/133_C6979.jpg",
        "clipName": "C6979.MP4",
        "durationSec": 13.0,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Cartoncillo",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Sustentabilidad / Agua",
          "EPP completo",
          "Empresa Hermana"
        ],
        "subArea": null
      },
      {
        "id": 134,
        "file": "134_C6986.jpg",
        "src": "/catalogo/zinc-nacional/shots/18_Planta_Cartoncillo_y_Clarificador/134_C6986.jpg",
        "localSrc": "Locaciones_Por_Espacio/18_Planta_Cartoncillo_y_Clarificador/134_C6986.jpg",
        "clipName": "C6986.MP4",
        "durationSec": 6.5,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Cartoncillo",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Sustentabilidad / Agua",
          "EPP completo",
          "Empresa Hermana"
        ],
        "subArea": null
      },
      {
        "id": 135,
        "file": "135_C6991.jpg",
        "src": "/catalogo/zinc-nacional/shots/18_Planta_Cartoncillo_y_Clarificador/135_C6991.jpg",
        "localSrc": "Locaciones_Por_Espacio/18_Planta_Cartoncillo_y_Clarificador/135_C6991.jpg",
        "clipName": "C6991.MP4",
        "durationSec": 10.0,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Cartoncillo",
        "defaultShotType": "Ubicación",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Sustentabilidad / Agua",
          "EPP completo",
          "Empresa Hermana"
        ],
        "subArea": null
      },
      {
        "id": 136,
        "file": "136_C6993.jpg",
        "src": "/catalogo/zinc-nacional/shots/18_Planta_Cartoncillo_y_Clarificador/136_C6993.jpg",
        "localSrc": "Locaciones_Por_Espacio/18_Planta_Cartoncillo_y_Clarificador/136_C6993.jpg",
        "clipName": "C6993.MP4",
        "durationSec": 9.5,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Cartoncillo",
        "defaultShotType": "General",
        "environment": "Interior",
        "lighting": "Luz industrial",
        "tags": [
          "Colaboradores",
          "Maquinaria",
          "Proceso",
          "Sustentabilidad / Agua",
          "EPP completo",
          "Empresa Hermana"
        ],
        "subArea": null
      },
      {
        "id": 137,
        "file": "137_C6998.jpg",
        "src": "/catalogo/zinc-nacional/shots/18_Planta_Cartoncillo_y_Clarificador/137_C6998.jpg",
        "localSrc": "Locaciones_Por_Espacio/18_Planta_Cartoncillo_y_Clarificador/137_C6998.jpg",
        "clipName": "C6998.MP4",
        "durationSec": 35.5,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Cartoncillo",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Sustentabilidad / Agua",
          "Montaña / Cielo",
          "EPP completo",
          "Empresa Hermana"
        ],
        "subArea": "Planta de Tratamiento de Agua / Clarificador"
      },
      {
        "id": 138,
        "file": "138_C7000.jpg",
        "src": "/catalogo/zinc-nacional/shots/18_Planta_Cartoncillo_y_Clarificador/138_C7000.jpg",
        "localSrc": "Locaciones_Por_Espacio/18_Planta_Cartoncillo_y_Clarificador/138_C7000.jpg",
        "clipName": "C7000.MP4",
        "durationSec": 7.0,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Cartoncillo",
        "defaultShotType": "Hero",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Sustentabilidad / Agua",
          "Montaña / Cielo",
          "EPP completo",
          "Empresa Hermana"
        ],
        "subArea": "Planta de Tratamiento de Agua / Clarificador"
      },
      {
        "id": 139,
        "file": "139_C7004.jpg",
        "src": "/catalogo/zinc-nacional/shots/18_Planta_Cartoncillo_y_Clarificador/139_C7004.jpg",
        "localSrc": "Locaciones_Por_Espacio/18_Planta_Cartoncillo_y_Clarificador/139_C7004.jpg",
        "clipName": "C7004.MP4",
        "durationSec": 8.5,
        "subfolder": "2026\\Proyectos\\Homenaje a la lealtad\\Filmaciones\\FX3\\Cartoncillo",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Colaboradores",
          "Sustentabilidad / Agua",
          "Montaña / Cielo",
          "EPP completo",
          "Empresa Hermana"
        ],
        "subArea": "Planta de Tratamiento de Agua / Clarificador"
      }
    ]
  },
  {
    "index": 19,
    "id": "19_Locaciones_Externas_Escuelas_y_Parque",
    "tierId": "externas",
    "groupId": "externas_comunidad",
    "folder": "19_Locaciones_Externas_Escuelas_y_Parque",
    "defaultTitle": "Escuelas ('Apoyando la Educación') y Parque Comunitario",
    "defaultBlock": "Locación Externa · Comunidad y Vecinos",
    "isSisterCompany": false,
    "contextNote": "Espacios externos fuera de la planta donde Zinc Nacional realiza programas de apoyo a vecinos y escuelas.",
    "shotsNote": "Escuelas ('Apoyando la Educación') a nivel de piso y con dron, mantenimiento de parque comunitario y convivencia vecinal.",
    "lightEpp": "Exteriores comunitarios fuera de planta; coordinar permisos escolares y luz de mañana/tarde para calidez humana.",
    "shots": [
      {
        "id": 91,
        "file": "091_ZINC NACIONAL.jpg",
        "src": "/catalogo/zinc-nacional/shots/19_Locaciones_Externas_Escuelas_y_Parque/091_ZINC NACIONAL.jpg",
        "localSrc": "Locaciones_Por_Espacio/19_Locaciones_Externas_Escuelas_y_Parque/091_ZINC NACIONAL.jpg",
        "clipName": "ZINC NACIONAL.mp4",
        "durationSec": 45.6,
        "subfolder": "2025\\Videos\\Redes Sociales\\Parque\\Preview",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Comunidad",
          "Locación Externa"
        ],
        "subArea": null
      },
      {
        "id": 95,
        "file": "095_Parque - 14.jpg",
        "src": "/catalogo/zinc-nacional/shots/19_Locaciones_Externas_Escuelas_y_Parque/095_Parque - 14.jpg",
        "localSrc": "Locaciones_Por_Espacio/19_Locaciones_Externas_Escuelas_y_Parque/095_Parque - 14.jpg",
        "clipName": "Parque - 14.MOV",
        "durationSec": 9.9,
        "subfolder": "2025\\Videos\\Redes Sociales\\Parque\\Recursos\\Videos",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Comunidad",
          "Locación Externa"
        ],
        "subArea": null
      },
      {
        "id": 96,
        "file": "096_Parque - 15.jpg",
        "src": "/catalogo/zinc-nacional/shots/19_Locaciones_Externas_Escuelas_y_Parque/096_Parque - 15.jpg",
        "localSrc": "Locaciones_Por_Espacio/19_Locaciones_Externas_Escuelas_y_Parque/096_Parque - 15.jpg",
        "clipName": "Parque - 15.MOV",
        "durationSec": 4.5,
        "subfolder": "2025\\Videos\\Redes Sociales\\Parque\\Recursos\\Videos",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Comunidad",
          "Locación Externa"
        ],
        "subArea": null
      },
      {
        "id": 107,
        "file": "107_Parque - 28.jpg",
        "src": "/catalogo/zinc-nacional/shots/19_Locaciones_Externas_Escuelas_y_Parque/107_Parque - 28.jpg",
        "localSrc": "Locaciones_Por_Espacio/19_Locaciones_Externas_Escuelas_y_Parque/107_Parque - 28.jpg",
        "clipName": "Parque - 28.MOV",
        "durationSec": 4.1,
        "subfolder": "2025\\Videos\\Redes Sociales\\Parque\\Recursos\\Videos",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Comunidad",
          "Locación Externa"
        ],
        "subArea": null
      },
      {
        "id": 166,
        "file": "166_04_EntregaPlantas_C4912.jpg",
        "src": "/catalogo/zinc-nacional/shots/19_Locaciones_Externas_Escuelas_y_Parque/166_04_EntregaPlantas_C4912.jpg",
        "localSrc": "Locaciones_Por_Espacio/19_Locaciones_Externas_Escuelas_y_Parque/166_04_EntregaPlantas_C4912.jpg",
        "clipName": "04_EntregaPlantas_C4912.MP4",
        "durationSec": 3.5,
        "subfolder": "2026\\Proyectos\\Videos\\Recap Zinc Nacional 2026\\00_APERTURA",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Comunidad",
          "Locación Externa"
        ],
        "subArea": null
      },
      {
        "id": 167,
        "file": "167_C3919.jpg",
        "src": "/catalogo/zinc-nacional/shots/19_Locaciones_Externas_Escuelas_y_Parque/167_C3919.jpg",
        "localSrc": "Locaciones_Por_Espacio/19_Locaciones_Externas_Escuelas_y_Parque/167_C3919.jpg",
        "clipName": "C3919.MP4",
        "durationSec": 20.0,
        "subfolder": "2026\\Proyectos\\Videos\\Recap Zinc Nacional 2026\\00_APERTURA",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Comunidad",
          "Locación Externa"
        ],
        "subArea": null
      },
      {
        "id": 170,
        "file": "170_C5517.jpg",
        "src": "/catalogo/zinc-nacional/shots/19_Locaciones_Externas_Escuelas_y_Parque/170_C5517.jpg",
        "localSrc": "Locaciones_Por_Espacio/19_Locaciones_Externas_Escuelas_y_Parque/170_C5517.jpg",
        "clipName": "C5517.MP4",
        "durationSec": 22.0,
        "subfolder": "2026\\Proyectos\\Videos\\Recap Zinc Nacional 2026\\00_APERTURA",
        "defaultShotType": "Ubicación",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Comunidad",
          "Locación Externa"
        ],
        "subArea": null
      },
      {
        "id": 171,
        "file": "171_DJI_20260527092250_0087_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/19_Locaciones_Externas_Escuelas_y_Parque/171_DJI_20260527092250_0087_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/19_Locaciones_Externas_Escuelas_y_Parque/171_DJI_20260527092250_0087_D.jpg",
        "clipName": "DJI_20260527092250_0087_D.MP4",
        "durationSec": 17.1,
        "subfolder": "2026\\Proyectos\\Videos\\Recap Zinc Nacional 2026\\00_APERTURA",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Comunidad",
          "Locación Externa"
        ],
        "subArea": null
      },
      {
        "id": 172,
        "file": "172_DJI_20260719084811_0007_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/19_Locaciones_Externas_Escuelas_y_Parque/172_DJI_20260719084811_0007_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/19_Locaciones_Externas_Escuelas_y_Parque/172_DJI_20260719084811_0007_D.jpg",
        "clipName": "DJI_20260719084811_0007_D.MP4",
        "durationSec": 12.0,
        "subfolder": "2026\\Proyectos\\Videos\\Recap Zinc Nacional 2026\\00_APERTURA",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Comunidad",
          "Locación Externa"
        ],
        "subArea": null
      },
      {
        "id": 220,
        "file": "220_DJI_20260527092404_0090_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/19_Locaciones_Externas_Escuelas_y_Parque/220_DJI_20260527092404_0090_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/19_Locaciones_Externas_Escuelas_y_Parque/220_DJI_20260527092404_0090_D.jpg",
        "clipName": "DJI_20260527092404_0090_D.MP4",
        "durationSec": 9.9,
        "subfolder": "2026\\Proyectos\\Eventos\\Entrega de Plantas\\Grabaciones\\Drone",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Comunidad",
          "Locación Externa"
        ],
        "subArea": null
      },
      {
        "id": 221,
        "file": "221_DJI_20260527092734_0100_D.jpg",
        "src": "/catalogo/zinc-nacional/shots/19_Locaciones_Externas_Escuelas_y_Parque/221_DJI_20260527092734_0100_D.jpg",
        "localSrc": "Locaciones_Por_Espacio/19_Locaciones_Externas_Escuelas_y_Parque/221_DJI_20260527092734_0100_D.jpg",
        "clipName": "DJI_20260527092734_0100_D.MP4",
        "durationSec": 9.4,
        "subfolder": "2026\\Proyectos\\Eventos\\Entrega de Plantas\\Grabaciones\\Drone",
        "defaultShotType": "Aérea",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Comunidad",
          "Locación Externa"
        ],
        "subArea": null
      },
      {
        "id": 226,
        "file": "226_C4720.jpg",
        "src": "/catalogo/zinc-nacional/shots/19_Locaciones_Externas_Escuelas_y_Parque/226_C4720.jpg",
        "localSrc": "Locaciones_Por_Espacio/19_Locaciones_Externas_Escuelas_y_Parque/226_C4720.jpg",
        "clipName": "C4720.MP4",
        "durationSec": 8.5,
        "subfolder": "2026\\Proyectos\\Eventos\\Entrega de Plantas\\Grabaciones\\Día 1\\Videos",
        "defaultShotType": "General",
        "environment": "Exterior",
        "lighting": "Luz natural",
        "tags": [
          "Comunidad",
          "Locación Externa"
        ],
        "subArea": null
      }
    ]
  }
];
