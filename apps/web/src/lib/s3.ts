import crypto from "node:crypto";

export interface S3Config {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl: string;
}

export function getS3Config(): S3Config {
  const endpoint = (process.env.S3_ENDPOINT ?? "http://localhost:9000").replace(/\/+$/, "");
  const bucket = process.env.S3_BUCKET ?? "nuktaqr-assets";
  return {
    endpoint,
    region: process.env.S3_REGION ?? "us-east-1",
    bucket,
    accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "rustfsadmin",
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "rustfsadmin123456",
    publicBaseUrl: (process.env.NEXT_PUBLIC_ASSETS_URL ?? `${endpoint}/${bucket}`).replace(/\/+$/, ""),
  };
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function hmac(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest();
}

export function signS3Request(params: {
  method: "PUT" | "DELETE" | "HEAD";
  url: URL;
  body: Buffer;
  contentType?: string;
  config: S3Config;
  now?: Date;
}): Record<string, string> {
  const now = params.now ?? new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(params.body);

  const headers: Record<string, string> = {
    host: params.url.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (params.contentType) {
    headers["content-type"] = params.contentType;
  }

  const sortedKeys = Object.keys(headers).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${headers[k]}\n`).join("");
  const signedHeaders = sortedKeys.join(";");

  const canonicalRequest = [
    params.method,
    params.url.pathname,
    params.url.searchParams.toString(),
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${params.config.region}/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmac(`AWS4${params.config.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, params.config.region);
  const kService = hmac(kRegion, "s3");
  const kSigning = hmac(kService, "aws4_request");
  const signature = hmac(kSigning, stringToSign).toString("hex");

  return {
    ...headers,
    Authorization: `AWS4-HMAC-SHA256 Credential=${params.config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

export function createPresignedPutUrl(params: {
  key: string;
  expiresSeconds?: number;
  config?: S3Config;
  now?: Date;
}): { uploadUrl: string; storageKey: string; publicUrl: string } {
  const config = params.config ?? getS3Config();
  const cleanKey = params.key.replace(/^\/+/, "");
  const url = new URL(`${config.endpoint}/${config.bucket}/${cleanKey}`);
  const now = params.now ?? new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${config.region}/s3/aws4_request`;
  const expires = String(params.expiresSeconds ?? 300);

  const queryParams = new URLSearchParams({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${config.accessKeyId}/${credentialScope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": expires,
    "X-Amz-SignedHeaders": "host",
  });
  queryParams.sort();

  const canonicalRequest = [
    "PUT",
    url.pathname,
    queryParams.toString(),
    `host:${url.host}\n`,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmac(`AWS4${config.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, config.region);
  const kService = hmac(kRegion, "s3");
  const kSigning = hmac(kService, "aws4_request");
  const signature = hmac(kSigning, stringToSign).toString("hex");

  queryParams.set("X-Amz-Signature", signature);
  url.search = queryParams.toString();

  return {
    uploadUrl: url.toString(),
    storageKey: cleanKey,
    publicUrl: `${config.publicBaseUrl}/${cleanKey}`,
  };
}

export async function ensureBucketExists(config = getS3Config()): Promise<void> {
  const url = new URL(`${config.endpoint}/${config.bucket}`);
  const empty = Buffer.alloc(0);
  const headers = signS3Request({ method: "PUT", url, body: empty, config });
  await fetch(url.toString(), { method: "PUT", headers }).catch(() => undefined);
}

export async function uploadToS3(params: {
  key: string;
  body: Buffer;
  contentType: string;
  config?: S3Config;
}): Promise<{ storageKey: string; publicUrl: string }> {
  const config = params.config ?? getS3Config();
  await ensureBucketExists(config);

  const cleanKey = params.key.replace(/^\/+/, "");
  const url = new URL(`${config.endpoint}/${config.bucket}/${cleanKey}`);
  const headers = signS3Request({
    method: "PUT",
    url,
    body: params.body,
    contentType: params.contentType,
    config,
  });

  const res = await fetch(url.toString(), {
    method: "PUT",
    headers,
    body: new Uint8Array(params.body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`S3 upload failed (${res.status}): ${errText}`);
  }

  return {
    storageKey: cleanKey,
    publicUrl: `${config.publicBaseUrl}/${cleanKey}`,
  };
}

export async function deleteFromS3(storageKey: string, config = getS3Config()): Promise<void> {
  const cleanKey = storageKey.replace(/^\/+/, "");
  const url = new URL(`${config.endpoint}/${config.bucket}/${cleanKey}`);
  const headers = signS3Request({ method: "DELETE", url, body: Buffer.alloc(0), config });
  await fetch(url.toString(), { method: "DELETE", headers }).catch(() => undefined);
}
