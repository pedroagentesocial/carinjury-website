import type { APIRoute } from 'astro';
import { PatientReferralSchema } from '@carinjury/shared';
import { forwardReferral } from '@/lib/server/referral';
import { esRobot, esNombreDeRelleno } from '@/lib/antispam';

export const prerender = false;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request }) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'invalid_json' }, 400);
  }

  const parsed = PatientReferralSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return json({ ok: false, error: first?.message ?? 'validation_failed' }, 400);
  }

  if (parsed.data.website && parsed.data.website.length > 0) {
    return json({ ok: true, id: 'noop' });
  }

  /* Anti-robots (ver src/lib/antispam.ts): nombre de relleno o BotID.
     Igual que el honeypot: pretendemos OK y no se manda nada. */
  const nombre = `${parsed.data.first_name} ${parsed.data.last_name}`;
  const motivo = esNombreDeRelleno(nombre)
    ? 'nombre de relleno'
    : (await esRobot(request))
      ? 'BotID'
      : null;
  if (motivo) {
    console.warn(`[referral] Descartado (${motivo})`);
    return json({ ok: true, id: 'noop' });
  }

  const result = await forwardReferral(parsed.data);
  if (!result.ok) return json({ ok: false, error: result.error }, 502);
  return json({ ok: true, id: result.id });
};
