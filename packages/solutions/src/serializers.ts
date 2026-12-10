export interface VCardInput {
  firstName: string;
  lastName?: string;
  organization?: string;
  title?: string;
  phone?: string;
  email?: string;
  website?: string;
  address?: string;
  note?: string;
}

export function buildVCard4(input: VCardInput): string {
  const fullName = [input.firstName, input.lastName].filter(Boolean).join(" ").trim();
  const lines = [
    "BEGIN:VCARD",
    "VERSION:4.0",
    `N:${input.lastName ?? ""};${input.firstName};;;`,
    `FN:${fullName}`,
  ];
  if (input.organization) lines.push(`ORG:${input.organization}`);
  if (input.title) lines.push(`TITLE:${input.title}`);
  if (input.phone) lines.push(`TEL;TYPE=work,voice:${input.phone}`);
  if (input.email) lines.push(`EMAIL;TYPE=work:${input.email}`);
  if (input.website) lines.push(`URL:${input.website}`);
  if (input.address) lines.push(`ADR;TYPE=work:;;${input.address};;;;`);
  if (input.note) lines.push(`NOTE:${input.note}`);
  lines.push("END:VCARD");
  return lines.join("\r\n");
}

export function buildWifiPayload(params: {
  ssid: string;
  password?: string;
  encryption?: "WPA" | "WEP" | "nopass";
  hidden?: boolean;
}): string {
  const esc = (v: string) => v.replace(/([\\;,:"])/g, "\\$1");
  const enc = params.encryption ?? "WPA";
  return `WIFI:T:${enc};S:${esc(params.ssid)};P:${esc(params.password ?? "")};H:${params.hidden ? "true" : "false"};;`;
}

export function buildGs1DigitalLink(params: {
  domain: string;
  gtin: string;
  lot?: string;
  serial?: string;
}): string {
  const cleanDomain = params.domain.replace(/\/+$/, "");
  let path = `/01/${encodeURIComponent(params.gtin)}`;
  if (params.lot) path += `/10/${encodeURIComponent(params.lot)}`;
  if (params.serial) path += `/21/${encodeURIComponent(params.serial)}`;
  return `${cleanDomain}${path}`;
}
