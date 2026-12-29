export type ProductionSource =
  | 'Entrevista (Grabar)'
  | 'Grabar en Planta'
  | 'Ref. Catálogo + Grabar'
  | 'Lifestyle / Stock'
  | 'Validar con Cliente';

export interface StoryboardScene {
  id: string;
  blockId: string;
  timecode: string;
  durationSec: number;
  title: string;
  scriptLine: string;
  locationName: string;
  locationSlugRef?: string;
  catalogShotIds: number[];
  /** Primary visual frame shown on the card */
  primaryImage: string;
  primaryImageLabel: string;
  isConceptFrame: boolean;
  /** Optional real catalog frame paired with a concept frame */
  referenceImage?: string;
  referenceImageLabel?: string;
  visualAction: string;
  cameraGear: string;
  lightingAudio: string;
  productionSource: ProductionSource;
  directorNote?: string;
}

export interface StoryboardBlock {
  id: string;
  number: string;
  timeRange: string;
  durationLabel: string;
  speaker: 'Voz en Off' | 'Entrevista 1' | 'Entrevista 2' | 'Cierre · 3 Colaboradores';
  speakerSubtitle: string;
  narrativeGoal: string;
  exactScript: string;
  musicMood: string;
}

export interface ShootDaySlot {
  time: string;
  zone: string;
  scenes: string[];
  focus: string;
  gearNotes: string;
}

export interface ShootDayPlan {
  day: string;
  title: string;
  subtitle: string;
  slots: ShootDaySlot[];
}

export interface ValidationItem {
  id: string;
  priority: 'Alta' | 'Media';
  topic: string;
  detail: string;
  affectsScenes: string;
}

export const STORYBOARD_META = {
  slug: 'zinc-nacional-75',
  projectTitle: 'Video Institucional — 75 Años Zinc Nacional',
  proposalName: 'Propuesta B v1.2 Aprobada',
  clientName: 'Zinc Nacional',
  agencyName: 'MANGOAMARGO',
  archetype: 'Héroe Cuidador · 50% Voz en Off / 50% Entrevistas',
  toneNote: 'Cálido, seguro, humano y orgulloso de su legado. Nunca tono rígido ni impositivo.',
  estimatedDuration: '2:00 min',
  format: '16:9 Master 4K (23.976 fps) · Derivados 9:16 para redes',
  catalogHref: '/catalogo/zinc-nacional',
  clientLogo: '/catalogo/zinc-nacional/brand/zinc-nacional-white.png',
  agencyLogo: '/brand/wordmark-2.svg',
  dateLabel: 'Diciembre 2026',
};

export const STORYBOARD_BLOCKS: StoryboardBlock[] = [
  {
    id: 'B1',
    number: 'Bloque 01',
    timeRange: '0:00 – 0:20',
    durationLabel: '20 seg',
    speaker: 'Voz en Off',
    speakerSubtitle: 'Intro — Voz en Off Conversacional',
    narrativeGoal: 'Establecer escala industrial, calidez humana y sentido de evolución continua desde el primer cuadro.',
    exactScript:
      '«El trabajo bien hecho siempre trasciende. Cuando el propósito de cada día es alcanzar la excelencia y proteger el entorno que nos rodea, cada esfuerzo se convierte en evolución continua. No llegamos hasta aquí trabajando igual que ayer...»',
    musicMood: 'Piano minimalista + pad cálido ascendente; ambiente sutil de planta al amanecer.',
  },
  {
    id: 'B2',
    number: 'Bloque 02',
    timeRange: '0:20 – 0:36',
    durationLabel: '16 seg',
    speaker: 'Entrevista 1',
    speakerSubtitle: 'Operario de Planta / Ingeniero',
    narrativeGoal: 'El colaborador "recibe" la frase de la VO para anclar la excelencia técnica, el detalle en línea y el alcance global.',
    exactScript:
      '«...Y esa evolución se vive aquí adentro. Cada detalle que cuidamos en la línea nace de nuestro compromiso por brindar confianza y respaldo a clientes de las más diversas industrias alrededor del mundo.»',
    musicMood: 'Entra pulso rítmico suave (cuerdas ligeras / percusión orgánica sutil) sin competir con la voz.',
  },
  {
    id: 'B3',
    number: 'Bloque 03',
    timeRange: '0:36 – 0:57',
    durationLabel: '21 seg',
    speaker: 'Voz en Off',
    speakerSubtitle: 'Voz en Off — Liderazgo Global y Responsabilidad',
    narrativeGoal: 'Mostrar los compuestos clave (óxido y sulfato de zinc) y girar la conversación de producción hacia responsabilidad ambiental y social.',
    exactScript:
      '«Esa es la clave. Porque hoy, ser un líder global en compuestos de zinc, como el óxido y sulfato, no se mide únicamente por la capacidad de producción, sino por la gran responsabilidad que asumimos con nuestros clientes, nuestra comunidad y nuestro ecosistema. Y es justo ahí donde enfocamos nuestra energía...»',
    musicMood: 'Construcción progresiva, limpia y moderna; corte limpio en respiración para dar paso a Entrevista 2.',
  },
  {
    id: 'B4',
    number: 'Bloque 04',
    timeRange: '0:57 – 1:18',
    durationLabel: '21 seg',
    speaker: 'Entrevista 2',
    speakerSubtitle: 'Ingeniera Ambiental / Calidad',
    narrativeGoal: 'Evidenciar con rostro humano el rigor normativo, certificaciones internacionales y armonía real entre industria y naturaleza.',
    exactScript:
      '«...En lograr que el desarrollo industrial camine de la mano con la naturaleza. Nos regimos por las certificaciones internacionales más exigentes, respetando cada normativa y sumando esfuerzos con las autoridades. No solo por cumplir con un estándar, sino porque aquí nos gusta hacer las cosas BIEN.»',
    musicMood: 'Textura luminosa y esperanzadora (guitarras acústicas sutiles + cuerdas); pausa respirada en "hacer las cosas BIEN".',
  },
  {
    id: 'B5',
    number: 'Bloque 05',
    timeRange: '1:18 – 1:48',
    durationLabel: '30 seg',
    speaker: 'Voz en Off',
    speakerSubtitle: 'Voz en Off — Legado, Personas y 75 Años',
    narrativeGoal: 'Conectar 75 años de historia y comunidad con la presencia real del zinc en la vida diaria de las personas.',
    exactScript:
      '«Ese es verdaderamente el legado que forjamos a diario. Porque una historia como la nuestra no se sostiene sola; se construye con personas. Desde hace más de siete décadas trabajamos siempre pensando en el bien de nuestras comunidades y desarrollando nuestro entorno, asegurando que nuestro paso por el mundo sea cada vez más limpio y seguro. Hoy, al celebrar 75 años, ese compromiso trasciende nuestras puertas para acompañarte en tu vida diaria; porque hoy más que nunca...»',
    musicMood: 'Clímax emotivo cálido y enérgico (swell orquestal moderno); baja suavemente a cama íntima para las 3 voces finales.',
  },
  {
    id: 'B6',
    number: 'Bloque 06',
    timeRange: '1:48 – 2:00',
    durationLabel: '12 seg',
    speaker: 'Cierre · 3 Colaboradores',
    speakerSubtitle: 'Montaje de Entrevistas + Packshot 75 Años',
    narrativeGoal: 'Cierre memorable a cámara con 3 perfiles reales sonriendo, rematando la promesa de marca con el sello de 75 Años.',
    exactScript:
      '«...nuestro zinc está en todas partes... trabajando para ti.»',
    musicMood: 'Resolución cálida con acorde final limpio + resonancia atmosférica sobre el logo 75 Años.',
  },
];

export const STORYBOARD_SCENES: StoryboardScene[] = [
  // ================= BLOQUE 1 =================
  {
    id: 'E01',
    blockId: 'B1',
    timecode: '0:00 – 0:05',
    durationSec: 5,
    title: 'Apertura aérea en hora dorada sobre planta',
    scriptLine: '«El trabajo bien hecho siempre trasciende...»',
    locationName: '16. Tomas Aéreas de la Planta (Dron)',
    catalogShotIds: [170, 162],
    primaryImage: '/catalogo/zinc-nacional/shots/16_Tomas_Aereas_Planta_Drone/170_ZN_PROJ_HomenajeadosVideo2_Horizontal.jpg',
    primaryImageLabel: 'Ref. Catálogo #170 · Aérea hora dorada',
    isConceptFrame: false,
    visualAction:
      'Acercamiento aéreo lento (push-in suave) sobre las naves y silos blancos de Zinc Nacional con el amanecer/atardecer dorado detrás de las montañas de Monterrey.',
    cameraGear: 'DJI Air 3S · 4K 24fps · Movimiento push-in estable',
    lightingAudio: 'Hora dorada natural (6:45–7:30 am o 5:30 pm). Audio: ambiente sutil + arranque musical.',
    productionSource: 'Ref. Catálogo + Grabar',
    directorNote: 'Podemos usar #170/#162 como respaldo o refrescar con vuelo nuevo al amanecer del Día 1.',
  },
  {
    id: 'E02',
    blockId: 'B1',
    timecode: '0:05 – 0:10',
    durationSec: 5,
    title: 'Inicio de jornada — Colaboradores en explanada arbolada',
    scriptLine: '«...Cuando el propósito de cada día es alcanzar la excelencia y proteger el entorno que nos rodea...»',
    locationName: '12. Vialidades Arboladas, Explanada y Flotilla ZN',
    catalogShotIds: [107, 109],
    primaryImage: '/catalogo/zinc-nacional/shots/12_Accesos_Exteriores_y_Camiones/107_C1691.jpg',
    primaryImageLabel: 'Ref. Catálogo #107 · Explanada y silos',
    isConceptFrame: false,
    visualAction:
      'Plano general con gimbal acompañando a 2–3 colaboradores con EPP impecable caminando por la explanada arbolada hacia planta con los silos blancos y cielo limpio al fondo.',
    cameraGear: 'Sony FX3 · 35mm f/1.4 · Estabilizador (tracking lateral suave)',
    lightingAudio: 'Luz natural de mañana (8:00 am). Sin audio directo, solo SFX sutil de pasos/ambiente.',
    productionSource: 'Grabar en Planta',
  },
  {
    id: 'E03',
    blockId: 'B1',
    timecode: '0:10 – 0:15',
    durationSec: 5,
    title: 'Escala industrial viva — Hornos Rotatorios Waelz',
    scriptLine: '«...cada esfuerzo se convierte en evolución continua...»',
    locationName: '01. Hornos Rotatorios Waelz',
    catalogShotIds: [11, 9, 15],
    primaryImage: '/catalogo/zinc-nacional/shots/01_Hornos_Rotatorios_Waelz/009__DSC2588.jpg',
    primaryImageLabel: 'Ref. Catálogo #009 · Horno activo cálido',
    isConceptFrame: false,
    referenceImage: '/catalogo/zinc-nacional/shots/01_Hornos_Rotatorios_Waelz/011__DSC2540.jpg',
    referenceImageLabel: 'Ref. #011 · Exterior Horno Waelz',
    visualAction:
      'Corte de contrapicada exterior del Horno Waelz (#011/#015) a plano medio cinematográfico en 60fps del vaciado cálido de metal fundido en horno activo (#009), mostrando maestría técnica y seguridad.',
    cameraGear: 'Sony FX3 · 35mm/50mm f/1.8 · 60fps (slow motion sutil 40%)',
    lightingAudio: 'Contraste cálido real del horno. EPP térmico obligatorio para personal y distancia segura.',
    productionSource: 'Ref. Catálogo + Grabar',
  },
  {
    id: 'E04',
    blockId: 'B1',
    timecode: '0:15 – 0:20',
    durationSec: 5,
    title: 'Evolución tecnológica — Cuarto de Control SCADA',
    scriptLine: '«...No llegamos hasta aquí trabajando igual que ayer...»',
    locationName: '08. Cuartos de Control y Tableros Eléctricos',
    catalogShotIds: [77, 74],
    primaryImage: '/catalogo/zinc-nacional/shots/08_Cuartos_Control_y_Subestacion/077__DSC2511.jpg',
    primaryImageLabel: 'Ref. Catálogo #077 · Cabina SCADA con vista a planta',
    isConceptFrame: false,
    visualAction:
      'Over-the-shoulder (OTS) en cabina de control mirando monitores digitales SCADA mientras a través del ventanal se ve la planta Waelz operando; paneo corto que conecta directo con la voz del Entrevistado 1.',
    cameraGear: 'Sony FX3 · 24–35mm f/2.8 · Slider o gimbal lento',
    lightingAudio: 'Mezcla controlada de pantallas + ventanal (compensar rostro con Amaran 120W suave).',
    productionSource: 'Grabar en Planta',
  },

  // ================= BLOQUE 2 =================
  {
    id: 'E05',
    blockId: 'B2',
    timecode: '0:20 – 0:27',
    durationSec: 7,
    title: 'ENTREVISTA 1 — Operario / Ingeniero en Planta (A-Cam + B-Cam)',
    scriptLine: '«...Y esa evolución se vive aquí adentro. Cada detalle que cuidamos en la línea...»',
    locationName: '01. Hornos Waelz / 08. Cuarto de Control (Fondo con profundidad)',
    catalogShotIds: [79, 12],
    primaryImage: '/storyboard/zinc-nacional-75/sb_01_entrevista1.jpg',
    primaryImageLabel: 'VIÑETA STORYBOARD · Setup Entrevista 1 (Tercio Izquierdo)',
    isConceptFrame: true,
    referenceImage: '/catalogo/zinc-nacional/shots/08_Cuartos_Control_y_Subestacion/079_C6841.jpg',
    referenceImageLabel: 'Ref. Catálogo #079 · Técnico en planta',
    visualAction:
      'Entrevista a dos cámaras. Sujeto en tercio izquierdo mirando fuera de cámara hacia la derecha (entrevistador). Fondo industrial vivo desenfocado (f/1.8) con estructura Waelz o cabina limpia.',
    cameraGear: 'A-Cam: Sony FX3 (50mm f/1.8) · B-Cam: Sony A7 IV (85mm f/2.0)',
    lightingAudio: 'Amaran 600W con softbox + Amaran 120W de contra cálida. Audio: Sennheiser MKE 600 en boom + DJI Mic 3 respaldo.',
    productionSource: 'Entrevista (Grabar)',
    directorNote: 'Cuidar piso de ruido de planta: grabar en corredor techado o cabina con ventanal hacia los hornos.',
  },
  {
    id: 'E06',
    blockId: 'B2',
    timecode: '0:27 – 0:32',
    durationSec: 5,
    title: 'Precisión en línea — Grúa Viajera, Oxzinal y Supervisión',
    scriptLine: '«...nace de nuestro compromiso por brindar confianza...»',
    locationName: '02. Grúa Viajera · 03. Oxzinal · 09. Mantenimiento',
    catalogShotIds: [16, 27, 86],
    primaryImage: '/catalogo/zinc-nacional/shots/02_Grua_Viajera_y_Bandas/016_C1553.jpg',
    primaryImageLabel: 'Ref. Catálogo #016 · Grúa almeja cinematográfica',
    isConceptFrame: false,
    referenceImage: '/catalogo/zinc-nacional/shots/09_Talleres_Mantenimiento_y_Maquinaria/086_ZN_PROJ_HomenajeadosVideo1_Horizontal_0m42s.jpg',
    referenceImageLabel: 'Ref. #086 · Supervisión / registro técnico',
    visualAction:
      'Díptico ágil de B-Roll: (1) grúa viajera descendiendo en claro-oscuro cinematográfico (#016), (2) manos verificando llenado/muestra en Oxzinal (#027) y detalle del ingeniero anotando parámetros (#086).',
    cameraGear: 'Sony FX3 · 35mm f/1.4 (low light) · 60fps',
    lightingAudio: 'Luz industrial dramática natural. Respirador + lentes de seguridad en Oxzinal.',
    productionSource: 'Ref. Catálogo + Grabar',
  },
  {
    id: 'E07',
    blockId: 'B2',
    timecode: '0:32 – 0:36',
    durationSec: 4,
    title: 'Respaldo global — Almacén simétrico y Espuela Ferroviaria',
    scriptLine: '«...y respaldo a clientes de las más diversas industrias alrededor del mundo.»',
    locationName: '06. Almacén Producto Terminado · 05. Espuela Ferroviaria',
    catalogShotIds: [49, 48, 40],
    primaryImage: '/catalogo/zinc-nacional/shots/05_Vias_Ferrocarril_y_Tolvas/048__DSC2474.jpg',
    primaryImageLabel: 'Ref. Catálogo #048 · Locomotora Rail King en vías',
    isConceptFrame: false,
    referenceImage: '/catalogo/zinc-nacional/shots/06_Almacen_SuperSacos_y_Montacargas/049_C2113.jpg',
    referenceImageLabel: 'Ref. #049 · Montacargas CAT en almacén',
    visualAction:
      'Plano simétrico de montacargas CAT avanzando entre racks de producto terminado (#049), cortando a la locomotora naranja Rail King maniobrando vagones tolva entre árboles (#048) para comunicar exportación.',
    cameraGear: 'Sony FX3 · 24–70mm f/2.8 · Gimbal seguimiento frontal',
    lightingAudio: 'Interior limpio de almacén + exterior tarde en espuela ferroviaria.',
    productionSource: 'Grabar en Planta',
  },

  // ================= BLOQUE 3 =================
  {
    id: 'E08',
    blockId: 'B3',
    timecode: '0:36 – 0:42',
    durationSec: 6,
    title: 'Compuestos de zinc — Óxido, Sulfato y Lingotes',
    scriptLine: '«Esa es la clave. Porque hoy, ser un líder global en compuestos de zinc, como el óxido y sulfato...»',
    locationName: '03. Oxzinal · 04. Lingotes de Zinc · 07. Laboratorio',
    catalogShotIds: [35, 36, 65],
    primaryImage: '/catalogo/zinc-nacional/shots/03_Oxzinal_Silos_y_Envasadora/035__DSC2708.jpg',
    primaryImageLabel: 'Ref. Catálogo #035 · Sacos MAXIMO 360 (Óxido de Zinc)',
    isConceptFrame: false,
    referenceImage: '/catalogo/zinc-nacional/shots/07_Laboratorios_Calidad/065_IMG_1720.jpg',
    referenceImageLabel: 'Ref. #065 · Muestras de compuestos en lab',
    visualAction:
      'Tres detalles macro súper limpios y gráficos: (1) brillo metálico de bloques/lingotes de zinc (#037), (2) sacos estibados de Óxido de Zinc MAXIMO 360 (#035), (3) muestra de sulfato/óxido en frasco de laboratorio (#065).',
    cameraGear: 'Sony A7 IV · 85mm / macro · Slider motorizado corto',
    lightingAudio: 'Luz lateral controlada (Amaran 120W) para resaltar textura metálica y polvo blanco limpio.',
    productionSource: 'Grabar en Planta',
  },
  {
    id: 'E09',
    blockId: 'B3',
    timecode: '0:42 – 0:47',
    durationSec: 5,
    title: 'Capacidad productiva en escala — Silos y precisión técnica',
    scriptLine: '«...no se mide únicamente por la capacidad de producción...»',
    locationName: '16. Tomas Aéreas de la Planta · 08. Tableros',
    catalogShotIds: [165, 155, 76],
    primaryImage: '/catalogo/zinc-nacional/shots/16_Tomas_Aereas_Planta_Drone/165_DJI_20260626124640_0183_D.jpg',
    primaryImageLabel: 'Ref. Catálogo #165 · Silos blancos con dron cercano',
    isConceptFrame: false,
    visualAction:
      'Órbita aérea limpia alrededor de los silos blancos y naves (#165/#155), cortando en ritmo a plano cerrado de manos operando controles con precisión (#076).',
    cameraGear: 'DJI Air 3S (órbita media) + FX3 50mm detalle',
    lightingAudio: 'Luz de mañana/tarde con cielo azul limpio.',
    productionSource: 'Ref. Catálogo + Grabar',
  },
  {
    id: 'E10',
    blockId: 'B3',
    timecode: '0:47 – 0:53',
    durationSec: 6,
    title: 'Trípode de valor — Clientes, Comunidad y Ecosistema',
    scriptLine: '«...sino por la gran responsabilidad que asumimos con nuestros clientes, nuestra comunidad y nuestro ecosistema...»',
    locationName: '06. Almacén · 15. Campos ZN · 14. Vivero ZN',
    catalogShotIds: [55, 141, 121],
    primaryImage: '/catalogo/zinc-nacional/shots/14_Vivero_Zinc_Nacional/121__DSC0740.jpg',
    primaryImageLabel: 'Ref. Catálogo #121 · Vivero Zinc Nacional (Ecosistema)',
    isConceptFrame: false,
    referenceImage: '/catalogo/zinc-nacional/shots/15_Campos_Deportivos_y_Eventos/141__DSC3882.jpg',
    referenceImageLabel: 'Ref. #141 · Comunidad en campos con silos al fondo',
    visualAction:
      'Montaje sincronizado 1-a-1 con las tres palabras del guion: "clientes" → despacho impecable de tarimas (#055); "comunidad" → niños y familias felices en campos ZN (#141); "ecosistema" → manos sosteniendo planta verde en el Vivero (#121).',
    cameraGear: 'Sony FX3 · 35mm f/1.4 · 60fps para fluidez emocional',
    lightingAudio: 'Luz difusa natural bajo malla sombra del vivero y luz suave en exteriores.',
    productionSource: 'Ref. Catálogo + Grabar',
  },
  {
    id: 'E11',
    blockId: 'B3',
    timecode: '0:53 – 0:57',
    durationSec: 4,
    title: 'Puente visual hacia Entrevista 2',
    scriptLine: '«...Y es justo ahí donde enfocamos nuestra energía...»',
    locationName: '07. Laboratorios de Calidad / 14. Vivero ZN',
    catalogShotIds: [68, 125],
    primaryImage: '/catalogo/zinc-nacional/shots/07_Laboratorios_Calidad/068__DSC2906.jpg',
    primaryImageLabel: 'Ref. Catálogo #068 · Especialista en balanza de precisión',
    isConceptFrame: false,
    visualAction:
      'Seguimiento breve a la Ingeniera Ambiental / Calidad revisando una muestra o ingresando al laboratorio luminoso, preparando el corte natural a su entrevista.',
    cameraGear: 'Sony FX3 · 35mm f/1.8 · Gimbal suave',
    lightingAudio: 'Luz blanca limpia de laboratorio + relleno cálido en rostro.',
    productionSource: 'Grabar en Planta',
  },

  // ================= BLOQUE 4 =================
  {
    id: 'E12',
    blockId: 'B4',
    timecode: '0:57 – 1:04',
    durationSec: 7,
    title: 'ENTREVISTA 2 — Ingeniera Ambiental / Calidad (Tercio Derecho)',
    scriptLine: '«...En lograr que el desarrollo industrial camine de la mano con la naturaleza...»',
    locationName: '07. Laboratorio de Calidad (o ventanal hacia áreas verdes/vivero)',
    catalogShotIds: [71, 66],
    primaryImage: '/storyboard/zinc-nacional-75/sb_02_entrevista2.jpg',
    primaryImageLabel: 'VIÑETA STORYBOARD · Setup Entrevista 2 (Tercio Derecho)',
    isConceptFrame: true,
    referenceImage: '/catalogo/zinc-nacional/shots/07_Laboratorios_Calidad/071__DSC2977.jpg',
    referenceImageLabel: 'Ref. Catálogo #071 · Interior Laboratorio Calidad',
    visualAction:
      'Entrevista a dos cámaras encuadrada en tercio DERECHO (mirando ligeramente a la izquierda) para dar ritmo visual respecto a Entrevista 1. Fondo limpio de laboratorio y/o ventanal con vegetación iluminada.',
    cameraGear: 'A-Cam: Sony FX3 (50mm f/1.8) · B-Cam: Sony A7 IV (85mm f/2.0)',
    lightingAudio: 'Amaran 600W difusa (clave suave) + tubo LED RGB en blanco cálido de acento. MKE 600 + DJI Mic 3.',
    productionSource: 'Entrevista (Grabar)',
    directorNote: 'Espacio con aire acondicionado y excelente acústica; ideal grabar a media mañana del Día 2.',
  },
  {
    id: 'E13',
    blockId: 'B4',
    timecode: '1:04 – 1:09',
    durationSec: 5,
    title: 'Industria y naturaleza — Vivero ZN y Gestión Ambiental',
    scriptLine: '«...Nos regimos por las certificaciones internacionales más exigentes...»',
    locationName: '14. Vivero ZN · (Opcional: 18. Clarificador Cartoncillo)',
    catalogShotIds: [125, 128, 184],
    primaryImage: '/catalogo/zinc-nacional/shots/14_Vivero_Zinc_Nacional/125__DSC0822.jpg',
    primaryImageLabel: 'Ref. Catálogo #125 · Cuidado de especies en Vivero ZN',
    isConceptFrame: false,
    referenceImage: '/catalogo/zinc-nacional/shots/18_Planta_Cartoncillo_y_Clarificador/184_C7000.jpg',
    referenceImageLabel: 'Opcional validar: #184 · Clarificador agua (Cartoncillo)',
    visualAction:
      'Colaboradores cuidando y trasladando árboles nativos en el Vivero Zinc Nacional (#125/#128) con luz natural suave. Opcionalmente, si Sara y Lilia aprueban incluir Cartoncillo, toma del Clarificador de agua (#184).',
    cameraGear: 'Sony FX3 · 35mm f/1.4 · Gimbal lento',
    lightingAudio: 'Luz natural filtrada bajo malla sombra del vivero (8:00–9:30 am).',
    productionSource: 'Validar con Cliente',
    directorNote: 'Confirmar con Zinc Nacional si la Planta de Tratamiento de Agua (Cartoncillo) participa en este video.',
  },
  {
    id: 'E14',
    blockId: 'B4',
    timecode: '1:09 – 1:14',
    durationSec: 5,
    title: 'Rigor técnico y normativa — Espectrómetro, análisis y protocolos',
    scriptLine: '«...respetando cada normativa y sumando esfuerzos con las autoridades...»',
    locationName: '07. Laboratorios de Calidad · 13. Caseta de Seguridad',
    catalogShotIds: [70, 73, 113],
    primaryImage: '/catalogo/zinc-nacional/shots/07_Laboratorios_Calidad/070__DSC2946.jpg',
    primaryImageLabel: 'Ref. Catálogo #070 · Espectrómetro PerkinElmer',
    isConceptFrame: false,
    referenceImage: '/catalogo/zinc-nacional/shots/07_Laboratorios_Calidad/073_ZN_PROJ_HomenajeadosVideo2_Horizontal.jpg',
    referenceImageLabel: 'Ref. #073 · Prueba química de precisión',
    visualAction:
      'Secuencia de rigor y transparencia: especialista operando espectrómetro PerkinElmer (#070), prueba química de precisión en equipo (#073) y verificación de protocolo/monitoreo ordenado en caseta (#113).',
    cameraGear: 'Sony FX3 + A7 IV · 50mm y 85mm (detalles cerrados)',
    lightingAudio: 'Luz controlada de laboratorio; agregar superposición gráfica súper limpia (opcional) de sellos ISO si cliente los provee.',
    productionSource: 'Grabar en Planta',
  },
  {
    id: 'E15',
    blockId: 'B4',
    timecode: '1:14 – 1:18',
    durationSec: 4,
    title: 'Remate emocional Entrevista 2 — Corte a B-Cam cerrada',
    scriptLine: '«...No solo por cumplir con un estándar, sino porque aquí nos gusta hacer las cosas BIEN.»',
    locationName: '07. Laboratorio de Calidad',
    catalogShotIds: [71],
    primaryImage: '/storyboard/zinc-nacional-75/sb_02_entrevista2.jpg',
    primaryImageLabel: 'Corte a B-Cam 85mm en frase clave "hacer las cosas BIEN"',
    isConceptFrame: true,
    visualAction:
      'Corte intencional a cámara B (85mm plano medio cerrado) justo en "porque aquí nos gusta hacer las cosas BIEN", capturando convicción, cercanía y sonrisa auténtica.',
    cameraGear: 'Sony A7 IV · 85mm f/2.0 (B-Cam sincronizada)',
    lightingAudio: 'Mismo setup controlado de E12; pausa de 0.6s antes del regreso de Voz en Off.',
    productionSource: 'Entrevista (Grabar)',
  },

  // ================= BLOQUE 5 =================
  {
    id: 'E16',
    blockId: 'B5',
    timecode: '1:18 – 1:24',
    durationSec: 6,
    title: 'El legado se construye con personas — Rostros de toda la planta',
    scriptLine: '«Ese es verdaderamente el legado que forjamos a diario. Porque una historia como la nuestra no se sostiene sola; se construye con personas...»',
    locationName: '11. Oficinas · 10. Servicio Médico · 04. Lingotes',
    catalogShotIds: [103, 97, 38],
    primaryImage: '/catalogo/zinc-nacional/shots/11_Oficinas_y_Sala_Capacitacion/103_C6855.jpg',
    primaryImageLabel: 'Ref. Catálogo #103 · Equipo administrativo / técnico',
    isConceptFrame: false,
    referenceImage: '/catalogo/zinc-nacional/shots/10_Servicio_Medico_Salud/097__DSC2115.jpg',
    referenceImageLabel: 'Ref. #097 · Servicio Médico y bienestar',
    visualAction:
      'Ráfaga humana y cálida (3 tomas de ~2s): equipo colaborando en oficinas (#103), doctor en Servicio Médico cuidando la salud del personal (#097) y cuadrilla de planta en equipo (#038/#015).',
    cameraGear: 'Sony FX3 · 50mm f/1.4 · Retratos en movimiento suave (60fps)',
    lightingAudio: 'Amaran 120W de relleno suave en interiores para tonos de piel cálidos.',
    productionSource: 'Ref. Catálogo + Grabar',
  },
  {
    id: 'E17',
    blockId: 'B5',
    timecode: '1:24 – 1:30',
    durationSec: 6,
    title: 'Más de siete décadas — Transición Archivo Histórico → Presente',
    scriptLine: '«...Desde hace más de siete décadas...»',
    locationName: 'Archivo Histórico ZN (1951–1980) → 01. Planta Actual',
    catalogShotIds: [15, 162],
    primaryImage: '/storyboard/zinc-nacional-75/sb_03_legado_75anos.jpg',
    primaryImageLabel: 'VIÑETA STORYBOARD · Transición 1951 → 2026 (75 Años)',
    isConceptFrame: true,
    referenceImage: '/catalogo/zinc-nacional/shots/01_Hornos_Rotatorios_Waelz/015_ZN_PROJ_HomenajeadosVideo1_Horizontal.jpg',
    referenceImageLabel: 'Ref. #015 · Generación actual frente a planta',
    visualAction:
      'Recurso editorial con gran carga emotiva: 2–3 fotografías históricas de Zinc Nacional animadas con ligero efecto paralaje 2.5D / grano de cine, fundiendo mediante destello cálido hacia una toma moderna en 4K de colaboradores veteranos y jóvenes juntos.',
    cameraGear: 'Postproducción After Effects (paralaje 2.5D) + FX3 en planta actual',
    lightingAudio: 'Sube el tema musical emotivo; diseño sonoro sutil de transición.',
    productionSource: 'Validar con Cliente',
    directorNote: 'Pedir a Sara y Lilia 3–5 fotografías históricas de archivo en alta resolución de la fundación / primeras décadas.',
  },
  {
    id: 'E18',
    blockId: 'B5',
    timecode: '1:30 – 1:36',
    durationSec: 6,
    title: 'Comunidad y entorno — Campos Deportivos, Escuelas y Parque',
    scriptLine: '«...trabajamos siempre pensando en el bien de nuestras comunidades y desarrollando nuestro entorno...»',
    locationName: '15. Campos Deportivos ZN · 19. Escuelas y Parque Comunitario',
    catalogShotIds: [141, 135, 195, 202],
    primaryImage: '/catalogo/zinc-nacional/shots/15_Campos_Deportivos_y_Eventos/141__DSC3882.jpg',
    primaryImageLabel: 'Ref. Catálogo #141 · Niños en Campos ZN con silos al fondo',
    isConceptFrame: false,
    visualAction:
      'Plano amplio emotivo de niños y familias en los Campos Deportivos ZN con los silos al fondo (#141), enlazando con tomas horizontales nuevas en escuela "Apoyando la Educación" y entrega de plantas / mantenimiento de parque comunitario.',
    cameraGear: 'Sony FX3 · 35mm f/1.4 + DJI Air 3S · Grabar en 16:9 horizontal',
    lightingAudio: 'Luz de mañana o tarde (evitar mediodía). Nota: las tomas actuales de escuelas/parque en catálogo (#187–#203) están en 9:16 vertical, conviene levantar 2–3 planos limpios en 16:9.',
    productionSource: 'Grabar en Planta',
    directorNote: 'Importante: catálogo actual de Escuelas y Parque está en 9:16 vertical; programar captura horizontal 16:9 el Día 2.',
  },
  {
    id: 'E19',
    blockId: 'B5',
    timecode: '1:36 – 1:42',
    durationSec: 6,
    title: 'Paso cada vez más limpio y seguro',
    scriptLine: '«...asegurando que nuestro paso por el mundo sea cada vez más limpio y seguro...»',
    locationName: '12. Vialidades Arboladas · 13. Seguridad · 16. Aérea',
    catalogShotIds: [109, 118, 161],
    primaryImage: '/catalogo/zinc-nacional/shots/12_Accesos_Exteriores_y_Camiones/109_C1705.jpg',
    primaryImageLabel: 'Ref. Catálogo #109 · Corredor verde y arbolado en planta',
    isConceptFrame: false,
    referenceImage: '/catalogo/zinc-nacional/shots/13_Caseta_Seguridad_y_Filtros/118__DSC1139.jpg',
    referenceImageLabel: 'Ref. #118 · Equipo de seguridad industrial',
    visualAction:
      'Tomas luminosas que refuerzan limpieza y seguridad: corredor verde arbolado interior (#109), saludo/protocolo de seguridad con equipo EPP (#118) y paneo aéreo amplio viendo la planta rodeada de árboles y cielo despejado (#161).',
    cameraGear: 'Sony FX3 (35mm) + DJI Air 3S',
    lightingAudio: 'Luz natural limpia; corrección de color cálida y nítida (Alister V-Look).',
    productionSource: 'Ref. Catálogo + Grabar',
  },
  {
    id: 'E20',
    blockId: 'B5',
    timecode: '1:42 – 1:48',
    durationSec: 6,
    title: 'Trasciende puertas — Secuencia Lifestyle "En tu vida diaria"',
    scriptLine: '«...Hoy, al celebrar 75 años, ese compromiso trasciende nuestras puertas para acompañarte en tu vida diaria; porque hoy más que nunca...»',
    locationName: 'Exteriores / Vida Cotidiana (Stock licenciado o micro-rodaje)',
    catalogShotIds: [],
    primaryImage: '/storyboard/zinc-nacional-75/sb_04_vida_diaria.jpg',
    primaryImageLabel: 'VIÑETA STORYBOARD · 4 usos cotidianos del zinc',
    isConceptFrame: true,
    visualAction:
      'Montaje rítmico de 4 micro-escenas luminosas (~1.5s c/u) conectando el zinc con la vida diaria: (1) llanta rodando sobre carretera al amanecer (caucho/hule), (2) manos cuidando cultivos verdes (agricultura/sulfato), (3) mesa de hogar con cerámica y muros luminosos (cerámica/pinturas), (4) familia sonriendo al aire libre (cuidado de la piel/salud).',
    cameraGear: 'Clips licenciados 4K (Artgrid/Storyblocks) colorizados al mismo LUT o micro-rodaje local',
    lightingAudio: 'Clímax musical optimista y cercano; transiciones suaves por movimiento.',
    productionSource: 'Lifestyle / Stock',
    directorNote: 'Esta secuencia da un salto cinematográfico brutal y explica sin ser técnico por qué el zinc está en todas partes.',
  },

  // ================= BLOQUE 6 =================
  {
    id: 'E21',
    blockId: 'B6',
    timecode: '1:48 – 1:51',
    durationSec: 3,
    title: 'CIERRE 1/3 — Colaborador Planta a cámara: «...nuestro zinc...»',
    scriptLine: '«...nuestro zinc...»',
    locationName: '04. Área de Lingotes / Bloques de Zinc',
    catalogShotIds: [37],
    primaryImage: '/storyboard/zinc-nacional-75/sb_05_cierre_3colaboradores.jpg',
    primaryImageLabel: 'VIÑETA STORYBOARD · Trío de cierre directo a cámara',
    isConceptFrame: true,
    referenceImage: '/catalogo/zinc-nacional/shots/04_Patio_Lingotes_Zinc/037_C1720.jpg',
    referenceImageLabel: 'Ref. #037 · Locación real de lingotes de zinc',
    visualAction:
      'Colaborador veterano de operación (casco blanco, uniforme limpio) mirando directo al lente con sonrisa orgullosa frente a las estibas brillantes de lingotes de zinc.',
    cameraGear: 'Sony FX3 · 50mm f/1.4 · Cámara en tripié a altura de ojos',
    lightingAudio: 'Rebote suave + luz natural de tarde. Audio directo limpio con MKE 600 + DJI Mic 3.',
    productionSource: 'Entrevista (Grabar)',
  },
  {
    id: 'E22',
    blockId: 'B6',
    timecode: '1:51 – 1:53',
    durationSec: 2,
    title: 'CIERRE 2/3 — Colaboradora Lab a cámara: «...está en todas partes...»',
    scriptLine: '«...está en todas partes...»',
    locationName: '07. Laboratorio de Calidad',
    catalogShotIds: [71],
    primaryImage: '/catalogo/zinc-nacional/shots/07_Laboratorios_Calidad/071__DSC2977.jpg',
    primaryImageLabel: 'Ref. Catálogo #071 · Locación real Laboratorio',
    isConceptFrame: false,
    visualAction:
      'Corte ágil al mismo tamaño de plano (match-cut a altura de ojos): especialista mujer en laboratorio luminoso mirando a cámara con sonrisa cálida.',
    cameraGear: 'Sony FX3 · 50mm f/1.4 · Match-cut idéntico a E21',
    lightingAudio: 'Amaran 120W suave de relleno; mismo nivel vocal y cadencia que E21.',
    productionSource: 'Entrevista (Grabar)',
  },
  {
    id: 'E23',
    blockId: 'B6',
    timecode: '1:53 – 1:56',
    durationSec: 3,
    title: 'CIERRE 3/3 — Colaborador(es) Exterior: «...trabajando para ti.»',
    scriptLine: '«...trabajando para ti.»',
    locationName: '14. Vivero ZN / 15. Campos Deportivos (con montaña atrás)',
    catalogShotIds: [128, 135],
    primaryImage: '/catalogo/zinc-nacional/shots/14_Vivero_Zinc_Nacional/128__DSC0922.jpg',
    primaryImageLabel: 'Ref. Catálogo #128 · Colaboradores en entorno verde ZN',
    isConceptFrame: false,
    visualAction:
      'Tercer corte al mismo eje visual: colaborador (o pareja de colaboradores) en exterior verde con la planta y montañas suaves atrás, rematando con calidez genuina: «...trabajando para ti.»',
    cameraGear: 'Sony FX3 · 50mm f/1.4 · Match-cut a altura de ojos',
    lightingAudio: 'Luz de hora dorada o difusa de vivero; grabar 3 tomas de cada colaborador variando ritmo para empatar en edición.',
    productionSource: 'Entrevista (Grabar)',
  },
  {
    id: 'E24',
    blockId: 'B6',
    timecode: '1:56 – 2:00',
    durationSec: 4,
    title: 'PACKSHOT FINAL — Logo Zinc Nacional · 75 Años',
    scriptLine: '[Gráfico en pantalla: ZINC NACIONAL · 75 AÑOS · Trabajando para ti]',
    locationName: '16. Tomas Aéreas de la Planta (Atardecer)',
    catalogShotIds: [170],
    primaryImage: '/storyboard/zinc-nacional-75/sb_06_packshot_75anos.jpg',
    primaryImageLabel: 'VIÑETA STORYBOARD · Packshot aéreo 75 Años',
    isConceptFrame: true,
    referenceImage: '/catalogo/zinc-nacional/shots/16_Tomas_Aereas_Planta_Drone/170_ZN_PROJ_HomenajeadosVideo2_Horizontal.jpg',
    referenceImageLabel: 'Ref. #170 · Atardecer real sobre Zinc Nacional',
    visualAction:
      'Elevación lenta y majestuosa en dron sobre la planta iluminada al atardecer frente a las montañas de Monterrey; viñeta suave en cielo superior donde se revela el logotipo oficial de Zinc Nacional + emblema conmemorativo 75 Años.',
    cameraGear: 'DJI Air 3S (pull-back & tilt-up suave) + animación limpia de logotipo en After Effects',
    lightingAudio: 'Cierre musical resolutivo y cálido con cola natural de 1.5s.',
    productionSource: 'Ref. Catálogo + Grabar',
  },
];

export const SHOOT_DAYS: ShootDayPlan[] = [
  {
    day: 'Día 1',
    title: 'Planta Industrial, Logística y Entrevista 1',
    subtitle: 'Enfoque en escala industrial, procesos clave, producto y testimonio operativo.',
    slots: [
      {
        time: '07:00 – 08:15',
        zone: 'Exteriores Planta · Dron + Explanada',
        scenes: ['E01', 'E02', 'E09'],
        focus: 'Vuelo DJI Air 3S en primera luz dorada (apertura y silos) + caminata de colaboradores en explanada arbolada.',
        gearNotes: 'DJI Air 3S (3 baterías) · Sony FX3 + 35mm f/1.4 en gimbal.',
      },
      {
        time: '08:30 – 10:30',
        zone: 'Cuarto de Control SCADA + Setup Entrevista 1',
        scenes: ['E04', 'E05'],
        focus: 'B-Roll en cabina SCADA mirando planta Waelz + Entrevista 1 completa a 2 cámaras (Operario/Ingeniero).',
        gearNotes: 'FX3 (50mm) + A7 IV (85mm) · Amaran 600W + 120W · MKE 600 + DJI Mic 3 · DJI Power 1000 V2.',
      },
      {
        time: '10:45 – 13:00',
        zone: 'Hornos Waelz · Grúa Viajera · Oxzinal',
        scenes: ['E03', 'E06', 'E08'],
        focus: 'Metal fundido en horno activo (60fps), grúa almeja, envasadora MAXIMO 360 y macro de producto.',
        gearNotes: 'EPP completo + respirador en Oxzinal. Lentes f/1.4–f/2.8.',
      },
      {
        time: '14:30 – 16:30',
        zone: 'Almacén Producto Terminado · Lingotes · Espuela',
        scenes: ['E07', 'E08', 'E21'],
        focus: 'Montacargas CAT en pasillo simétrico, macro lingotes, locomotora Rail King y Cierre 1/3 a cámara frente a lingotes.',
        gearNotes: 'Tripié fijo 50mm a altura de ojos para match-cut de cierre (E21).',
      },
    ],
  },
  {
    day: 'Día 2',
    title: 'Calidad, Sustentabilidad, Comunidad y Entrevista 2',
    subtitle: 'Enfoque humano, ambiental, certificaciones, exteriores comunitarios y atardecer final.',
    slots: [
      {
        time: '08:00 – 09:30',
        zone: 'Vivero Zinc Nacional · Vialidades Verdes',
        scenes: ['E10', 'E13', 'E19', 'E23'],
        focus: 'Aprovechar luz difusa de mañana en Vivero ZN (plantas, manos, equipo) + Cierre 3/3 a cámara en entorno verde.',
        gearNotes: 'Sony FX3 (35mm + 50mm) · MKE 600 para línea final "trabajando para ti".',
      },
      {
        time: '09:45 – 12:00',
        zone: 'Laboratorio de Calidad + Setup Entrevista 2',
        scenes: ['E11', 'E12', 'E14', 'E15', 'E22'],
        focus: 'Entrevista 2 a 2 cámaras (Ingeniera Ambiental/Calidad) + B-Roll PerkinElmer/balanzas + Cierre 2/3 en lab.',
        gearNotes: 'FX3 (50mm) + A7 IV (85mm) · Amaran 600W + 120W · MKE 600 + DJI Mic 3.',
      },
      {
        time: '12:15 – 13:30',
        zone: 'Oficinas · Servicio Médico · Caseta de Seguridad',
        scenes: ['E14', 'E16', 'E19'],
        focus: 'Retratos cálidos en movimiento de colaboradores (oficinas, médico, vigilancia) para bloque "se construye con personas".',
        gearNotes: 'Amaran 120W de relleno portátil + 50mm f/1.4.',
      },
      {
        time: '15:00 – 17:45',
        zone: 'Campos Deportivos · Escuela/Parque (16:9) · Dron Atardecer',
        scenes: ['E18', 'E24'],
        focus: 'Levantar tomas horizontales 16:9 en escuela/parque comunitario y campos ZN (opcional Clarificador Cartoncillo) + Dron atardecer Packshot 75 Años.',
        gearNotes: 'DJI Air 3S + FX3 gimbal. Confirmar permiso escolar y horario de luz dorada.',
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
      'Definir con Sara y Lilia: (1) Operario/Ingeniero de planta con buena dicción y cercanía, (2) Ingeniera Ambiental o de Calidad, y (3) tres colaboradores de distintas áreas para completar la frase final a cámara.',
    affectsScenes: 'E05, E12, E15, E21–E23',
  },
  {
    id: 'V2',
    priority: 'Alta',
    topic: 'Fotografías históricas de archivo (1950s–1980s)',
    detail:
      'Confirmar si Zinc Nacional cuenta con 3 a 5 fotos históricas en buena resolución para la transición de "más de siete décadas" (si no hubiera archivo, resolvemos esa transición con generaciones de colaboradores actuales).',
    affectsScenes: 'E17',
  },
  {
    id: 'V3',
    priority: 'Alta',
    topic: '¿Incluir Planta Cartoncillo / Clarificador de Agua?',
    detail:
      'En el catálogo quedó separado Cartoncillo. Validar si el Clarificador de Agua (#184) se incluye en el bloque ambiental o si el video de 75 años se mantiene 100% dentro de Planta Zinc Nacional.',
    affectsScenes: 'E13',
  },
  {
    id: 'V4',
    priority: 'Media',
    topic: 'Secuencia "Vida diaria" (Llantas, Agricultura, Hogar, Piel)',
    detail:
      'Aprobar uso de banco de video 4K licenciado (colorizado al mismo look de planta) para la ráfaga de 6 segundos de aplicaciones cotidianas del zinc, evitando costos de 4 locaciones lifestyle externas.',
    affectsScenes: 'E20',
  },
  {
    id: 'V5',
    priority: 'Media',
    topic: 'Permisos de vuelo Dron (DJI Air 3S) y Escuela en 16:9',
    detail:
      'Las tomas actuales de Escuelas y Parque en el catálogo están en 9:16 vertical; conviene gestionar acceso breve para grabar 2–3 planos horizontales 16:9 limpios y permiso de vuelo en hora dorada.',
    affectsScenes: 'E01, E18, E24',
  },
  {
    id: 'V6',
    priority: 'Media',
    topic: 'Voz en Off (Fiverr) y versión oficial del Logo 75 Años',
    detail:
      'Confirmar si la VO conversacional será masculina o femenina (para contrastar con Entrevista 1 y 2) y solicitar vectores editables del logotipo conmemorativo "75 Años Zinc Nacional".',
    affectsScenes: 'B1, B3, B5, E24',
  },
];
