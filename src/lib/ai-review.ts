import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { GoogleGenAI } from '@google/genai';
import { createR2PresignedDownloadUrl, resolveLocalMediaPath } from './storage';
import type { AiReviewRule, Asset, AssetVersion } from './types';

export interface AiFinding {
  timestamp_sec: number | null;
  page_number?: number | null;
  category: string;
  severity: 'alta' | 'media' | 'baja';
  comment: string;
}

export interface AiReviewResult {
  summary: string;
  findings: AiFinding[];
  model: string;
}

export type AiProgressCallback = (event: {
  phase: 'downloading' | 'uploading' | 'processing' | 'analyzing' | 'saving';
  step: number;
  totalSteps: number;
  label: string;
  detail?: string;
  percent: number;
}) => void;

const DEFAULT_AI_REVIEW_MODEL = process.env.GEMINI_REVIEW_MODEL?.trim() || 'gemini-helium';

const BASE_DIRECTOR_DP_GUIDELINES = [
  'MIRADA PRINCIPAL — DIRECTOR DE FOTOGRAFÍA Y REALIZADOR COMERCIAL: Evalúa cada plano como un cineasta comercial práctico (videos de marca, corporativos, eventos y recaps), NO como crítico de cine de arte pretencioso ni como corrector obsesivo de gráficos. Responde siempre en español de México, directo y accionable para el editor.',
  '1. PRESENCIA HUMANA, ROSTROS Y VALOR REAL DE LA TOMA ("La gente quiere ver gente"): Prioriza evaluar si en cada plano realmente pasa algo con valor visual o emocional. Busca rostros visibles, expresiones genuinas, sonrisas, miradas y acciones concretas. Señala tomas "muertas" o vacías donde no ocurre nada relevante, sujetos de espaldas o tapados sin intención, gestos incómodos/distraídos, o cortes que entran antes o salen justo antes del momento bueno (ej. cortar justo antes de una sonrisa o dejar tiempo muerto).',
  '2. COMPOSICIÓN Y ENCUADRE PRÁCTICO: Detecta fallas reales de encuadre — cabezas o barbillas cortadas por accidente, exceso de aire arriba (headroom desperdiciado), sujetos mal ubicados sin intención, horizontes notoriamente caídos, o fondos muy distractores que chocan directamente detrás de un rostro.',
  '3. MOVIMIENTO DE CÁMARA, ESTABILIDAD Y FOCO: Detecta movimientos torpes o dudosos — arranques o frenones bruscos de gimbal/paneo, micro-vibración molesta, re-encuadres que se colaron en el corte, cámara "buscando" sujeto, o desenfoques evidentes en el rostro/sujeto principal (NO confundir con bokeh intencional).',
  '4. RITMO DINÁMICO Y DURACIÓN DE TOMAS (PROMEDIO DEL CORTE + REGLA ~2 s): Antes de evaluar, calcula mentalmente el ritmo promedio de duración por plano que lleva este video. Como referencia editorial de MANGOAMARGO, en cortes dinámicos (reels, recaps, comerciales) las tomas suelen durar máximo ~2 segundos (salvo entrevistas, locuciones clave o planos hero con evolución clara). Señala: (a) tomas excesivamente largas que rompen el promedio del video o se estiran sin nueva acción (indica cuántos segundos aprox. dura vs. el ritmo del corte), (b) tomas demasiado breves o flash frames (< 0.4 s) donde el ojo no alcanza a leer qué pasó (salvo montajes rítmicos claramente intencionales al beat), y (c) saltos bruscos/jump cuts accidentales o planos repetitivos seguidos.',
  '5. AUDIO Y HOMOGENEIDAD DE VOCES: Escucha toda la pista con atención de ingeniero de postproducción. Verifica que TODAS las voces (locución, entrevistas, testimonios) tengan un volumen correcto, claro y HOMOGÉNEO entre sí; señala cualquier voz que se escuche más baja, se pierda debajo de la música, tenga picos/cambios bruscos de nivel respecto a la voz anterior, cortes secos de locución o ruido de fondo evidente.',
  '6. ORTOGRAFÍA REAL EN TEXTOS Y GRÁFICOS: Revisa con lupa ortografía, acentos, signos de puntuación, nombres propios, cifras y concordancia en todos los títulos, subtítulos y plecas en pantalla. Reporta errores reales de escritura o textos genuinamente ilegibles durante toda su duración.',
  '7. COLOR Y MARCA (SOLO ERRORES GRAVES): En color/exposición reporta ÚNICAMENTE clips que evidentemente quedaron en S-Log3 plano sin colorizar, tomas gravemente quemadas/oscuras donde se pierde el rostro o saltos drásticos de temperatura entre planos consecutivos de la misma escena. En marca/EPP (cuando el cliente sea industrial) reporta logotipos antiguos/rotos o EPP notoriamente dañado.',
];

const ANTI_NITPICK_RULES = [
  'PROHIBIDO marcar encimes momentáneos (< 1.5 s) de textos, plecas o gráficos con el fondo si la palabra sigue leyéndose bien y la toma fluye sin problema.',
  'PROHIBIDO inventar notas cosméticas de exposición ("ligeramente subexpuesta", "subir un poco sombras") cuando la toma está bien expuesta y clara.',
  'PROHIBIDO criticar colores festivos, destellos, estrellas o transiciones creativas por "salirse de la paleta corporativa" cuando el video es de evento, aniversario o celebración.',
  'PROHIBIDO rellenar comentarios para cumplir cuota. Si una sección funciona bien, NO inventes ajustes. Entrega solo hallazgos de verdadero impacto cinematográfico y editorial.',
];

function normalizeMimeForGemini(mime: string, mediaType: Asset['media_type']): string {
  const lower = (mime || '').toLowerCase();
  if (mediaType === 'pdf' || lower === 'application/pdf') return 'application/pdf';
  if (mediaType === 'image') {
    if (lower.startsWith('image/')) return lower;
    return 'image/jpeg';
  }
  if (lower === 'video/quicktime') return 'video/mov';
  if (lower.startsWith('video/')) return lower;
  return 'video/mp4';
}

async function materializeMediaToTempFile(version: AssetVersion): Promise<{
  filePath: string;
  cleanup: () => void;
}> {
  if (version.storage_driver === 'local') {
    const localPath = resolveLocalMediaPath(version.storage_key.split('/'));
    if (!localPath) {
      throw new Error('No se encontró el archivo multimedia local para analizar.');
    }
    return { filePath: localPath, cleanup: () => {} };
  }

  let downloadUrl = version.media_url;
  if (version.storage_driver === 'r2') {
    downloadUrl = await createR2PresignedDownloadUrl(version.storage_key);
  }

  const res = await fetch(downloadUrl);
  if (!res.ok || !res.body) {
    throw new Error(`No se pudo descargar el archivo desde almacenamiento (${res.status}).`);
  }

  const ext = path.extname(version.original_filename || '') || '.mp4';
  const tmpPath = path.join(
    os.tmpdir(),
    `mango-ai-${version.id}-${Date.now()}${ext.replace(/[^a-zA-Z0-9.]/g, '')}`
  );

  // Stream straight to /tmp without buffering huge 4K files into RAM
  const nodeReadable = Readable.fromWeb(res.body as unknown as import('node:stream/web').ReadableStream);
  await pipeline(nodeReadable, fs.createWriteStream(tmpPath));

  return {
    filePath: tmpPath,
    cleanup: () => {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // ignore cleanup errors
      }
    },
  };
}

function buildReviewPrompt(input: {
  asset: Asset;
  version: AssetVersion;
  focusAreas: string[];
  scriptText?: string;
  customInstruction?: string;
  rules: AiReviewRule[];
  calibrationExamples: Array<{
    client_name: string;
    asset_title: string;
    timestamp_sec: number | null;
    body: string;
  }>;
}): string {
  const globalRules = input.rules.filter((r) => !r.client_id);
  const clientRules = input.rules.filter((r) => Boolean(r.client_id));

  const lines: string[] = [
    `Eres el Director de Fotografía y Realizador Senior de Control de Calidad (Mango AI) de la agencia MANGOAMARGO (David Blanco).`,
    `Vas a revisar la entrega "${input.asset.title}" (${input.version.label}, archivo: ${input.version.original_filename})`,
    `Cliente: ${input.asset.client_name || 'N/D'} | Proyecto: ${input.asset.project_name || 'N/D'} | Tipo: ${input.asset.media_type.toUpperCase()}.`,
  ];

  if (input.version.duration_seconds) {
    lines.push(`Duración aproximada: ${Math.round(input.version.duration_seconds)} segundos (${input.version.fps} fps).`);
  }

  lines.push('', '=== CRITERIO DE DIRECCIÓN DE FOTOGRAFÍA Y MONTAJE (MANGOAMARGO) ===');
  BASE_DIRECTOR_DP_GUIDELINES.forEach((g) => lines.push(g));

  lines.push('', '=== REGLAS ESTRICTAS ANTI-FALSOS-POSITIVOS (OBLIGATORIAS) ===');
  ANTI_NITPICK_RULES.forEach((r) => lines.push(`- ${r}`));

  if (input.focusAreas.length > 0) {
    lines.push('', `=== ÁREAS DE ENFOQUE SOLICITADAS PARA ESTA REVISIÓN ===`);
    lines.push(input.focusAreas.join(' · '));
  }

  if (globalRules.length > 0) {
    lines.push('', '=== REGLAS APRENDIDAS GLOBALES DE DAVID (PRIORIDAD ALTA) ===');
    globalRules.forEach((r) => lines.push(`- [${r.category}] ${r.rule_text}`));
  }

  if (clientRules.length > 0) {
    lines.push(
      '',
      `=== REGLAS APRENDIDAS ESPECÍFICAS PARA ${String(input.asset.client_name || 'ESTE CLIENTE').toUpperCase()} (PRIORIDAD MÁXIMA) ===`
    );
    clientRules.forEach((r) => lines.push(`- [${r.category}] ${r.rule_text}`));
  }

  if (input.calibrationExamples.length > 0) {
    lines.push(
      '',
      '=== EJEMPLOS REALES DE COMENTARIOS ANTERIORES DE DAVID (IMITA ESTE NIVEL DE CRITERIO, TONO Y CONCISIÓN) ==='
    );
    input.calibrationExamples.slice(0, 12).forEach((ex) => {
      const ts = ex.timestamp_sec != null ? `@${Math.round(ex.timestamp_sec)}s` : 'general';
      lines.push(`- (${ex.client_name} · ${ts}): "${ex.body.replace(/\s+/g, ' ').slice(0, 220)}"`);
    });
  }

  if (input.scriptText?.trim()) {
    lines.push(
      '',
      '=== GUION / BRIEF DE REFERENCIA PROPORCIONADO POR DAVID ===',
      'Verifica fielmente que la locución, textos en pantalla y estructura visual respeten este guion:',
      input.scriptText.trim().slice(0, 12000)
    );
  }

  if (input.customInstruction?.trim()) {
    lines.push('', '=== INSTRUCCIÓN ADICIONAL DE DAVID PARA ESTA PASADA ===', input.customInstruction.trim());
  }

  lines.push(
    '',
    '=== ESTILO OBLIGATORIO DE CADA NOTA (ULTRA CONCISO Y AL GRANO) ===',
    '- Escribe como un director ocupado dando notas rápidas y clarísimas a su editor. NADA de párrafos largos ni explicaciones redundantes.',
    '- Estructura SIEMPRE en 2 líneas cortas (salto de línea \\n entre ellas):',
    '  Línea 1 — VEREDICTO INMEDIATO (2 a 5 palabras): usa etiquetas directas como:',
    '    • "Cambiar toma" (cuando el plano en sí no sirve: gente de espaldas, desenfocado, toma muerta)',
    '    • "Cambiar momento del clip" (cuando el clip es bueno pero el editor dejó segundos muertos/flojos en vez del mejor instante con sonrisa o acción)',
    '    • "Recortar plano" (cuando dura de más frente al ritmo ~2 s / promedio del video)',
    '    • "Subir / emparejar voz", "Corregir ortografía", "Estabilizar / cortar inicio", etc.',
    '  Línea 2 — POR QUÉ / ACCIÓN (máximo 10 a 16 palabras; solo extiéndete un poco más si requiere precisión técnica o rango de tiempo como 00:14–00:18).',
    '- Ejemplo MALO (muy largo): "Los brigadistas caminando hacia las carpas aparecen casi todos de espaldas durante todo el plano. Como no se aprecian rostros ni una acción clara, funciona mejor sustituirla por una toma donde interactúen o avancen hacia cámara."',
    '- Ejemplo BUENO (corto y al grano):',
    '  "Cambiar toma\\nBrigadistas de espaldas sin rostros; usar plano de frente interactuando."',
    '- Ejemplo BUENO 2:',
    '  "Cambiar momento del clip\\nEntra 1 s antes de la sonrisa; recorrer el in para abrir directo en la expresión."',
    '',
    '=== PRECISIÓN MILIMÉTRICA DE TIMECODE (CRÍTICO) ===',
    '- Verifica el SEGUNDO EXACTO donde arranca la toma o aparece el problema visual/auditivo en el timeline real del video (de 0 hasta el final exacto).',
    '- PROHIBIDO redondear a múltiplos de 5 o 10 (ej. NO pongas 20 o 25 aproximado si el plano arranca en el segundo 23).',
    '- El campo "timestamp_sec" debe apuntar al INICIO EXACTO del plano o instante exacto del detalle (ej. si la toma dura de 00:23 a 00:26, pon timestamp_sec: 23, NO 25).',
    '- Si dentro del texto citas un rango (ej. 00:23–00:26), "timestamp_sec" DEBE coincidir exactamente con el segundo inicial (23).',
    '',
    '=== FORMATO DE RESPUESTA OBLIGATORIO ===',
    'Devuelve únicamente un JSON válido con:',
    '- "summary": resumen ejecutivo breve (máx. 2 líneas) desde la perspectiva de Director de Fotografía y Editor.',
    '- "findings": arreglo ordenado cronológicamente con entre 2 y 10 hallazgos de ALTO IMPACTO REAL (priorizando encuadre, rostros, mejor momento del clip, ritmo ~2 s y audio parejo; nunca inventes errores menores para rellenar).',
    input.asset.media_type === 'video'
      ? '  Cada hallazgo debe incluir "timestamp_sec" (segundo exacto donde ocurre el plano/corte), "category" (Encuadre / Rostros | Acción / Toma | Cámara / Foco | Ritmo / Corte | Audio | Color / S-Log3 | Marca / EPP | Gráficos / Texto), "severity" ("alta" | "media" | "baja") y "comment" (siguiendo estrictamente el formato ultra conciso de 2 líneas: Veredicto\\nMotivo breve, sin prefijos entre corchetes).'
      : input.asset.media_type === 'pdf'
        ? '  Cada hallazgo debe incluir "page_number" (número de página 1-indexado), "timestamp_sec": null, "category", "severity" y "comment".'
        : '  Cada hallazgo debe incluir "timestamp_sec": null, "category", "severity" y "comment".'
  );

  return lines.join('\n');
}

export async function runGeminiMediaReview(input: {
  asset: Asset;
  version: AssetVersion;
  focusAreas: string[];
  scriptText?: string;
  customInstruction?: string;
  rules: AiReviewRule[];
  calibrationExamples: Array<{
    client_name: string;
    asset_title: string;
    timestamp_sec: number | null;
    body: string;
  }>;
  onProgress?: AiProgressCallback;
}): Promise<AiReviewResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'Falta la variable GEMINI_API_KEY en Vercel (Settings → Environment Variables) y hacer Redeploy.'
    );
  }

  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 240_000 } });
  const mimeType = normalizeMimeForGemini(input.version.mime_type, input.asset.media_type);
  const prompt = buildReviewPrompt(input);
  const sizeMb = (input.version.file_size / (1024 * 1024)).toFixed(1);

  input.onProgress?.({
    phase: 'downloading',
    step: 1,
    totalSteps: 5,
    label: 'Obteniendo archivo maestro desde la nube',
    detail: `${input.version.original_filename} (${sizeMb} MB)`,
    percent: 14,
  });

  const { filePath, cleanup } = await materializeMediaToTempFile(input.version);
  let uploadedFileName: string | null = null;

  try {
    input.onProgress?.({
      phase: 'uploading',
      step: 2,
      totalSteps: 5,
      label: 'Transfiriendo medio a Gemini',
      detail: 'Subiendo de forma segura a los servidores de análisis…',
      percent: 34,
    });

    const uploaded = await ai.files.upload({
      file: filePath,
      config: {
        mimeType,
        displayName: `${input.asset.title} (${input.version.label})`.slice(0, 120),
      },
    });

    if (!uploaded.name || !uploaded.uri) {
      throw new Error('Gemini Files API no devolvió URI del archivo subido.');
    }
    uploadedFileName = uploaded.name;

    // Wait for video/file processing to reach ACTIVE state
    let fileState = uploaded.state;
    let polls = 0;
    while (fileState === 'PROCESSING' && polls < 45) {
      input.onProgress?.({
        phase: 'processing',
        step: 3,
        totalSteps: 5,
        label: 'Decodificando fotogramas y pista de audio',
        detail: `Preparando timeline en Gemini (${polls * 2}s)…`,
        percent: Math.min(62, 46 + polls * 2),
      });
      await new Promise((r) => setTimeout(r, 2000));
      const info = await ai.files.get({ name: uploadedFileName });
      fileState = info.state;
      polls++;
      if (fileState === 'FAILED') {
        throw new Error('Gemini no pudo procesar este archivo de video. Verifica el formato MP4/MOV.');
      }
    }
    if (fileState === 'PROCESSING') {
      throw new Error('El video tardó demasiado en procesarse en Gemini. Intenta con un archivo más ligero o vuelve a intentar.');
    }

    input.onProgress?.({
      phase: 'analyzing',
      step: 4,
      totalSteps: 5,
      label: 'Evaluando encuadre, audio, ritmo y criterio MANGO',
      detail: `Aplicando ${input.rules.length} regla(s) aprendidas + tus ejemplos previos…`,
      percent: 76,
    });

    const videoRes =
      input.version.duration_seconds && input.version.duration_seconds > 180 ? 'low' : 'medium';

    const mediaBlock =
      input.asset.media_type === 'video'
        ? {
            type: 'video' as const,
            uri: uploaded.uri,
            mime_type: mimeType,
            resolution: videoRes as 'low' | 'medium',
          }
        : input.asset.media_type === 'pdf'
          ? { type: 'document' as const, uri: uploaded.uri, mime_type: 'application/pdf' }
          : { type: 'image' as const, uri: uploaded.uri, mime_type: mimeType };

    const interaction = await ai.interactions.create({
      model: DEFAULT_AI_REVIEW_MODEL,
      store: false,
      generation_config: {
        thinking_level: 'medium',
      },
      input: [mediaBlock, { type: 'text', text: prompt }],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          required: ['summary', 'findings'],
          properties: {
            summary: { type: 'string' },
            findings: {
              type: 'array',
              items: {
                type: 'object',
                required: ['category', 'severity', 'comment'],
                properties: {
                  timestamp_sec: { type: ['number', 'null'] },
                  page_number: { type: ['integer', 'null'] },
                  category: { type: 'string' },
                  severity: { type: 'string', enum: ['alta', 'media', 'baja'] },
                  comment: { type: 'string' },
                },
              },
            },
          },
        },
      },
    });

    const rawText = (interaction.output_text || '').trim();
    if (!rawText) {
      throw new Error('Gemini devolvió una respuesta vacía.');
    }

    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();

    const parsed = JSON.parse(cleaned) as {
      summary?: string;
      findings?: Array<{
        timestamp_sec?: number | null;
        page_number?: number | null;
        category?: string;
        severity?: string;
        comment?: string;
      }>;
    };

    const maxDurationSec = input.version.duration_seconds || null;
    const findings: AiFinding[] = (parsed.findings || [])
      .filter((f) => typeof f.comment === 'string' && f.comment.trim().length > 0)
      .map((f) => {
        let ts: number | null =
          typeof f.timestamp_sec === 'number' && Number.isFinite(f.timestamp_sec) && f.timestamp_sec >= 0
            ? Math.round(f.timestamp_sec * 10) / 10
            : null;
        if (ts !== null && maxDurationSec && ts > maxDurationSec + 1) {
          ts = Math.max(0, Math.floor(maxDurationSec - 1));
        }
        const sev: AiFinding['severity'] =
          f.severity === 'alta' || f.severity === 'media' || f.severity === 'baja'
            ? f.severity
            : 'media';
        return {
          timestamp_sec: input.asset.media_type === 'video' ? ts : null,
          page_number:
            input.asset.media_type === 'pdf' && typeof f.page_number === 'number' && f.page_number > 0
              ? Math.round(f.page_number)
              : null,
          category: (f.category || 'General').trim(),
          severity: sev,
          comment: f.comment!.trim(),
        };
      })
      .sort((a, b) => (a.timestamp_sec ?? 999999) - (b.timestamp_sec ?? 999999));

    return {
      summary: (parsed.summary || 'Revisión completada por Mango AI.').trim(),
      findings,
      model: DEFAULT_AI_REVIEW_MODEL,
    };
  } finally {
    cleanup();
    if (uploadedFileName) {
      ai.files.delete({ name: uploadedFileName }).catch(() => {});
    }
  }
}
