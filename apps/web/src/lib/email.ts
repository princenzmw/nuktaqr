export interface EmailPayload {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  from?: string;
}

export interface EmailResult {
  sent: boolean;
  provider: "resend" | "local-log";
  id?: string;
  error?: string;
}

export async function sendEmail(
  payload: EmailPayload,
  fetchFn: typeof fetch = fetch
): Promise<EmailResult> {
  const from = payload.from || process.env.SMTP_FROM || "NuktaQR <no-reply@mail.nzamuwe.com>";
  const apiKey = process.env.RESEND_API_KEY;

  if (apiKey) {
    const res = await fetchFn("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: Array.isArray(payload.to) ? payload.to : [payload.to],
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return { sent: false, provider: "resend", error: `Resend HTTP ${res.status}: ${errText}` };
    }

    const data = (await res.json()) as { id?: string };
    return { sent: true, provider: "resend", id: data.id };
  }

  // Local dev fallback when RESEND_API_KEY is unset ($0 local mode)
  return {
    sent: true,
    provider: "local-log",
    id: `local_${Date.now()}`,
  };
}

export function buildPetScanAlertEmail(params: {
  ownerEmail: string;
  petName: string;
  city?: string;
  lat?: number;
  lng?: number;
}): EmailPayload {
  const loc =
    params.lat && params.lng
      ? `Coordinates: ${params.lat}, ${params.lng}`
      : params.city || "Location not shared";
  return {
    to: params.ownerEmail,
    subject: `Pet ID Tag Scanned: ${params.petName}`,
    html: `<p>Your Pet ID QR tag for <strong>${params.petName}</strong> was just scanned.</p><p>${loc}</p>`,
    text: `Your Pet ID QR tag for ${params.petName} was just scanned. ${loc}`,
  };
}

export function buildFormLeadEmail(params: {
  ownerEmail: string;
  qrName: string;
  submitterName?: string;
  submitterEmail?: string;
}): EmailPayload {
  return {
    to: params.ownerEmail,
    subject: `New Lead Captured on ${params.qrName}`,
    html: `<p>New submission on <strong>${params.qrName}</strong> from ${params.submitterName || "Anonymous"} (${params.submitterEmail || "no email"}).</p>`,
    text: `New submission on ${params.qrName} from ${params.submitterName || "Anonymous"} (${params.submitterEmail || "no email"}).`,
  };
}
