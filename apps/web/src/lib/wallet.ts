import { createSign } from "node:crypto";
import {
  buildAppleWalletDeferredPass as createAppleWalletDeferredPass,
  buildSignedAppleWalletPkpass,
  isAppleWalletConfigured,
} from "@nuktaqr/wallet";

export { buildSignedAppleWalletPkpass, isAppleWalletConfigured };

export interface WalletPassInput {
  serialNumber: string;
  fullName: string;
  jobTitle?: string;
  company?: string;
  qrUrl: string;
  accentHex?: string;
  passType?: "business-card" | "event-ticket";
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

export function buildGoogleWalletSaveUrl(
  input: WalletPassInput,
  config?: {
    issuerId?: string;
    serviceAccountEmail?: string;
    privateKey?: string;
    origins?: string[];
  }
) {
  const issuerId = config?.issuerId || process.env.GOOGLE_WALLET_ISSUER_ID || "";
  const serviceAccountEmail =
    config?.serviceAccountEmail || process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL || "";
  const rawKey = config?.privateKey || process.env.GOOGLE_WALLET_PRIVATE_KEY || "";
  const privateKey = rawKey.replace(/\\n/g, "\n");
  const origins = config?.origins || [
    process.env.NEXT_PUBLIC_APP_URL || "https://qr.nzamuwe.com",
  ];

  const classId = `${issuerId || "UNCONFIGURED_ISSUER"}.nuktaqr_${input.passType || "business_card"}`;
  const objectId = `${issuerId || "UNCONFIGURED_ISSUER"}.${input.serialNumber.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

  // GenericClass only requires `id`. Embedding it in the save JWT lets Google
  // Wallet create the class just-in-time when the visitor saves the pass.
  // classTemplateInfo is optional; Google falls back to default field display.
  const genericClass = {
    id: classId,
  };

  const genericObject = {
    id: objectId,
    classId,
    state: "ACTIVE",
    hexBackgroundColor: input.accentHex || "#0F172A",
    cardTitle: {
      defaultValue: { language: "en-US", value: input.company || "NuktaQR" },
    },
    header: {
      defaultValue: { language: "en-US", value: input.fullName },
    },
    subheader: input.jobTitle
      ? { defaultValue: { language: "en-US", value: input.jobTitle } }
      : undefined,
    barcode: {
      type: "QR_CODE",
      value: input.qrUrl,
      alternateText: input.serialNumber,
    },
  };

  if (!issuerId || !serviceAccountEmail || !privateKey) {
    return {
      provider: "google" as const,
      signed: false,
      saveUrl: null,
      objectPayload: genericObject,
      note: "Add GOOGLE_WALLET_ISSUER_ID, GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL, and GOOGLE_WALLET_PRIVATE_KEY to sign Save to Google Wallet links.",
    };
  }

  const header = { alg: "RS256", typ: "JWT" };
  const claims = {
    iss: serviceAccountEmail,
    aud: "google",
    typ: "savetowallet",
    iat: Math.floor(Date.now() / 1000),
    origins,
    payload: {
      genericClasses: [genericClass],
      genericObjects: [genericObject],
    },
  };

  const signingInput = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(
    JSON.stringify(claims)
  )}`;
  const signer = createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(privateKey));
  const jwt = `${signingInput}.${signature}`;

  return {
    provider: "google" as const,
    signed: true,
    jwt,
    saveUrl: `https://pay.google.com/gp/v/save/${jwt}`,
    objectPayload: genericObject,
  };
}

export function buildAppleWalletDeferredPass(input: WalletPassInput) {
  return {
    ...createAppleWalletDeferredPass(input),
    status: "deferred_paid_signing" as const,
  };
}
