/**
 * Lightweight email notification helper for MANGOAMARGO (david.blanco@mangoamargo.mx).
 *
 * Fires ONLY when someone OTHER than David makes a change (clients, editors, Sara, guests).
 * Uses Resend HTTP API (`RESEND_API_KEY`) — zero heavy SMTP dependencies, instant on Vercel.
 * Optional env overrides:
 *   - NOTIFY_EMAIL_TO (defaults to david.blanco@mangoamargo.mx)
 *   - NOTIFY_EMAIL_FROM (defaults to "Mango Review <onboarding@resend.dev>")
 */

const DEFAULT_NOTIFY_TO = 'david.blanco@mangoamargo.mx';

export function isDavidActor(actorName?: string | null): boolean {
  if (!actorName) return false;
  const norm = actorName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  if (!norm) return false;
  return (
    norm === 'david' ||
    norm.startsWith('david ') ||
    norm.includes('david blanco') ||
    norm === 'mangoamargo' ||
    norm === 'mango ai' ||
    norm.startsWith('mango ai') ||
    norm.startsWith('director ')
  );
}

export interface ActivityNotificationPayload {
  actor: string;
  source: 'Mango Review' | 'Storyboard Zinc Nacional';
  title: string;
  actionSummary: string;
  detailText?: string | null;
  url?: string | null;
}

export async function notifyDavidOfExternalChange(
  payload: ActivityNotificationPayload
): Promise<boolean> {
  // Never email David for his own edits or Mango AI drafts
  if (isDavidActor(payload.actor)) return false;

  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    // Graceful no-op until RESEND_API_KEY is configured in Vercel
    console.info(
      `[notify-email] Pending RESEND_API_KEY — skipped email for ${payload.actor}: ${payload.actionSummary}`
    );
    return false;
  }

  const to = (process.env.NOTIFY_EMAIL_TO || DEFAULT_NOTIFY_TO).trim();
  const from = (process.env.NOTIFY_EMAIL_FROM || 'Mango Review <onboarding@resend.dev>').trim();
  const linkUrl = payload.url || 'https://app.mangoamargo.mx/studio';

  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#0B0E1D; color:#F4F4F6; padding:28px; border-radius:16px; max-width:560px; margin:0 auto;">
      <div style="font-size:11px; letter-spacing:0.16em; text-transform:uppercase; color:#FFC557; font-weight:700; margin-bottom:8px;">
        ${esc(payload.source)} · Actividad externa
      </div>
      <h2 style="margin:0 0 10px 0; font-size:18px; color:#FFFFFF;">
        ${esc(payload.actor)} realizó un cambio
      </h2>
      <p style="margin:0 0 12px 0; font-size:14px; color:#D4D4D8;">
        <strong>${esc(payload.title)}</strong><br/>
        ${esc(payload.actionSummary)}
      </p>
      ${
        payload.detailText
          ? `<div style="background:#14182E; border-left:3px solid #FF6F57; padding:12px 14px; border-radius:8px; font-size:13px; color:#F4F4F6; margin:0 0 18px 0; white-space:pre-wrap;">${esc(
              payload.detailText.slice(0, 600)
            )}</div>`
          : ''
      }
      <a href="${esc(linkUrl)}" style="display:inline-block; background:#FF6F57; color:#FFFFFF; text-decoration:none; font-weight:700; font-size:13px; padding:10px 18px; border-radius:10px;">
        Abrir en Mango Review →
      </a>
      <p style="margin:18px 0 0 0; font-size:11px; color:#71717A;">
        Notificación automática · Solo se envía cuando modifica alguien distinto a David.
      </p>
    </div>
  `;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: `[${payload.source}] ${payload.actor}: ${payload.title}`,
        html,
      }),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      console.error('[notify-email] Resend error:', res.status, txt);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[notify-email] Fetch failed:', err);
    return false;
  }
}
