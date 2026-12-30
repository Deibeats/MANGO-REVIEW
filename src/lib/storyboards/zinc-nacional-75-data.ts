import { ZINC_CATALOG_LOCATIONS } from '@/lib/catalogs/zinc-nacional-data';

export type VisualRole =
  | 'Entrevista'
  | 'Aérea / Dron'
  | 'Operación / Planta'
  | 'Comunidad / Entorno'
  | 'Recurso / Stock';

export type SceneThemeId = 'amber' | 'coral' | 'sky' | 'emerald' | 'violet' | 'gold';

export type MessagePillar =
  | 'Líder global en zinc'
  | 'Óxido y sulfato de zinc'
  | 'Diversas industrias'
  | 'Enfoque al cliente'
  | 'Comunidad y entorno'
  | 'Normativa y autoridades'
  | 'Sustentabilidad'
  | 'Legado 75 años y gente'
  | 'Vida diaria';

export const MESSAGE_PILLARS: MessagePillar[] = [
  'Líder global en zinc',
  'Óxido y sulfato de zinc',
  'Diversas industrias',
  'Enfoque al cliente',
  'Comunidad y entorno',
  'Normativa y autoridades',
  'Sustentabilidad',
  'Legado 75 años y gente',
  'Vida diaria',
];

export interface ShotVisualOption {
  id: string;
  label: string;
  src: string;
  isConcept?: boolean;
  catalogId?: number;
  /** Exact key `${loc.id}:${shot.id}` matching ClientLocationCatalog for shared "No usar" sync */
  catalogShotKey?: string;
}

export interface StoryboardShot {
  id: string; // T01..T26
  sceneId: string; // ESC01..ESC06
  timecode: string;
  durationSec: number;
  title: string;
  scriptLine: string;
  /** Optional phrase splits aligned with multi-plano sequence [Plano 1, Plano 2, ...] */
  scriptBeats?: string[];
  /** Optional default multi-plano sequence (2-3 option IDs in playback order) */
  defaultSequenceIds?: string[];
  locationName: string;
  /** Section anchor inside /catalogo/zinc-nacional#<catalogSectionId> */
  catalogSectionId?: string;
  options: ShotVisualOption[];
  visualAction: string;
  defaultEditorNote: string;
  visualRole: VisualRole;
}

export interface StoryboardScene {
  id: string; // ESC01..ESC06
  number: string; // Escena 01..06
  chapterName: string; // Unique identity title per scene
  theme: SceneThemeId;
  shotsRange: string; // T01 – T04
  timeRange: string;
  durationLabel: string;
  speaker: 'Voz en Off' | 'Entrevista 1' | 'Entrevista 2' | 'Cierre · 3 Colaboradores';
  speakerSubtitle: string;
  narrativeGoal: string;
  exactScript: string;
  sceneObservations: string;
  messagePillars: MessagePillar[];
}

export interface ShootDaySlot {
  time: string;
  zone: string;
  shots: string[];
  focus: string;
  coordinationNote: string;
}

export interface ShootDayPlan {
  day: string;
  isBufferDay?: boolean;
  title: string;
  subtitle: string;
  slots: ShootDaySlot[];
}

export interface ValidationItem {
  id: string;
  priority: 'Alta' | 'Media';
  topic: string;
  detail: string;
  affectsShots: string;
}

export interface PrepGuideSection {
  id: string;
  title: string;
  subtitle: string;
  items: string[];
}

// Fast lookup of every verified real shot from the Zinc Nacional catalog
const ZINC_SHOT_BY_ID: Record<number, { src: string; clipName: string; locId: string }> = {};
for (const loc of ZINC_CATALOG_LOCATIONS) {
  for (const s of loc.shots) {
    ZINC_SHOT_BY_ID[s.id] = { src: s.src, clipName: s.clipName, locId: loc.id };
  }
}

function catOpt(catalogId: number, shortDesc: string): ShotVisualOption {
  const found = ZINC_SHOT_BY_ID[catalogId];
  return {
    id: `cat-${catalogId}`,
    label: `#${catalogId} · ${shortDesc}`,
    src: found?.src || '',
    isConcept: false,
    catalogId,
    catalogShotKey: found ? `${found.locId}:${catalogId}` : undefined,
  };
}

function conceptOpt(id: string, filename: string, shortDesc: string): ShotVisualOption {
  return {
    id,
    label: shortDesc,
    src: `/storyboard/zinc-nacional-75/${filename}`,
    isConcept: true,
  };
}

export const STORYBOARD_META = {
  slug: 'zinc-nacional-75',
  /** Incrementar +0.1 cada vez que David envíe una ronda de ajustes */
  appVersion: 'v2.1',
  kickerLabel: 'Escaleta y Storyboard Visual',
  heroMainTitle: '75 Años Zinc Nacional',
  heroSubtitle: 'Video Institucional Conmemorativo',
  proposalName: 'Propuesta B v1.2 Aprobada',
  privacyNotice:
    'Plataforma y contenido de carácter estrictamente privado y confidencial para uso exclusivo de MANGOAMARGO y Zinc Nacional. Queda prohibida su reproducción, difusión o distribución total o parcial a terceros sin autorización previa.',
  clientName: 'Zinc Nacional',
  agencyName: 'MANGOAMARGO',
  synopsisTitle: 'Sinopsis',
  synopsisBody:
    'Video institucional conmemorativo bajo el arquetipo de Héroe Cuidador: una voz en off cálida y segura conversa con colaboradores reales que reciben y completan cada idea desde planta, laboratorio y comunidad. Las fotografías del catálogo funcionan como referencia visual de encuadre y locación para el rodaje, complementadas con conceptos visuales para entrevistas y cierres.',
  balanceLabel: '65% VO · 35% Equipo',
  balanceSublabel: '162 palabras VO · 87 Equipo',
  estimatedDuration: '2:00 min',
  formatLabel: '16:9 4K · 4–5 Días Rodaje',
  catalogHref: '/catalogo/zinc-nacional',
  clientLogo: '/catalogo/zinc-nacional/brand/zinc-nacional-white.png',
  agencyLogo: '/brand/wordmark-2.svg',
  dateLabel: 'Diciembre 2026',
};

export const PREP_GUIDE_SECTIONS: PrepGuideSection[] = [
  {
    id: 'coordinacion',
    title: '1. Permisos, jefaturas y disposición del equipo',
    subtitle: 'Coordinación previa para agilizar el rodaje sin frenar la operación.',
    items: [
      'Confirmar con anticipación el **visto bueno de gerentes y jefes directos** de cada área para que el personal participante esté disponible en su horario asignado.',
      'Concientizar previamente a las personas que saldrán a cuadro de que, por estándares de luz y encuadre, **las tomas pueden repetirse las veces necesarias** hasta lograr el mejor resultado.',
      'Designar un **enlace interno de planta** que acompañe los traslados entre áreas y agilice accesos de seguridad.',
    ],
  },
  {
    id: 'uniforme_epp',
    title: '2. Uniformes, logotipo vigente y EPP en estado nuevo',
    subtitle: 'En video 4K cada detalle de vestimenta e imagen corporativa resalta de inmediato.',
    items: [
      '**Logotipo oficial vigente únicamente:** verificar que ningún casco, camisola, chaleco, vehículo o letrero en cuadro muestre el logotipo antiguo de Zinc Nacional (solo la imagen actual).',
      '**Se recomienda ampliamente a la empresa proporcionar juegos nuevos de uniforme y EPP exclusivos para el rodaje**, asegurando que todo el personal salga reluciente.',
      '**Armonía de color y tallas:** revisar que la camisola de manga larga y el pantalón sean de la talla adecuada y del **mismo tono y desgaste** (evitar mezclar mezclilla nueva con prendas deslavadas o rotas).',
      '**EPP completo e impecable:** casco limpio sin calcomanías ajenas ni raspones severos, lentes de seguridad claros y sin rayones, guantes nuevos, botas de seguridad limpias y mascarilla o respirador en excelente estado.',
      '**Accesorios y detalles:** cinturón y calzado limpios y en buen estado; definir previamente la política a cámara sobre **relojes, pulseras y tatuajes visibles** (ocultar o mantener de manera uniforme).',
    ],
  },
  {
    id: 'imagen_personal',
    title: '3. Imagen personal de colaboradores a cuadro',
    subtitle: 'Presentación cuidada y alineada a las políticas internas.',
    items: [
      'Personal **bien peinado y aseado** el día de la grabación.',
      'Respetar la política interna de vello facial en planta (**sin barba**; en caso de portar bigote permitido, llevarlo **bien delineado y aseado**).',
      'Para entrevistas o perfiles en oficinas sin uniforme operativo, elegir **prendas lisas en tonos neutros o institucionales** (evitar rayas muy finas, estampados llamativos o marcas externas visibles).',
    ],
  },
  {
    id: 'instalaciones',
    title: '4. Estado estético de instalaciones y áreas verdes',
    subtitle: 'Un entorno limpio y cuidado proyecta orden, orgullo y profesionalismo.',
    items: [
      '**Áreas muy limpias y despejadas**, sin basura, materiales fuera de lugar ni vehículos ajenos estacionados en el fondo.',
      'Verificar **pintura en muy buen estado**, **sin focos fundidos** y **sin grietas notorias** en paredes, pisos o vialidades.',
      'Asegurar que las **áreas verdes, vialidades arboladas y el vivero** estén podados, regados y en óptimo estado estético.',
      'Confirmar que cualquier **logotipo, lona o señalética** visible en cuadro corresponda a la identidad vigente y esté en excelente estado.',
    ],
  },
  {
    id: 'entrevistas_horarios',
    title: '5. Condiciones de entrevistas y horarios óptimos de luz',
    subtitle: 'Clave para obtener audio limpio y fotografía cinematográfica.',
    items: [
      '**Espacios de entrevista:** reservar lugares **silenciosos, cómodos y sin interrupciones**, evitando tránsito constante o ruido fuerte de maquinaria durante la grabación de voz.',
      '**Horarios de luz natural:** priorizar **mañana temprana (7:00–10:00 am)** y **tarde (3:30–6:00 pm)**; **evitar el mediodía (11:30 am – 2:30 pm)** cuando el sol cenital genera sombras duras en rostros y exteriores.',
      '**Vuelos de dron:** tramitar permisos con anticipación y aprovechar ventanas de amanecer o atardecer con cielo limpio.',
    ],
  },
];

export const STORYBOARD_SCENES: StoryboardScene[] = [
  {
    id: 'ESC01',
    number: 'Escena 01',
    chapterName: 'Amanecer y Evolución Continua',
    theme: 'amber',
    shotsRange: 'T01 – T04',
    timeRange: '0:00 – 0:20',
    durationLabel: '20 seg',
    speaker: 'Voz en Off',
    speakerSubtitle: 'Intro — Voz en Off Conversacional',
    narrativeGoal:
      'Establecer escala industrial, calidez humana y sentido de evolución continua desde el primer cuadro.',
    exactScript:
      '«El trabajo bien hecho siempre trasciende. Cuando el propósito de cada día es alcanzar la excelencia y proteger el entorno que nos rodea, cada esfuerzo se convierte en evolución continua. No llegamos hasta aquí trabajando igual que ayer...»',
    sceneObservations:
      'Tramitar permiso interno de vuelo de dron en hora dorada; asegurar uniformes nuevos, logo vigente y EPP térmico completo en hornos respetando distancia segura; validar que las pantallas del cuarto de control no muestren datos sensibles de operación.',
    messagePillars: ['Líder global en zinc', 'Legado 75 años y gente', 'Sustentabilidad'],
  },
  {
    id: 'ESC02',
    number: 'Escena 02',
    chapterName: 'Excelencia Operativa y Respaldo Global',
    theme: 'coral',
    shotsRange: 'T05 – T07',
    timeRange: '0:20 – 0:36',
    durationLabel: '16 seg',
    speaker: 'Entrevista 1',
    speakerSubtitle: 'Operario de Planta / Ingeniero',
    narrativeGoal:
      'El colaborador "recibe" la frase de la VO para anclar la excelencia técnica, el detalle en línea y el alcance global.',
    exactScript:
      '«...Y esa evolución se vive aquí adentro. Cada detalle que cuidamos en la línea nace de nuestro compromiso por brindar confianza y respaldo a clientes de las más diversas industrias alrededor del mundo.»',
    sceneObservations:
      'Reservar espacio silencioso con vista a planta para la Entrevista 1; uso obligatorio de respirador, guantes nuevos y lentes limpios en nave de grúa y Oxzinal; coordinar con logística la ventana exacta de maniobra de la locomotora Rail King.',
    messagePillars: ['Enfoque al cliente', 'Diversas industrias', 'Óxido y sulfato de zinc'],
  },
  {
    id: 'ESC03',
    number: 'Escena 03',
    chapterName: 'Compuestos Clave y Triple Responsabilidad',
    theme: 'sky',
    shotsRange: 'T08 – T13',
    timeRange: '0:36 – 0:57',
    durationLabel: '21 seg',
    speaker: 'Voz en Off',
    speakerSubtitle: 'Voz en Off — Liderazgo Global y Responsabilidad',
    narrativeGoal:
      'Mostrar los compuestos clave (óxido y sulfato de zinc) y dedicar una toma clara a cada pilar de responsabilidad: clientes, comunidad y ecosistema.',
    exactScript:
      '«Esa es la clave. Porque hoy, ser un líder global en compuestos de zinc, como el óxido y sulfato, no se mide únicamente por la capacidad de producción, sino por la gran responsabilidad que asumimos con nuestros clientes, nuestra comunidad y nuestro ecosistema. Y es justo ahí donde enfocamos nuestra energía...»',
    sceneObservations:
      'Preparar 2 frascos limpios con logotipo vigente de óxido y sulfato de zinc; cuidar limpieza visual de pasillos en almacén y excelente estado de áreas verdes en vivero; grabar T13 el mismo día que Entrevista 2 para mantener vestuario idéntico.',
    messagePillars: [
      'Líder global en zinc',
      'Óxido y sulfato de zinc',
      'Enfoque al cliente',
      'Comunidad y entorno',
      'Sustentabilidad',
    ],
  },
  {
    id: 'ESC04',
    number: 'Escena 04',
    chapterName: 'Industria, Calidad y Naturaleza',
    theme: 'emerald',
    shotsRange: 'T14 – T17',
    timeRange: '0:57 – 1:18',
    durationLabel: '21 seg',
    speaker: 'Entrevista 2',
    speakerSubtitle: 'Ingeniera Ambiental / Calidad',
    narrativeGoal:
      'Evidenciar con rostro humano el rigor normativo, certificaciones internacionales y armonía real entre industria y naturaleza.',
    exactScript:
      '«...En lograr que el desarrollo industrial camine de la mano con la naturaleza. Nos regimos por las certificaciones internacionales más exigentes, respetando cada normativa y sumando esfuerzos con las autoridades. No solo por cumplir con un estándar, sino porque aquí nos gusta hacer las cosas BIEN.»',
    sceneObservations:
      'Reservar laboratorio ~2 horas en horario silencioso sin tránsito; confirmar con el cliente si Planta Cartoncillo / Clarificador de Agua entra en este video; solicitar sellos vigentes de certificaciones (ISO / Industria Limpia) si se integrarán en pantalla.',
    messagePillars: ['Sustentabilidad', 'Normativa y autoridades', 'Óxido y sulfato de zinc'],
  },
  {
    id: 'ESC05',
    number: 'Escena 05',
    chapterName: 'Legado de 75 Años y Vida Diaria',
    theme: 'violet',
    shotsRange: 'T18 – T22',
    timeRange: '1:18 – 1:48',
    durationLabel: '30 seg',
    speaker: 'Voz en Off',
    speakerSubtitle: 'Voz en Off — Legado, Personas y 75 Años',
    narrativeGoal:
      'Conectar 75 años de historia y comunidad con la presencia real del zinc en la vida diaria de las personas.',
    exactScript:
      '«Ese es verdaderamente el legado que forjamos a diario. Porque una historia como la nuestra no se sostiene sola; se construye con personas. Desde hace más de siete décadas trabajamos siempre pensando en el bien de nuestras comunidades y desarrollando nuestro entorno, asegurando que nuestro paso por el mundo sea cada vez más limpio y seguro. Hoy, al celebrar 75 años, ese compromiso trasciende nuestras puertas para acompañarte en tu vida diaria; porque hoy más que nunca...»',
    sceneObservations:
      'Solicitar al cliente 3–5 fotografías históricas de archivo (1951–1980) para T19; programar captura horizontal 16:9 y permisos escolares en Escuelas y Parque (catálogo actual en 9:16); aprobar banco de video 4K licenciado para la secuencia de vida diaria (T22).',
    messagePillars: ['Legado 75 años y gente', 'Comunidad y entorno', 'Vida diaria', 'Diversas industrias'],
  },
  {
    id: 'ESC06',
    number: 'Escena 06',
    chapterName: 'Cierre — Trabajando para Ti',
    theme: 'gold',
    shotsRange: 'T23 – T26',
    timeRange: '1:48 – 2:00',
    durationLabel: '12 seg',
    speaker: 'Cierre · 3 Colaboradores',
    speakerSubtitle: 'Montaje de Entrevistas + Packshot 75 Años',
    narrativeGoal:
      'Cierre memorable a cámara con 3 perfiles reales sonriendo, rematando la promesa de marca con el sello de 75 Años.',
    exactScript: '«...nuestro zinc está en todas partes... trabajando para ti.»',
    sceneObservations:
      'Grabar 3–4 variaciones de ritmo en T23, T24 y T25 para empatar cadencia natural en edición; definir si T25 cierra con 1 persona o grupo pequeño; solicitar vectores oficiales del logotipo conmemorativo "75 Años Zinc Nacional".',
    messagePillars: ['Vida diaria', 'Enfoque al cliente', 'Legado 75 años y gente'],
  },
];

export const STORYBOARD_SHOTS: StoryboardShot[] = [
  // ================= ESCENA 01 (T01 – T04) =================
  {
    id: 'T01',
    sceneId: 'ESC01',
    timecode: '0:00 – 0:05',
    durationSec: 5,
    title: 'Apertura aérea en hora dorada sobre planta',
    scriptLine: '«El trabajo bien hecho siempre trasciende...»',
    locationName: '16. Tomas Aéreas de la Planta (Dron)',
    catalogSectionId: '16_Tomas_Aereas_Planta_Drone',
    options: [
      catOpt(170, 'Atardecer montañas'),
      catOpt(162, 'Luz cálida planta'),
      catOpt(165, 'Silos cercanos'),
    ],
    visualAction:
      'Acercamiento aéreo lento sobre las naves y silos blancos de Zinc Nacional con luz dorada de amanecer o atardecer detrás de las montañas de Monterrey.',
    defaultEditorNote:
      '• Shape diagonal sutil de Zinc Nacional entrando por el borde inferior.\n• Texto discreto en pantalla: "75 Años · Evolución continua".',
    visualRole: 'Aérea / Dron',
  },
  {
    id: 'T02',
    sceneId: 'ESC01',
    timecode: '0:05 – 0:10',
    durationSec: 5,
    title: 'Inicio de jornada — Colaboradores en explanada arbolada',
    scriptLine: '«...Cuando el propósito de cada día es alcanzar la excelencia y proteger el entorno que nos rodea...»',
    scriptBeats: [
      '«...Cuando el propósito de cada día es alcanzar la excelencia»',
      '«y proteger el entorno que nos rodea...»',
    ],
    defaultSequenceIds: ['cat-107', 'cat-111'],
    locationName: '12. Vialidades Arboladas, Explanada y Flotilla ZN',
    catalogSectionId: '12_Accesos_Exteriores_y_Camiones',
    options: [
      catOpt(107, 'Explanada y silos'),
      catOpt(111, 'Caminata arbolada'),
      catOpt(109, 'Equipo en vialidad verde'),
    ],
    visualAction:
      'Secuencia en 2 planos: (1) explanada amplia con silos blancos reflejando excelencia operativa, cortando a (2) colaboradores caminando por la vialidad arbolada verde.',
    defaultEditorNote:
      '• Palabras clave suaves en pantalla (esquina libre): "Excelencia · Entorno".',
    visualRole: 'Operación / Planta',
  },
  {
    id: 'T03',
    sceneId: 'ESC01',
    timecode: '0:10 – 0:15',
    durationSec: 5,
    title: 'Escala industrial viva — Hornos Rotatorios Waelz',
    scriptLine: '«...cada esfuerzo se convierte en evolución continua...»',
    scriptBeats: [
      '«...cada esfuerzo»',
      '«se convierte en evolución continua...»',
    ],
    defaultSequenceIds: ['cat-11', 'cat-9'],
    locationName: '01. Hornos Rotatorios Waelz',
    catalogSectionId: '01_Hornos_Rotatorios_Waelz',
    options: [
      catOpt(9, 'Horno activo cálido'),
      catOpt(11, 'Exterior horno Waelz'),
      catOpt(15, 'Retrato equipo Waelz'),
    ],
    visualAction:
      'Corte desde la escala exterior del Horno Waelz hacia un plano cinematográfico en cámara lenta del vaciado cálido en horno activo, mostrando maestría técnica.',
    defaultEditorNote:
      '• Shape gráfico de Zinc Nacional pasando por detrás de los colaboradores / estructura (efecto profundidad con máscara).',
    visualRole: 'Operación / Planta',
  },
  {
    id: 'T04',
    sceneId: 'ESC01',
    timecode: '0:15 – 0:20',
    durationSec: 5,
    title: 'Evolución tecnológica — Cuarto de Control',
    scriptLine: '«...No llegamos hasta aquí trabajando igual que ayer...»',
    locationName: '08. Cuartos de Control y Tableros Eléctricos',
    catalogSectionId: '08_Cuartos_Control_y_Subestacion',
    options: [
      catOpt(77, 'Cuarto de control vista planta'),
      catOpt(74, 'Monitoreo en pantallas'),
      catOpt(78, 'Consola de control'),
    ],
    visualAction:
      'Encuadre sobre el hombro dentro del cuarto de control mirando las pantallas de operación mientras a través del ventanal se observa la planta Waelz trabajando; transición natural hacia la Entrevista 1.',
    defaultEditorNote:
      '• Línea gráfica / shape limpio de transición hacia el corte de Entrevista 1.',
    visualRole: 'Operación / Planta',
  },

  // ================= ESCENA 02 (T05 – T07) =================
  {
    id: 'T05',
    sceneId: 'ESC02',
    timecode: '0:20 – 0:27',
    durationSec: 7,
    title: 'ENTREVISTA 1 — Operario / Ingeniero en Planta',
    scriptLine: '«...Y esa evolución se vive aquí adentro. Cada detalle que cuidamos en la línea...»',
    scriptBeats: [
      '«...Y esa evolución se vive aquí adentro.»',
      '«Cada detalle que cuidamos en la línea...»',
    ],
    defaultSequenceIds: ['c-ent1', 'cat-12'],
    locationName: '01. Hornos Waelz / 08. Cuarto de Control con vista a planta',
    catalogSectionId: '08_Cuartos_Control_y_Subestacion',
    options: [
      conceptOpt('c-ent1', 'sb_01_entrevista1.jpg', 'Concepto visual (Tercio izq.)'),
      catOpt(79, 'Técnico en tableros'),
      catOpt(12, 'Supervisor en planta'),
    ],
    visualAction:
      'Secuencia en 2 planos: (1) entrevista a cámara en tercio izquierdo con fondo industrial vivo, cortando a (2) B-roll operativo supervisando el detalle en línea mientras continúa la voz.',
    defaultEditorNote:
      '• Pleca / Lower third con nombre y puesto del entrevistado usando shape institucional de Zinc Nacional.',
    visualRole: 'Entrevista',
  },
  {
    id: 'T06',
    sceneId: 'ESC02',
    timecode: '0:27 – 0:32',
    durationSec: 5,
    title: 'Precisión en línea — Grúa Viajera, Oxzinal y Supervisión',
    scriptLine: '«...nace de nuestro compromiso por brindar confianza...»',
    scriptBeats: [
      '«...nace de nuestro compromiso»',
      '«por brindar confianza...»',
      '«[Detalle de supervisión]»',
    ],
    defaultSequenceIds: ['cat-16', 'cat-27', 'cat-86'],
    locationName: '02. Grúa Viajera · 03. Oxzinal · 09. Mantenimiento',
    catalogSectionId: '02_Grua_Viajera_y_Bandas',
    options: [
      catOpt(16, 'Grúa viajera'),
      catOpt(27, 'Envasado Oxzinal'),
      catOpt(86, 'Supervisión / registro'),
    ],
    visualAction:
      'Secuencia ágil de 3 planos de operación: grúa viajera descendiendo en claro-oscuro industrial, manos verificando llenado en Oxzinal y detalle de supervisor registrando parámetros.',
    defaultEditorNote:
      '• Sin gráficos pesados; cortes limpios al ritmo de la voz con ligero acento visual en el cambio de plano.',
    visualRole: 'Operación / Planta',
  },
  {
    id: 'T07',
    sceneId: 'ESC02',
    timecode: '0:32 – 0:36',
    durationSec: 4,
    title: 'Respaldo global — Almacén simétrico y Espuela Ferroviaria',
    scriptLine: '«...y respaldo a clientes de las más diversas industrias alrededor del mundo.»',
    scriptBeats: [
      '«...y respaldo a clientes de las más diversas industrias»',
      '«alrededor del mundo.»',
    ],
    defaultSequenceIds: ['cat-49', 'cat-48'],
    locationName: '05. Espuela Ferroviaria · 06. Almacén Producto Terminado',
    catalogSectionId: '05_Vias_Ferrocarril_y_Tolvas',
    options: [
      catOpt(48, 'Locomotora Rail King'),
      catOpt(49, 'Montacargas CAT almacén'),
      catOpt(40, 'Coordinación por radio'),
    ],
    visualAction:
      'Plano simétrico de montacargas avanzando entre pasillos de producto terminado, cortando a la locomotora naranja maniobrando vagones tolva para transmitir escala y exportación.',
    defaultEditorNote:
      '• Texto clave en pantalla con shape lateral: "Confianza y respaldo global".',
    visualRole: 'Operación / Planta',
  },

  // ================= ESCENA 03 (T08 – T13) =================
  {
    id: 'T08',
    sceneId: 'ESC03',
    timecode: '0:36 – 0:42',
    durationSec: 6,
    title: 'Compuestos de zinc — Óxido, Sulfato y Lingotes',
    scriptLine: '«Esa es la clave. Porque hoy, ser un líder global en compuestos de zinc, como el óxido y sulfato...»',
    scriptBeats: [
      '«Esa es la clave. Porque hoy, ser un líder global en compuestos de zinc,»',
      '«como el óxido»',
      '«y sulfato...»',
    ],
    defaultSequenceIds: ['cat-37', 'cat-35', 'cat-65'],
    locationName: '03. Planta Óxido de Zinc / Oxzinal · 04. Lingotes',
    catalogSectionId: '03_Oxzinal_Silos_y_Envasadora',
    options: [
      catOpt(35, 'Sacos MAXIMO 360'),
      catOpt(65, 'Muestras en laboratorio'),
      catOpt(37, 'Lingotes metálicos'),
      catOpt(36, 'Tarima con operador'),
    ],
    visualAction:
      'Tres detalles cerrados y muy limpios del producto: brillo metálico de bloques de zinc, sacos estibados de Óxido de Zinc MAXIMO 360 y muestra pura de sulfato/óxido en laboratorio.',
    defaultEditorNote:
      '• Callouts minimalistas en pantalla: "Óxido de Zinc" y "Sulfato de Zinc" acompañados de shape corporativo.',
    visualRole: 'Operación / Planta',
  },
  {
    id: 'T09',
    sceneId: 'ESC03',
    timecode: '0:42 – 0:47',
    durationSec: 5,
    title: 'Capacidad productiva en escala — Silos y precisión técnica',
    scriptLine: '«...no se mide únicamente por la capacidad de producción...»',
    locationName: '16. Tomas Aéreas de la Planta (Dron)',
    catalogSectionId: '16_Tomas_Aereas_Planta_Drone',
    options: [
      catOpt(165, 'Órbita silos blancos'),
      catOpt(155, 'Vista media naves'),
      catOpt(76, 'Detalle tablero control'),
    ],
    visualAction:
      'Órbita aérea limpia alrededor de los silos blancos y naves, cortando con ritmo hacia un plano cerrado de manos operando controles con precisión.',
    defaultEditorNote:
      '• Imagen limpia sin texto para dejar respirar la panorámica aérea.',
    visualRole: 'Aérea / Dron',
  },
  {
    id: 'T10',
    sceneId: 'ESC03',
    timecode: '0:47 – 0:49',
    durationSec: 2,
    title: 'Responsabilidad 1/3 — Nuestros clientes',
    scriptLine: '«...sino por la gran responsabilidad que asumimos con nuestros clientes...»',
    locationName: '06. Almacén de Producto Terminado y Montacargas',
    catalogSectionId: '06_Almacen_SuperSacos_y_Montacargas',
    options: [
      catOpt(55, 'Despacho en almacén'),
      catOpt(49, 'Montacargas CAT'),
      catOpt(36, 'Producto estibado'),
    ],
    visualAction:
      'Toma limpia de operación logística y despacho ordenado de tarimas listas para envío a clientes industriales.',
    defaultEditorNote:
      '• Palabra clave entrando limpia en sincronía: "Clientes" con acento gráfico de marca.',
    visualRole: 'Operación / Planta',
  },
  {
    id: 'T11',
    sceneId: 'ESC03',
    timecode: '0:49 – 0:51',
    durationSec: 2,
    title: 'Responsabilidad 2/3 — Nuestra comunidad',
    scriptLine: '«...nuestra comunidad...»',
    locationName: '15. Campos Deportivos y de Eventos Zinc Nacional',
    catalogSectionId: '15_Campos_Deportivos_y_Eventos',
    options: [
      catOpt(141, 'Niños en campos ZN'),
      catOpt(135, 'Convivencia familiar'),
      catOpt(130, 'Actividades comunitarias'),
    ],
    visualAction:
      'Plano luminoso y emotivo de familias y niños conviviendo en los Campos Deportivos de Zinc Nacional con la planta al fondo.',
    defaultEditorNote:
      '• Palabra clave en continuidad tipográfica: "Comunidad".',
    visualRole: 'Comunidad / Entorno',
  },
  {
    id: 'T12',
    sceneId: 'ESC03',
    timecode: '0:51 – 0:53',
    durationSec: 2,
    title: 'Responsabilidad 3/3 — Nuestro ecosistema',
    scriptLine: '«...y nuestro ecosistema...»',
    locationName: '14. Vivero Zinc Nacional',
    catalogSectionId: '14_Vivero_Zinc_Nacional',
    options: [
      catOpt(121, 'Cuidado de especies'),
      catOpt(125, 'Vivero y árboles'),
      catOpt(128, 'Equipo de áreas verdes'),
    ],
    visualAction:
      'Colaborador sosteniendo y cuidando plantas nativas en el Vivero Zinc Nacional bajo luz natural suave.',
    defaultEditorNote:
      '• Palabra clave cerrando la tríada: "Ecosistema" con shape verde/institucional sutil.',
    visualRole: 'Comunidad / Entorno',
  },
  {
    id: 'T13',
    sceneId: 'ESC03',
    timecode: '0:53 – 0:57',
    durationSec: 4,
    title: 'Puente visual hacia Entrevista 2',
    scriptLine: '«...Y es justo ahí donde enfocamos nuestra energía...»',
    locationName: '07. Laboratorios de Calidad (Químico y Pruebas Físicas)',
    catalogSectionId: '07_Laboratorios_Calidad',
    options: [
      catOpt(68, 'Especialista en balanza'),
      catOpt(125, 'Recorrido en vivero'),
      catOpt(66, 'Laboratorio pruebas'),
    ],
    visualAction:
      'Seguimiento breve a la Ingeniera Ambiental / Calidad revisando una muestra o ingresando al laboratorio luminoso, preparando el corte directo a su entrevista.',
    defaultEditorNote:
      '• Corte limpio hacia Entrevista 2 (sin gráfico para no distraer del cambio de voz).',
    visualRole: 'Operación / Planta',
  },

  // ================= ESCENA 04 (T14 – T17) =================
  {
    id: 'T14',
    sceneId: 'ESC04',
    timecode: '0:57 – 1:04',
    durationSec: 7,
    title: 'ENTREVISTA 2 — Ingeniera Ambiental / Calidad (Plano Medio)',
    scriptLine: '«...En lograr que el desarrollo industrial camine de la mano con la naturaleza...»',
    locationName: '07. Laboratorios de Calidad (con vista limpia / vegetación)',
    catalogSectionId: '07_Laboratorios_Calidad',
    options: [
      conceptOpt('c-ent2', 'sb_02_entrevista2.jpg', 'Concepto visual (Plano medio)'),
      catOpt(71, 'Interior Laboratorio'),
      catOpt(66, 'Laboratorio físico'),
    ],
    visualAction:
      'Entrevista en plano medio encuadrada en tercio derecho (mirando ligeramente hacia la izquierda) para equilibrar visualmente con la Entrevista 1. Fondo luminoso de laboratorio y vegetación exterior.',
    defaultEditorNote:
      '• Pleca / Lower third (lado izquierdo) con nombre y puesto usando el mismo estilo gráfico de Entrevista 1.',
    visualRole: 'Entrevista',
  },
  {
    id: 'T15',
    sceneId: 'ESC04',
    timecode: '1:04 – 1:09',
    durationSec: 5,
    title: 'Industria y naturaleza — Vivero ZN y Gestión Ambiental',
    scriptLine: '«...Nos regimos por las certificaciones internacionales más exigentes...»',
    locationName: '14. Vivero Zinc Nacional · (Opcional: 18. Clarificador)',
    catalogSectionId: '14_Vivero_Zinc_Nacional',
    options: [
      catOpt(125, 'Vivero Zinc Nacional'),
      catOpt(128, 'Equipo jardinería'),
      catOpt(184, 'Clarificador (Cartoncillo)'),
    ],
    visualAction:
      'Colaboradores cuidando y trasladando árboles nativos en el Vivero Zinc Nacional. Si se aprueba incluir Cartoncillo, se intercala toma abierta del Clarificador de agua con montañas al fondo.',
    defaultEditorNote:
      '• Shape ligero en tono verde/institucional en esquina inferior acompañando el B-Roll del vivero.',
    visualRole: 'Comunidad / Entorno',
  },
  {
    id: 'T16',
    sceneId: 'ESC04',
    timecode: '1:09 – 1:14',
    durationSec: 5,
    title: 'Rigor técnico y normativa — Espectrómetro, análisis y protocolos',
    scriptLine: '«...respetando cada normativa y sumando esfuerzos con las autoridades...»',
    scriptBeats: [
      '«...respetando cada normativa»',
      '«y sumando esfuerzos con las autoridades...»',
    ],
    defaultSequenceIds: ['cat-70', 'cat-73', 'cat-113'],
    locationName: '07. Laboratorios de Calidad · 13. Caseta de Seguridad',
    catalogSectionId: '07_Laboratorios_Calidad',
    options: [
      catOpt(70, 'Espectrómetro PerkinElmer'),
      catOpt(73, 'Prueba química en equipo'),
      catOpt(113, 'Monitoreo en caseta'),
    ],
    visualAction:
      'Secuencia de rigor y transparencia: especialista operando espectrómetro PerkinElmer, análisis químico de precisión en equipo y control ordenado en caseta de monitoreo.',
    defaultEditorNote:
      '• Sellos de certificaciones internacionales vigentes (ISO / Normativa) entrando limpios sobre banda lateral con shape ZN.',
    visualRole: 'Operación / Planta',
  },
  {
    id: 'T17',
    sceneId: 'ESC04',
    timecode: '1:14 – 1:18',
    durationSec: 4,
    title: 'Remate emocional Entrevista 2 — Close-Up Cerrado',
    scriptLine: '«...No solo por cumplir con un estándar, sino porque aquí nos gusta hacer las cosas BIEN.»',
    locationName: '07. Laboratorios de Calidad',
    catalogSectionId: '07_Laboratorios_Calidad',
    options: [
      conceptOpt('c-ent2-cu', 'sb_02b_entrevista2_closeup.jpg', 'Concepto visual (Close-up 85mm)'),
      catOpt(71, 'Ref. Laboratorio'),
    ],
    visualAction:
      'Corte intencional a close-up cerrado (cámara B) justo en la frase «porque aquí nos gusta hacer las cosas BIEN», resaltando mirada segura, cercanía y sonrisa genuina.',
    defaultEditorNote:
      '• Cuadro limpio para priorizar expresión humana; opcional acento tipográfico sutil: "Hacer las cosas BIEN".',
    visualRole: 'Entrevista',
  },

  // ================= ESCENA 05 (T18 – T22) =================
  {
    id: 'T18',
    sceneId: 'ESC05',
    timecode: '1:18 – 1:24',
    durationSec: 6,
    title: 'El legado se construye con personas — Rostros de toda la planta',
    scriptLine: '«Ese es verdaderamente el legado que forjamos a diario. Porque una historia como la nuestra no se sostiene sola; se construye con personas...»',
    scriptBeats: [
      '«Ese es verdaderamente el legado que forjamos a diario.»',
      '«Porque una historia como la nuestra no se sostiene sola;»',
      '«se construye con personas...»',
    ],
    defaultSequenceIds: ['cat-103', 'cat-97', 'cat-38'],
    locationName: '11. Oficinas · 10. Servicio Médico · 04. Lingotes',
    catalogSectionId: '11_Oficinas_y_Sala_Capacitacion',
    options: [
      catOpt(103, 'Equipo oficinas'),
      catOpt(97, 'Servicio Médico'),
      catOpt(38, 'Cuadrilla de planta'),
      catOpt(89, 'Taller mantenimiento'),
    ],
    visualAction:
      'Ráfaga humana y cálida (3 tomas breves): equipo colaborando en oficinas, médico en consultorio cuidando al personal y cuadrilla de planta sonriendo en equipo.',
    defaultEditorNote:
      '• Shape sutil de Zinc Nacional pasando detrás de los sujetos en el retrato grupal para dar dinamismo editorial.',
    visualRole: 'Comunidad / Entorno',
  },
  {
    id: 'T19',
    sceneId: 'ESC05',
    timecode: '1:24 – 1:30',
    durationSec: 6,
    title: 'Más de siete décadas — Transición Archivo Histórico → Presente',
    scriptLine: '«...Desde hace más de siete décadas...»',
    locationName: 'Archivo Histórico ZN (1951–1980) → 01. Planta Actual',
    catalogSectionId: '01_Hornos_Rotatorios_Waelz',
    options: [
      conceptOpt('c-legado', 'sb_03_legado_75anos.jpg', 'Concepto visual (1951 → 2026)'),
      catOpt(15, 'Generación actual'),
      catOpt(162, 'Planta actual atardecer'),
    ],
    visualAction:
      'Dos o tres fotografías históricas de Zinc Nacional animadas suavemente con profundidad, fundiendo mediante destello cálido hacia una toma moderna de colaboradores actuales en planta.',
    defaultEditorNote:
      '• Animación 2.5D en fotos históricas + línea de tiempo limpia "1951 — 2026" con destello cálido hacia planta moderna.',
    visualRole: 'Recurso / Stock',
  },
  {
    id: 'T20',
    sceneId: 'ESC05',
    timecode: '1:30 – 1:36',
    durationSec: 6,
    title: 'Comunidad y entorno — Campos Deportivos, Escuelas y Parque',
    scriptLine: '«...trabajamos siempre pensando en el bien de nuestras comunidades y desarrollando nuestro entorno...»',
    scriptBeats: [
      '«...trabajamos siempre pensando en el bien de nuestras comunidades»',
      '«y desarrollando nuestro entorno...»',
    ],
    defaultSequenceIds: ['cat-141', 'cat-195', 'cat-202'],
    locationName: '15. Campos Deportivos ZN · 19. Escuelas y Parque Comunitario',
    catalogSectionId: '19_Locaciones_Externas_Escuelas_y_Parque',
    options: [
      catOpt(141, 'Niños en Campos ZN'),
      catOpt(135, 'Convivencia deportiva'),
      catOpt(195, 'Escuela (ref. 9:16)'),
      catOpt(202, 'Parque (ref. 9:16)'),
    ],
    visualAction:
      'Plano amplio emotivo de niños y familias en los Campos Deportivos ZN con los silos al fondo, enlazando con tomas horizontales nuevas en escuela "Apoyando la Educación" y parque comunitario.',
    defaultEditorNote:
      '• Texto discreto en esquina inferior: "Compromiso con nuestras comunidades".',
    visualRole: 'Comunidad / Entorno',
  },
  {
    id: 'T21',
    sceneId: 'ESC05',
    timecode: '1:36 – 1:42',
    durationSec: 6,
    title: 'Paso cada vez más limpio y seguro',
    scriptLine: '«...asegurando que nuestro paso por el mundo sea cada vez más limpio y seguro...»',
    scriptBeats: [
      '«...asegurando que nuestro paso por el mundo sea cada vez más limpio»',
      '«y seguro...»',
    ],
    defaultSequenceIds: ['cat-109', 'cat-118', 'cat-161'],
    locationName: '12. Vialidades Arboladas · 13. Caseta de Seguridad',
    catalogSectionId: '13_Caseta_Seguridad_y_Filtros',
    options: [
      catOpt(109, 'Equipo en vialidad verde'),
      catOpt(118, 'Equipo de seguridad'),
      catOpt(161, 'Panorámica verde y cielo'),
    ],
    visualAction:
      'Secuencia luminosa que transmite orden y cuidado: corredor verde arbolado interior, equipo de seguridad industrial y vista aérea limpia de la planta rodeada de árboles.',
    defaultEditorNote:
      '• Transición limpia por movimiento hacia la secuencia de vida diaria (T22).',
    visualRole: 'Comunidad / Entorno',
  },
  {
    id: 'T22',
    sceneId: 'ESC05',
    timecode: '1:42 – 1:48',
    durationSec: 6,
    title: 'Trasciende puertas — Secuencia "En tu vida diaria"',
    scriptLine: '«...Hoy, al celebrar 75 años, ese compromiso trasciende nuestras puertas para acompañarte en tu vida diaria; porque hoy más que nunca...»',
    locationName: 'Exteriores cotidianos (Banco de video licenciado 4K)',
    options: [
      conceptOpt('c-vida', 'sb_04_vida_diaria.jpg', 'Concepto visual (4 usos diarios)'),
    ],
    visualAction:
      'Montaje ágil de 4 escenas luminosas (~1.5s c/u) conectando el zinc con la vida real: llanta rodando en carretera al amanecer (caucho), cultivos verdes (agricultura), mesa de hogar con cerámica y pintura, y familia sonriendo al aire libre (salud/piel).',
    defaultEditorNote:
      '• Shape geométrico de Zinc Nacional como máscara/wipe entre los 4 planos cotidianos + sello sutil "75 Años".',
    visualRole: 'Recurso / Stock',
  },

  // ================= ESCENA 06 (T23 – T26) =================
  {
    id: 'T23',
    sceneId: 'ESC06',
    timecode: '1:48 – 1:51',
    durationSec: 3,
    title: 'CIERRE 1/3 — Colaborador Planta a cámara: «...nuestro zinc...»',
    scriptLine: '«...nuestro zinc...»',
    locationName: '04. Área de Lingotes / Bloques de Zinc',
    catalogSectionId: '04_Patio_Lingotes_Zinc',
    options: [
      conceptOpt('c-cierre', 'sb_05_cierre_3colaboradores.jpg', 'Concepto visual (Trío de cierre)'),
      catOpt(37, 'Área de lingotes'),
      catOpt(11, 'Frente a horno Waelz'),
    ],
    visualAction:
      'Colaborador veterano de planta mirando directo a cámara con sonrisa cálida frente a las estibas metálicas de lingotes de zinc.',
    defaultEditorNote:
      '• Shape sutil de Zinc Nacional pasando por detrás del colaborador (rotoscopia limpia) para dar cierre premium.',
    visualRole: 'Entrevista',
  },
  {
    id: 'T24',
    sceneId: 'ESC06',
    timecode: '1:51 – 1:53',
    durationSec: 2,
    title: 'CIERRE 2/3 — Colaboradora Lab a cámara: «...está en todas partes...»',
    scriptLine: '«...está en todas partes...»',
    locationName: '07. Laboratorios de Calidad',
    catalogSectionId: '07_Laboratorios_Calidad',
    options: [
      catOpt(71, 'Laboratorio de Calidad'),
      conceptOpt('c-cierre2', 'sb_05_cierre_3colaboradores.jpg', 'Concepto visual (Trío de cierre)'),
    ],
    visualAction:
      'Corte ágil manteniendo exactamente la misma altura de ojos y encuadre: colaboradora en laboratorio luminoso mirando directo a cámara con sonrisa cercana.',
    defaultEditorNote:
      '• Match-cut exacto a la línea de ojos de T23, sin texto para mantener el foco en la sonrisa.',
    visualRole: 'Entrevista',
  },
  {
    id: 'T25',
    sceneId: 'ESC06',
    timecode: '1:53 – 1:56',
    durationSec: 3,
    title: 'CIERRE 3/3 — Colaborador(es) Exterior: «...trabajando para ti.»',
    scriptLine: '«...trabajando para ti.»',
    locationName: '14. Vivero ZN / 15. Campos Deportivos (con montaña atrás)',
    catalogSectionId: '14_Vivero_Zinc_Nacional',
    options: [
      catOpt(128, 'Vivero Zinc Nacional'),
      catOpt(135, 'Campos Deportivos'),
      conceptOpt('c-cierre3', 'sb_05_cierre_3colaboradores.jpg', 'Concepto visual (Trío de cierre)'),
    ],
    visualAction:
      'Tercer corte al mismo eje visual: colaborador (o pequeño grupo) en entorno verde luminoso con montañas al fondo, cerrando la frase con calidez genuina.',
    defaultEditorNote:
      '• Match-cut exacto a ojos; fundido suave hacia toma aérea final de Packshot (T26).',
    visualRole: 'Entrevista',
  },
  {
    id: 'T26',
    sceneId: 'ESC06',
    timecode: '1:56 – 2:00',
    durationSec: 4,
    title: 'PACKSHOT FINAL — Logo Zinc Nacional · 75 Años',
    scriptLine: '[Gráfico en pantalla: ZINC NACIONAL · 75 AÑOS · Trabajando para ti]',
    locationName: '16. Tomas Aéreas de la Planta (Atardecer)',
    catalogSectionId: '16_Tomas_Aereas_Planta_Drone',
    options: [
      conceptOpt('c-packshot', 'sb_06_packshot_75anos.jpg', 'Concepto visual (Packshot 75 Años)'),
      catOpt(170, 'Atardecer real sobre planta'),
      catOpt(162, 'Panorámica cálida'),
    ],
    visualAction:
      'Elevación aérea lenta y majestuosa sobre la planta iluminada al atardecer frente a las montañas de Monterrey; el cielo superior abre espacio limpio para revelar el logotipo conmemorativo 75 Años.',
    defaultEditorNote:
      '• Animación limpia de logotipo oficial Zinc Nacional + emblema conmemorativo "75 Años" + tagline "Trabajando para ti" sobre el cielo superior.',
    visualRole: 'Aérea / Dron',
  },
];

export const SHOOT_DAYS: ShootDayPlan[] = [
  {
    day: 'Día 1',
    title: 'Apertura, Operación Principal y Entrevista 1',
    subtitle: 'Enfoque en imagen exterior de planta, cuarto de control, hornos Waelz y testimonio operativo.',
    slots: [
      {
        time: '07:00 – 08:30',
        zone: 'Exteriores Planta · Vuelo Dron + Explanada Arbolada',
        shots: ['T01', 'T02', 'T09'],
        focus: 'Aprovechar primera luz dorada para tomas aéreas de planta y silos, y caminata de colaboradores ingresando por explanada.',
        coordinationNote: 'Requiere permiso de vuelo en planta y 3 colaboradores con uniforme nuevo, logo vigente y EPP completo.',
      },
      {
        time: '09:00 – 11:30',
        zone: 'Cuarto de Control + Entrevista 1',
        shots: ['T04', 'T05'],
        focus: 'Tomas de monitoreo en el cuarto de control con vista a planta + grabación completa de Entrevista 1 (Operario / Ingeniero).',
        coordinationNote: 'Bloquear disponibilidad del entrevistado 90 min y asegurar espacio silencioso sin interrupciones.',
      },
      {
        time: '12:00 – 15:30',
        zone: 'Hornos Rotatorios Waelz (Exterior e Interior Activo)',
        shots: ['T03', 'T19'],
        focus: 'Tomas de escala exterior del horno rotatorio, vaciado de metal fundido en horno activo y retrato de generaciones en planta.',
        coordinationNote: 'Acompañamiento de seguridad industrial y EPP térmico obligatorio en zona de horno.',
      },
    ],
  },
  {
    day: 'Día 2',
    title: 'Procesos Internos, Producto y Logística',
    subtitle: 'Grúa viajera, óxido de zinc, almacén, lingotes y maniobra ferroviaria.',
    slots: [
      {
        time: '08:00 – 10:30',
        zone: 'Nave de Grúa Viajera y Planta Oxzinal (Envasadora)',
        shots: ['T06', 'T08'],
        focus: 'Operación de grúa almeja, línea de envasado MAXIMO 360 y tomas limpias de supervisión técnica.',
        coordinationNote: 'Respiradores y lentes obligatorios; coordinar limpieza visual de zona de sacos.',
      },
      {
        time: '11:00 – 13:30',
        zone: 'Almacén de Producto Terminado y Área de Lingotes',
        shots: ['T07', 'T08', 'T10'],
        focus: 'Recorrido de montacargas en pasillos de racks, despacho de tarimas y detalles de bloques metálicos de zinc.',
        coordinationNote: 'Coordinar con almacén 30 min de pasillo ordenado para plano simétrico.',
      },
      {
        time: '14:30 – 17:00',
        zone: 'Espuela Ferroviaria + Cierre 1/3 frente a Lingotes',
        shots: ['T07', 'T23'],
        focus: 'Maniobra de locomotora Rail King en vías arboladas y grabación de frase final 1/3 a cámara con colaborador de planta.',
        coordinationNote: 'Confirmar ventana de movimiento de locomotora y disponibilidad de 20 min del colaborador de cierre.',
      },
    ],
  },
  {
    day: 'Día 3',
    title: 'Calidad, Sustentabilidad y Entrevista 2',
    subtitle: 'Vivero Zinc Nacional, Laboratorio de Calidad, pruebas técnicas y cierres 2/3 y 3/3.',
    slots: [
      {
        time: '08:00 – 09:45',
        zone: 'Vivero Zinc Nacional y Corredores Verdes',
        shots: ['T12', 'T15', 'T21', 'T25'],
        focus: 'Cuidado de especies bajo luz difusa de mañana en el vivero + grabación de frase final 3/3 en entorno verde.',
        coordinationNote: 'Horario clave para evitar sol duro; coordinar equipo de jardinería y colaborador de cierre.',
      },
      {
        time: '10:15 – 12:45',
        zone: 'Laboratorio de Calidad + Entrevista 2',
        shots: ['T13', 'T14', 'T17', 'T24'],
        focus: 'Entrevista 2 completa a dos encuadres (plano medio y close-up), puente de entrada y frase final 2/3 a cámara.',
        coordinationNote: 'Reservar laboratorio ~2 horas en ambiente silencioso y sin tránsito para audio limpio.',
      },
      {
        time: '14:00 – 16:00',
        zone: 'Laboratorio de Calidad (Pruebas, Muestras y Espectrómetro)',
        shots: ['T08', 'T16'],
        focus: 'Detalles limpios de óxido y sulfato en frascos, balanza de precisión, espectrómetro PerkinElmer y análisis en equipo.',
        coordinationNote: 'Tener preparadas muestras limpias y equipo en operación real.',
      },
    ],
  },
  {
    day: 'Día 4',
    title: 'Gente, Comunidad, Exteriores (16:9) y Atardecer Final',
    subtitle: 'Cultura interna, servicio médico, campos deportivos, escuelas/parque y packshot aéreo.',
    slots: [
      {
        time: '08:30 – 11:00',
        zone: 'Oficinas Administrativas · Servicio Médico · Caseta de Seguridad',
        shots: ['T16', 'T18', 'T21'],
        focus: 'Retratos cálidos de colaboradores en oficinas, atención en servicio médico y protocolos ordenados en caseta.',
        coordinationNote: 'Avisar a personal participante un día antes para vestuario limpio y autorización.',
      },
      {
        time: '11:30 – 14:30',
        zone: 'Escuelas ("Apoyando la Educación") y Parque Comunitario',
        shots: ['T20'],
        focus: 'Levantar tomas horizontales 16:9 limpias de apoyo educativo y convivencia en parque comunitario.',
        coordinationNote: 'Gestionar permisos escolares y autorización de imagen en caso de menores a cuadro.',
      },
      {
        time: '15:30 – 18:00',
        zone: 'Campos Deportivos ZN + Dron Atardecer (Packshot 75 Años)',
        shots: ['T11', 'T20', 'T26'],
        focus: 'Convivencia en campos deportivos con silos de fondo y vuelo aéreo final al atardecer frente a las montañas.',
        coordinationNote: 'Confirmar actividad en campos y ventana de atardecer despejado para el cierre aéreo.',
      },
    ],
  },
  {
    day: 'Día 5',
    isBufferDay: true,
    title: 'Día de Respaldo, Clima y Locaciones Opcionales',
    subtitle: 'Jornada colchón para absorber imprevistos operativos, clima o áreas adicionales aprobadas.',
    slots: [
      {
        time: '08:00 – 11:30',
        zone: 'Planta Cartoncillo / Clarificador de Agua (Opcional)',
        shots: ['T15'],
        focus: 'Si el cliente autoriza incluir el clarificador de agua o áreas de Cartoncillo, se concentra en esta mañana.',
        coordinationNote: 'Requiere acceso independiente coordinado con Planta Cartoncillo.',
      },
      {
        time: '12:00 – 17:30',
        zone: 'Pendientes de Planta · Reprogramación de Dron / Retomas',
        shots: ['T01', 'T03', 'T07', 'T26'],
        focus: 'Cubrir cualquier área que haya estado en mantenimiento, repetir vuelos por cielo nublado o reforzar tomas clave.',
        coordinationNote: 'Se confirma la tarde anterior según avance real de los Días 1 a 4.',
      },
    ],
  },
];

export const CLIENT_VALIDATIONS: ValidationItem[] = [
  {
    id: 'V1',
    priority: 'Alta',
    topic: 'Selección de los 2 entrevistados principales + 3 perfiles de cierre',
    detail:
      'Definir con el cliente: (1) Operario/Ingeniero de planta con buena dicción y cercanía, (2) Ingeniera Ambiental o de Calidad, y (3) tres colaboradores de distintas áreas para completar la frase final a cámara.',
    affectsShots: 'T05, T14, T17, T23–T25',
  },
  {
    id: 'V2',
    priority: 'Alta',
    topic: 'Fotografías históricas de archivo (1950s–1980s)',
    detail:
      'Confirmar si Zinc Nacional cuenta con 3 a 5 fotos históricas en buena resolución para la transición de "más de siete décadas" (si no hubiera archivo, resolvemos esa transición con generaciones de colaboradores actuales).',
    affectsShots: 'T19',
  },
  {
    id: 'V3',
    priority: 'Alta',
    topic: '¿Incluir Planta Cartoncillo / Clarificador de Agua?',
    detail:
      'Validar si el Clarificador de Agua (#184) se incluye en el bloque ambiental (Día 5) o si el video de 75 años se mantiene 100% dentro de Planta Zinc Nacional.',
    affectsShots: 'T15',
  },
  {
    id: 'V4',
    priority: 'Media',
    topic: 'Secuencia "Vida diaria" (Llantas, Agricultura, Hogar, Piel)',
    detail:
      'Aprobar uso de banco de video 4K licenciado (igualado al mismo color del video) para los 6 segundos de aplicaciones cotidianas del zinc, evitando costos de 4 locaciones externas adicionales.',
    affectsShots: 'T22',
  },
  {
    id: 'V5',
    priority: 'Media',
    topic: 'Permisos de vuelo Dron y Escuela / Parque en horizontal 16:9',
    detail:
      'Las tomas actuales de Escuelas y Parque en el catálogo están en 9:16 vertical; conviene gestionar acceso breve el Día 4 para grabar planos horizontales 16:9 limpios y permiso de vuelo en hora dorada.',
    affectsShots: 'T01, T20, T26',
  },
  {
    id: 'V6',
    priority: 'Media',
    topic: 'Voz en Off y vectores oficiales del Logo 75 Años',
    detail:
      'Confirmar si la VO conversacional será masculina o femenina (para contrastar con las entrevistas) y compartir el logotipo conmemorativo "75 Años Zinc Nacional" en formato editable.',
    affectsShots: 'ESC01, ESC03, ESC05, T26',
  },
];
