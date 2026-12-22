/**
 * Webhook propio de la landing de fiestas (GoHighLevel), en HOLIDAY_WEBHOOK_URL.
 *
 * GHL contesta 200 "test request received" cuando el workflow está en borrador y
 * NO crea el contacto. Eso cuenta como fallo: devuelve false y quien llama manda
 * el lead por el webhook normal del sitio, para no perderlo.
 */
export interface HolidayLead {
  name: string;
  phone: string;
  message: string;
  campaign: string;
  source: string;
  language: string;
  smsConsent: boolean;
}

export async function sendHolidayLead(lead: HolidayLead): Promise<boolean> {
  const url = (process.env.HOLIDAY_WEBHOOK_URL ?? '').trim();
  if (!url) return false;
  const [first, ...rest] = lead.name.trim().split(/\s+/);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: lead.name,
        first_name: first ?? '',
        last_name: rest.join(' '),
        phone: lead.phone,
        email: '',
        service: 'Promo de fiestas',
        message: lead.message,
        consent: true,
        sms_marketing_consent: lead.smsConsent,
        language: lead.language,
        campaign: lead.campaign,
        source: lead.source,
        submitted_at: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const body = await res.text().catch(() => '');
    if (res.ok && !/test request/i.test(body)) return true;
    console.warn('[holiday-webhook] GHL no creó el lead (¿workflow sin publicar?), va por el webhook normal:', res.status, body.slice(0, 200));
  } catch (err) {
    console.error('[holiday-webhook] sin respuesta, va por el webhook normal:', err);
  }
  return false;
}
