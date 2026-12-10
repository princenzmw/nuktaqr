"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function SecuritySettingsPage() {
  const router = useRouter();
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [setupData, setSetupData] = useState<{ secret: string; qrSvg: string } | null>(null);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/auth/me").then(async (res) => {
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      setMfaEnabled(Boolean(data.user?.mfaEnabled));
    });
  }, [router]);

  async function startSetup() {
    setMessage(null);
    const res = await fetch("/api/v1/auth/mfa/setup", { method: "POST" });
    if (res.ok) setSetupData(await res.json());
  }

  async function submitCode(action: "enable" | "disable") {
    setMessage(null);
    const res = await fetch("/api/v1/auth/mfa/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error ?? "Verification failed");
      return;
    }
    setMfaEnabled(Boolean(data.mfaEnabled));
    setSetupData(null);
    setCode("");
    setMessage(action === "enable" ? "Two-factor authentication enabled." : "MFA disabled.");
  }

  return (
    <main className="mx-auto max-w-xl px-6 py-12">
      <a href="/dashboard" className="text-xs text-zinc-600 underline">
        ← Back to Dashboard
      </a>
      <div className="mt-4 rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold">Security & Two-Factor Authentication</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Status: <strong>{mfaEnabled ? "Enabled (TOTP)" : "Disabled"}</strong>
        </p>

        {!mfaEnabled && !setupData && (
          <button
            onClick={startSetup}
            className="mt-6 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Set Up Authenticator App (TOTP)
          </button>
        )}

        {setupData && (
          <div className="mt-6 space-y-4">
            <p className="text-sm text-zinc-700">
              Scan this QR code with Google Authenticator, Authy, or 1Password, then enter the 6-digit code below.
            </p>
            <div className="w-56" dangerouslySetInnerHTML={{ __html: setupData.qrSvg }} />
            <p className="text-xs text-zinc-500">
              Manual key: <code>{setupData.secret}</code>
            </p>
            <div className="flex gap-2">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                maxLength={6}
                className="w-40 rounded-lg border border-zinc-300 px-3 py-2 font-mono text-sm"
              />
              <button
                onClick={() => submitCode("enable")}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white"
              >
                Confirm & Enable
              </button>
            </div>
          </div>
        )}

        {mfaEnabled && (
          <div className="mt-6 space-y-3">
            <p className="text-xs text-zinc-600">
              To disable 2FA, enter your current 6-digit authenticator code:
            </p>
            <div className="flex gap-2">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                maxLength={6}
                className="w-40 rounded-lg border border-zinc-300 px-3 py-2 font-mono text-sm"
              />
              <button
                onClick={() => submitCode("disable")}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white"
              >
                Disable MFA
              </button>
            </div>
          </div>
        )}

        {message && (
          <p className="mt-4 rounded-lg bg-zinc-100 px-3 py-2 text-xs text-zinc-800">{message}</p>
        )}
      </div>
    </main>
  );
}
