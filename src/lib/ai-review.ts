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

const BASE_AGENCY_GUIDELINES = [
  'Responde siempre en español de México, directo, práctico y constructivo (como director creativo de MANGOAMARGO dando notas claras a su editor).',
  'Señala solo hallazgos reales y accionables con marca de tiempo exacta (en segundos). Evita relleno, cumplidos genéricos o comentarios repetidos.',
  'Audio y voz: detectar ruido de fondo/hiss, música demasiado alta sobre la voz, cortes bruscos de locución, silencios incómodos o tono regañón/impositivo.',
  'Imagen y color: detectar clips que se vean deslavados en S-Log3 sin colorizar, tomas desenfocadas, vibración/movimiento brusco, exposición muy oscura o quemada.',
  'Marca, logos y planta: vigilar coherencia de imagen corporativa, logotipos desactualizados o rotos, EPP incompleto o desgastado cuando aplique a clientes industriales.',
  'Textos y gráficos en pantalla: revisar ortografía, acentos, plecas cortadas, títulos difíciles de leer o errores de concordancia.',
  'Ritmo y montaje: señalar planos demasiado largos, cortes abruptos, flash frames (1–3 cuadros sueltos) o saltos de eje evidentes.',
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
    `Eres el Director de Control de Calidad (QC) audiovisual de la agencia MANGOAMARGO (David Blanco).`,
    `Vas a revisar la entrega "${input.asset.title}" (${input.version.label}, archivo: ${input.version.original_filename})`,
    `Cliente: ${input.asset.client_name || 'N/D'} | Proyecto: ${input.asset.project_name || 'N/D'} | Tipo: ${input.asset.media_type.toUpperCase()}.`,
  ];

  if (input.version.duration_seconds) {
    lines.push(`Duración aproximada: ${Math.round(input.version.duration_seconds)} segundos (${input.version.fps} fps).`);
  }

  lines.push('', '=== CRITERIOS BASE DE MANGOAMARGO ===');
  BASE_AGENCY_GUIDELINES.forEach((g, i) => lines.push(`${i + 1}. ${g}`));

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
    '=== FORMATO DE RESPUESTA OBLIGATORIO ===',
    'Devuelve únicamente un JSON válido con:',
    '- "summary": resumen ejecutivo breve (2–3 líneas máximo) del estado general del corte.',
    '- "findings": arreglo ordenado cronológicamente con entre 3 y 14 hallazgos concretos de alto valor (si todo está impecable en una sección, no inventes errores).',
    input.asset.media_type === 'video'
      ? '  Cada hallazgo debe incluir "timestamp_sec" (número en segundos exactos donde ocurre el detalle), "category" (Audio | Guion | Color / Imagen | Marca / EPP | Gráficos / Texto | Ritmo), "severity" ("alta" | "media" | "baja") y "comment" (nota corta, clara y accionable para el editor en español de México).'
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
      input.version.duration_seconds && input.version.duration_seconds > 150 ? 'low' : 'medium';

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
        thinking_level: 'low',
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
      summary: (parsed.summary || 'Revisión completada por Director QC.').trim(),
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
