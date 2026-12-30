import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { buildMediaUrl, saveReviewMediaFile } from '@/lib/storage';

export const runtime = 'nodejs';
export const maxDuration = 120;

const ALLOWED_SLUGS = new Set(['zinc-nacional-75']);
const IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL?.trim() || 'gemini-nano-banana-2.1';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  if (!ALLOWED_SLUGS.has(slug)) {
    return NextResponse.json({ error: 'Storyboard no encontrado' }, { status: 404 });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Falta GEMINI_API_KEY en Vercel (Settings → Environment Variables).' },
      { status: 500 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    shotId?: string;
    title?: string;
    sceneTitle?: string;
    scriptLine?: string;
    visualAction?: string;
    locationName?: string;
    visualRole?: string;
    editorNote?: string;
    customDirection?: string;
  };

  const shotId = String(body.shotId || 'T01').trim();
  const title = String(body.title || '').trim();
  const sceneTitle = String(body.sceneTitle || '').trim();
  const scriptLine = String(body.scriptLine || '').trim();
  const visualAction = String(body.visualAction || '').trim();
  const locationName = String(body.locationName || '').trim();
  const visualRole = String(body.visualRole || '').trim();
  const editorNote = String(body.editorNote || '').trim();
  const customDirection = String(body.customDirection || '').trim();

  // Strictly text-to-image reinvention (NO source still passed) styled as an authentic 16:9 cinema video frame
  const prompt = [
    'Generate a single ultra-realistic 16:9 CINEMATOGRAPHIC VIDEO STILL FRAME captured from a real high-end corporate documentary film shot on Sony FX3 with a 35mm f/1.8 cinema lens in Monterrey, Nuevo León, Mexico.',
    'CRITICAL VISUAL STYLE: Authentic live-action motion-picture video frame — subtle natural film motion, cinematic shallow depth of field, rich Rec.709 commercial color grading (clean industrial navy blues, warm golden practical highlights, crisp natural skin tones), candid documentary realism.',
    'NEVER look like an illustration, sketch, drawing, 3D render, posed stock photograph, or studio portrait. ZERO text, ZERO watermarks, ZERO logos overlaid, ZERO UI borders.',
    'Setting & brand world: Modern, clean Mexican industrial & corporate zinc manufacturing company (Zinc Nacional, 75th anniversary). If industrial workers or engineers appear, they are authentic Mexican professionals wearing clean dark navy industrial uniforms, crisp white safety hard hats, safety glasses, and clean PPE — natural genuine expressions, engaged in real purposeful work.',
    sceneTitle ? `Scene context: ${sceneTitle}` : '',
    title ? `Shot title: ${title}` : '',
    locationName ? `Location: ${locationName}` : '',
    visualRole ? `Shot role / scale: ${visualRole}` : '',
    visualAction ? `Visual action & framing: ${visualAction}` : '',
    scriptLine ? `Voiceover narrative mood: "${scriptLine}"` : '',
    editorNote ? `Director / graphic mood reference (do NOT draw text): ${editorNote}` : '',
    customDirection ? `Specific director instruction: ${customDirection}` : '',
    'Deliver a breathtaking, natural, believable 16:9 film frame ready for a commercial storyboard.',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 110_000 } });
    const interaction = await ai.interactions.create({
      model: IMAGE_MODEL,
      store: false,
      response_modalities: ['image'],
      response_format: {
        type: 'image',
        aspect_ratio: '16:9',
        image_size: '1K',
        mime_type: 'image/jpeg',
      },
      input: prompt,
    });

    let base64Data: string | null = null;
    let mimeType = 'image/jpeg';

    const outImg = (interaction as unknown as {
      output_image?: { data?: string; mime_type?: string } | null;
    }).output_image;

    if (outImg?.data) {
      base64Data = outImg.data;
      if (outImg.mime_type) mimeType = outImg.mime_type;
    } else if (Array.isArray(interaction.steps)) {
      for (const step of interaction.steps) {
        if (step.type === 'model_output' && Array.isArray(step.content)) {
          for (const part of step.content) {
            if (part.type === 'image' && 'data' in part && typeof part.data === 'string') {
              base64Data = part.data;
              if ('mime_type' in part && typeof part.mime_type === 'string') {
                mimeType = part.mime_type;
              }
            }
          }
        }
      }
    }

    if (!base64Data) {
      return NextResponse.json(
        { error: 'Gemini no devolvió imagen para esta toma. Intenta nuevamente.' },
        { status: 502 }
      );
    }

    const buf = Buffer.from(base64Data, 'base64');
    const ext = mimeType.includes('png') ? 'png' : 'jpg';
    const saved = await saveReviewMediaFile(
      buf,
      `ai-${shotId.toLowerCase()}-${Date.now()}.${ext}`,
      `storyboard-${slug}`,
      mimeType
    );
    const url = saved.external_url || buildMediaUrl(saved.storage_driver, saved.storage_key);

    return NextResponse.json({
      ok: true,
      url,
      model: IMAGE_MODEL,
      optionId: `ai-still::${url}`,
    });
  } catch (err) {
    console.error('[storyboard generate-still]', err);
    const msg =
      err instanceof Error ? err.message : 'Error generando imagen cinematográfica con IA.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
