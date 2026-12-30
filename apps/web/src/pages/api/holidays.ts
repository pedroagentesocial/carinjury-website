import type { APIRoute } from 'astro';
import { z } from 'zod';
import type { ContactForm } from '@carinjury/shared';
import { forwardLead } from '@/lib/server/lead';
import { sendHolidayLead } from '@/lib/holiday-webhook';
import { verifyCaptcha } from '@/lib/server/captcha';
import { rateLimit, getClientIp } from '@/lib/server/rate-limit';
import { esRobot, esNombreDeRelleno } from '@/lib/antispam';

export const prerender = false;

/* Registro de la landing de fiestas (/holidays): nombre y teléfono. Mismo captcha,
   límite por IP y webhook que /api/contact; aquí el SMS promocional es opcional. */
const schema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(40).refine((v) => v.replace(/\D/g, '').length >= 10),
  consent: z.literal(true),
  smsConsent: z.boolean().default(false),
  language: z.enum(['es', 'en']),
  captcha: z.string().max(4096).default(''),
  company: z.string().max(200).optional(),
});

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request }) => {
  const ip = getClientIp(request);
  if (!rateLimit(`holidays:${ip}`, 5, 60_000)) return json({ ok: false, error: 'rate_limited' }, 429);

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ ok: false, error: 'validation' }, 400);
  const d = parsed.data;
  // Honeypot: fingimos OK y no se envía nada.
  if (d.company) return json({ ok: true });
  // Anti-robots (ver src/lib/antispam.ts): nombre de relleno o BotID. Igual que el honeypot.
  const motivo = esNombreDeRelleno(d.name) ? 'nombre de relleno' : (await esRobot(request)) ? 'BotID' : null;
  if (motivo) {
    console.warn(`[holidays] Descartado (${motivo}) desde ${ip}`);
    return json({ ok: true });
  }
  // Sin llave pública el captcha no se puede mostrar (queda desactivado, ver .env.example):
  // quedan el honeypot y el límite por IP. Con la llave puesta vuelve a exigirse solo.
  if (import.meta.env.PUBLIC_RECAPTCHA_SITE_KEY && !(await verifyCaptcha(d.captcha, ip))) return json({ ok: false, error: 'captcha_failed' }, 400);

  const message = 'Landing de fiestas: pide su evaluación gratuita.';
  const sent = await sendHolidayLead({
    name: d.name,
    phone: d.phone,
    message,
    campaign: 'holiday-cic',
    source: 'carinjuryclinics.com — landing de fiestas',
    language: d.language,
    smsConsent: d.smsConsent,
  });
  if (sent) return json({ ok: true });

  const result = await forwardLead({
    name: d.name,
    phone: d.phone,
    email: '',
    message,
    sms_consent: d.smsConsent,
    terms_consent: true,
    language: d.language,
  } as unknown as ContactForm);
  return result.ok ? json({ ok: true }) : json({ ok: false, error: result.error }, 502);
};
