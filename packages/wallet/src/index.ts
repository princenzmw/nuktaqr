import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import { SignJWT, importPKCS8 } from "jose";
import forge from "node-forge";

export interface BusinessCardPassInput {
  serialNumber: string;
  fullName: string;
  jobTitle?: string;
  company?: string;
  qrUrl: string;
  accentHex?: string;
  passType?: "business-card" | "event-ticket";
}

export interface AppleWalletSigningConfig {
  passTypeIdentifier: string;
  teamIdentifier: string;
  passCertBase64: string;
  passCertPassword: string;
  wwdrCertBase64: string;
}

export interface AppleWalletDeferredPass {
  provider: "apple";
  signed: false;
  status: "deferred_paid_signing";
  passJson: Record<string, unknown>;
  nextStep: string;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = (CRC32_TABLE[(c ^ (bytes[i] ?? 0)) & 0xff] ?? 0) ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBytes = Buffer.from(type, "ascii");
  const crcInput = Buffer.concat([typeBytes, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBytes, data, crc]);
}

function createSolidPng(size: number, r: number, g: number, b: number): Buffer {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const rowSize = 1 + size * 4;
  const raw = Buffer.alloc(rowSize * size);
  for (let y = 0; y < size; y++) {
    const rowStart = y * rowSize;
    raw[rowStart] = 0; // no filter
    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 4;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = 255;
    }
  }
  const idat = deflateSync(raw);
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function hexToRgbTuple(hex?: string): [number, number, number] {
  const clean = (hex ?? "#0D6E6E").replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : clean.slice(0, 6);
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return [13, 110, 110];
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function hexToPassRgb(hex?: string): string {
  const [r, g, b] = hexToRgbTuple(hex ?? "#0F172A");
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Builds an uncompressed ZIP archive (STORE method) from named file buffers.
 */
function buildZipArchive(files: Array<{ name: string; data: Buffer }>): Uint8Array {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = Buffer.from(file.name, "utf8");
    const checksum = crc32(file.data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    local.writeUInt16LE(0, 8); // STORE
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(file.data.length, 18);
    local.writeUInt32LE(file.data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, nameBytes, file.data);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(file.data.length, 20);
    central.writeUInt32LE(file.data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBytes);

    offset += local.length + nameBytes.length + file.data.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return new Uint8Array(Buffer.concat([...localParts, ...centralParts, eocd]));
}

function parseCertificateBase64(certBase64: string): forge.pki.Certificate {
  const bytes = Buffer.from(certBase64.trim(), "base64");
  const asText = bytes.toString("utf8").trim();
  if (asText.startsWith("-----BEGIN")) {
    return forge.pki.certificateFromPem(asText);
  }
  const asn1 = forge.asn1.fromDer(forge.util.createBuffer(bytes.toString("binary")));
  return forge.pki.certificateFromAsn1(asn1);
}

function parsePassP12(
  certBase64: string,
  password: string
): { privateKey: forge.pki.rsa.PrivateKey; certificate: forge.pki.Certificate } {
  const derBytes = Buffer.from(certBase64.trim(), "base64");
  const asn1 = forge.asn1.fromDer(forge.util.createBuffer(derBytes.toString("binary")));
  const p12 = forge.pkcs12.pkcs12FromAsn1(asn1, false, password);

  const shroudedKeyOid = forge.pki.oids.pkcs8ShroudedKeyBag as string;
  const rawKeyOid = forge.pki.oids.keyBag as string;
  const certBagOid = forge.pki.oids.certBag as string;

  const shroudedBags = p12.getBags({ bagType: shroudedKeyOid })[shroudedKeyOid];
  const rawKeyBags = p12.getBags({ bagType: rawKeyOid })[rawKeyOid];
  const keyBag = shroudedBags?.[0] ?? rawKeyBags?.[0];
  if (!keyBag?.key) {
    throw new Error("Apple Pass PKCS#12 archive does not contain a private key.");
  }
  const privateKey = keyBag.key as forge.pki.rsa.PrivateKey;

  const keyLocalId = keyBag.attributes?.localKeyId?.[0];
  const certBags = p12.getBags({ bagType: certBagOid })[certBagOid] ?? [];
  const matchingCertBag =
    certBags.find(
      (bag) => bag.cert && keyLocalId && bag.attributes?.localKeyId?.[0] === keyLocalId
    ) ?? certBags[0];
  if (!matchingCertBag?.cert) {
    throw new Error("Apple Pass PKCS#12 archive does not contain a signing certificate.");
  }

  return { privateKey, certificate: matchingCertBag.cert };
}

export function getAppleWalletConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env
): AppleWalletSigningConfig | null {
  const passTypeIdentifier = env.APPLE_PASS_TYPE_IDENTIFIER?.trim();
  const teamIdentifier = env.APPLE_TEAM_IDENTIFIER?.trim();
  const passCertBase64 = env.APPLE_PASS_CERT_BASE64?.trim();
  const passCertPassword = env.APPLE_PASS_CERT_PASSWORD;
  const wwdrCertBase64 = env.APPLE_WWDR_CERT_BASE64?.trim();

  if (
    !passTypeIdentifier ||
    !teamIdentifier ||
    !passCertBase64 ||
    passCertPassword === undefined ||
    !wwdrCertBase64
  ) {
    return null;
  }

  return {
    passTypeIdentifier,
    teamIdentifier,
    passCertBase64,
    passCertPassword,
    wwdrCertBase64,
  };
}

export function isAppleWalletConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return getAppleWalletConfigFromEnv(env) !== null;
}

/**
 * Generates a signed Google Wallet save URL.
 */
export async function createGoogleWalletSaveUrl(
  input: BusinessCardPassInput
): Promise<{ mode: "live" | "preview"; saveUrl: string; payload: Record<string, unknown> }> {
  const issuerId = process.env.GOOGLE_WALLET_ISSUER_ID;
  const serviceAccountEmail = process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL;
  const privateKeyPem = process.env.GOOGLE_WALLET_PRIVATE_KEY?.replace(/\\n/g, "\n");

  const classId = `${issuerId || "DEMO_ISSUER"}.nuktaqr_business_card`;
  const objectId = `${issuerId || "DEMO_ISSUER"}.${input.serialNumber.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

  // GenericClass only requires `id`. Embedding it in the save JWT lets Google
  // Wallet create the class just-in-time when the visitor saves the pass.
  const genericClass = {
    id: classId,
  };

  const genericObject = {
    id: objectId,
    classId,
    state: "ACTIVE",
    hexBackgroundColor: input.accentHex ?? "#111827",
    cardTitle: { defaultValue: { language: "en-US", value: input.company ?? "NuktaQR" } },
    header: { defaultValue: { language: "en-US", value: input.fullName } },
    subheader: input.jobTitle
      ? { defaultValue: { language: "en-US", value: input.jobTitle } }
      : undefined,
    barcode: { type: "QR_CODE", value: input.qrUrl, alternateText: input.qrUrl },
  };

  if (!issuerId || !serviceAccountEmail || !privateKeyPem) {
    return {
      mode: "preview",
      saveUrl: "https://pay.google.com/gp/v/save/PREVIEW_CONFIGURE_GOOGLE_WALLET_ENV",
      payload: genericObject,
    };
  }

  const key = await importPKCS8(privateKeyPem, "RS256");
  const token = await new SignJWT({
    iss: serviceAccountEmail,
    aud: "google",
    typ: "savetowallet",
    payload: { genericClasses: [genericClass], genericObjects: [genericObject] },
  })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuedAt()
    .sign(key);

  return {
    mode: "live",
    saveUrl: `https://pay.google.com/gp/v/save/${token}`,
    payload: genericObject,
  };
}

/**
 * Builds an Apple Wallet pass.json manifest.
 */
export function buildAppleWalletPassManifest(
  input: BusinessCardPassInput,
  config?: Pick<AppleWalletSigningConfig, "passTypeIdentifier" | "teamIdentifier">
): {
  mode: "live" | "preview";
  passJson: Record<string, unknown>;
} {
  const envConfig = getAppleWalletConfigFromEnv();
  const passTypeIdentifier =
    config?.passTypeIdentifier ||
    envConfig?.passTypeIdentifier ||
    process.env.APPLE_PASS_TYPE_IDENTIFIER;
  const teamIdentifier =
    config?.teamIdentifier || envConfig?.teamIdentifier || process.env.APPLE_TEAM_IDENTIFIER;
  const hasSigning = Boolean(config || envConfig);

  const passJson = {
    formatVersion: 1,
    passTypeIdentifier: passTypeIdentifier || "pass.com.nzamuwe.nuktaqr",
    serialNumber: input.serialNumber,
    teamIdentifier: teamIdentifier || "PENDING_APPLE_DEV",
    organizationName: input.company || "NuktaQR",
    description: `${input.fullName} Digital Card`,
    backgroundColor: hexToPassRgb(input.accentHex),
    foregroundColor: "rgb(255, 255, 255)",
    generic: {
      primaryFields: [{ key: "name", label: "NAME", value: input.fullName }],
      secondaryFields: [
        ...(input.jobTitle ? [{ key: "title", label: "TITLE", value: input.jobTitle }] : []),
        ...(input.company ? [{ key: "company", label: "COMPANY", value: input.company }] : []),
      ],
    },
    barcodes: [
      {
        message: input.qrUrl,
        format: "PKBarcodeFormatQR",
        messageEncoding: "iso-8859-1",
      },
    ],
  };

  return { mode: hasSigning ? "live" : "preview", passJson };
}

/**
 * Returns the deferred JSON fallback when Apple Wallet signing env vars are unset.
 */
export function buildAppleWalletDeferredPass(
  input: BusinessCardPassInput
): AppleWalletDeferredPass {
  const { passJson } = buildAppleWalletPassManifest(input);
  return {
    provider: "apple",
    signed: false,
    status: "deferred_paid_signing",
    passJson,
    nextStep:
      "Apple Wallet .pkpass signing requires an Apple Developer Program membership to issue APPLE_PASS_CERT_BASE64 and APPLE_WWDR_CERT_BASE64.",
  };
}

/**
 * Builds and signs a `.pkpass` ZIP archive containing `pass.json`, `manifest.json`,
 * detached PKCS#7 DER `signature`, `icon.png`, and `icon@2x.png`.
 */
export function buildSignedAppleWalletPkpass(
  input: BusinessCardPassInput,
  explicitConfig?: AppleWalletSigningConfig
): Uint8Array {
  const config = explicitConfig ?? getAppleWalletConfigFromEnv();
  if (!config) {
    throw new Error(
      "Missing Apple Wallet signing configuration (APPLE_PASS_TYPE_IDENTIFIER, APPLE_TEAM_IDENTIFIER, APPLE_PASS_CERT_BASE64, APPLE_PASS_CERT_PASSWORD, APPLE_WWDR_CERT_BASE64)."
    );
  }

  const { passJson } = buildAppleWalletPassManifest(input, config);
  const [iconR, iconG, iconB] = hexToRgbTuple(input.accentHex ?? "#0D6E6E");
  const passJsonBytes = Buffer.from(JSON.stringify(passJson), "utf8");
  const icon1x = createSolidPng(29, iconR, iconG, iconB);
  const icon2x = createSolidPng(58, iconR, iconG, iconB);

  const unsignedFiles: Array<{ name: string; data: Buffer }> = [
    { name: "pass.json", data: passJsonBytes },
    { name: "icon.png", data: icon1x },
    { name: "icon@2x.png", data: icon2x },
  ];

  const manifest: Record<string, string> = {};
  for (const file of unsignedFiles) {
    manifest[file.name] = createHash("sha1").update(file.data).digest("hex");
  }
  const manifestBytes = Buffer.from(JSON.stringify(manifest), "utf8");

  const { privateKey, certificate } = parsePassP12(
    config.passCertBase64,
    config.passCertPassword
  );
  const wwdrCert = parseCertificateBase64(config.wwdrCertBase64);

  const p7 = forge.pkcs7.createSignedData();
  p7.content = forge.util.createBuffer(manifestBytes.toString("binary"));
  p7.addCertificate(wwdrCert);
  p7.addCertificate(certificate);
  p7.addSigner({
    key: privateKey,
    certificate,
    digestAlgorithm: forge.pki.oids.sha256 as string,
    authenticatedAttributes: [
      { type: forge.pki.oids.contentType as string, value: forge.pki.oids.data as string },
      { type: forge.pki.oids.messageDigest as string },
      { type: forge.pki.oids.signingTime as string, value: new Date() as unknown as string },
    ],
  });
  p7.sign({ detached: true });
  const signatureBytes = Buffer.from(
    forge.asn1.toDer(p7.toAsn1()).getBytes(),
    "binary"
  );

  return buildZipArchive([
    ...unsignedFiles,
    { name: "manifest.json", data: manifestBytes },
    { name: "signature", data: signatureBytes },
  ]);
}
