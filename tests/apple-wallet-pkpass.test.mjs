import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import {
  buildAppleWalletDeferredPass,
  buildSignedAppleWalletPkpass,
  isAppleWalletConfigured,
} from "../packages/wallet/src/index.ts";

const walletRequire = createRequire(
  new URL("../packages/wallet/package.json", import.meta.url)
);
const forge = walletRequire("node-forge");

const root = path.resolve(import.meta.dirname, "..");

function parseStoredZip(zipBytes) {
  const buf = Buffer.from(zipBytes);
  const files = new Map();
  let offset = 0;

  while (offset + 4 <= buf.length && buf.readUInt32LE(offset) === 0x04034b50) {
    const compression = buf.readUInt16LE(offset + 8);
    assert.equal(compression, 0, "Expected STORE compression");
    const size = buf.readUInt32LE(offset + 18);
    const nameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const name = buf.subarray(offset + 30, offset + 30 + nameLen).toString("utf8");
    const dataStart = offset + 30 + nameLen + extraLen;
    const data = buf.subarray(dataStart, dataStart + size);
    files.set(name, data);
    offset = dataStart + size;
  }

  return files;
}

function generateTestAppleConfig() {
  const caKeys = forge.pki.rsa.generateKeyPair(2048);
  const caCert = forge.pki.createCertificate();
  caCert.publicKey = caKeys.publicKey;
  caCert.serialNumber = "01";
  caCert.validity.notBefore = new Date(Date.now() - 60_000);
  caCert.validity.notAfter = new Date(Date.now() + 86_400_000);
  const caAttrs = [{ name: "commonName", value: "Test WWDR Intermediate" }];
  caCert.setSubject(caAttrs);
  caCert.setIssuer(caAttrs);
  caCert.setExtensions([{ name: "basicConstraints", cA: true }]);
  caCert.sign(caKeys.privateKey, forge.md.sha256.create());

  const passKeys = forge.pki.rsa.generateKeyPair(2048);
  const passCert = forge.pki.createCertificate();
  passCert.publicKey = passKeys.publicKey;
  passCert.serialNumber = "02";
  passCert.validity.notBefore = new Date(Date.now() - 60_000);
  passCert.validity.notAfter = new Date(Date.now() + 86_400_000);
  passCert.setSubject([{ name: "commonName", value: "pass.com.example.nuktaqr.test" }]);
  passCert.setIssuer(caAttrs);
  passCert.sign(caKeys.privateKey, forge.md.sha256.create());

  const password = "test-pass-password";
  const p12Asn1 = forge.pkcs12.toPkcs12Asn1(passKeys.privateKey, [passCert], password, {
    algorithm: "3des",
  });
  const p12Der = Buffer.from(forge.asn1.toDer(p12Asn1).getBytes(), "binary");
  const wwdrDer = Buffer.from(
    forge.asn1.toDer(forge.pki.certificateToAsn1(caCert)).getBytes(),
    "binary"
  );

  return {
    passTypeIdentifier: "pass.com.example.nuktaqr.test",
    teamIdentifier: "TEAM123456",
    passCertBase64: p12Der.toString("base64"),
    passCertPassword: password,
    wwdrCertBase64: wwdrDer.toString("base64"),
  };
}

test("deferred Apple Wallet fallback stays unchanged when Apple env vars are missing", () => {
  const keys = [
    "APPLE_PASS_TYPE_IDENTIFIER",
    "APPLE_TEAM_IDENTIFIER",
    "APPLE_PASS_CERT_BASE64",
    "APPLE_PASS_CERT_PASSWORD",
    "APPLE_WWDR_CERT_BASE64",
  ];
  const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  for (const k of keys) delete process.env[k];

  try {
    assert.equal(isAppleWalletConfigured(), false);
    const deferred = buildAppleWalletDeferredPass({
      serialNumber: "nukta-demo",
      fullName: "Demo User",
      qrUrl: "https://qr.nzamuwe.com/p/demo",
    });
    assert.equal(deferred.provider, "apple");
    assert.equal(deferred.signed, false);
    assert.equal(deferred.status, "deferred_paid_signing");
    assert.ok(deferred.passJson);
  } finally {
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
});

test("buildSignedAppleWalletPkpass builds a valid signed .pkpass archive with self-signed certs", () => {
  const config = generateTestAppleConfig();
  const pkpass = buildSignedAppleWalletPkpass(
    {
      serialNumber: "nukta-test-001",
      fullName: "Ada Lovelace",
      jobTitle: "Engineer",
      company: "NuktaQR",
      qrUrl: "https://qr.nzamuwe.com/p/demo",
      accentHex: "#0D6E6E",
    },
    config
  );

  const files = parseStoredZip(pkpass);
  for (const required of ["pass.json", "manifest.json", "signature", "icon.png", "icon@2x.png"]) {
    assert.ok(files.has(required), `Missing ${required} in .pkpass archive`);
  }

  const passJson = JSON.parse(files.get("pass.json").toString("utf8"));
  assert.equal(passJson.passTypeIdentifier, config.passTypeIdentifier);
  assert.equal(passJson.teamIdentifier, config.teamIdentifier);
  assert.equal(passJson.serialNumber, "nukta-test-001");
  assert.equal(passJson.backgroundColor, "rgb(13, 110, 110)");
  assert.equal(passJson.barcodes[0].message, "https://qr.nzamuwe.com/p/demo");

  const manifest = JSON.parse(files.get("manifest.json").toString("utf8"));
  for (const fileName of ["pass.json", "icon.png", "icon@2x.png"]) {
    const actualSha1 = createHash("sha1").update(files.get(fileName)).digest("hex");
    assert.equal(manifest[fileName], actualSha1, `SHA-1 mismatch for ${fileName}`);
  }

  const sigBytes = files.get("signature");
  const sigAsn1 = forge.asn1.fromDer(forge.util.createBuffer(sigBytes.toString("binary")));
  const p7 = forge.pkcs7.messageFromAsn1(sigAsn1);
  assert.equal(p7.type, forge.pki.oids.signedData);
  assert.equal(p7.certificates.length, 2, "Expected both pass cert and WWDR cert in signature");
});

test("wallet route and client use single Apple signing module and handle .pkpass downloads", () => {
  const webWallet = fs.readFileSync(path.join(root, "apps/web/src/lib/wallet.ts"), "utf8");
  const routeSrc = fs.readFileSync(path.join(root, "apps/web/src/app/api/v1/wallet/route.ts"), "utf8");
  const clientSrc = fs.readFileSync(
    path.join(root, "apps/web/src/components/PublicSolutionClient.tsx"),
    "utf8"
  );

  assert.match(webWallet, /from "@nuktaqr\/wallet"/);
  assert.doesNotMatch(webWallet, /pkcs7\.createSignedData/);
  assert.match(routeSrc, /isAppleWalletConfigured\(\)/);
  assert.match(routeSrc, /buildSignedAppleWalletPkpass\(/);
  assert.match(routeSrc, /application\/vnd\.apple\.pkpass/);
  assert.match(clientSrc, /application\/vnd\.apple\.pkpass/);
  assert.match(clientSrc, /\.pkpass/);
});
