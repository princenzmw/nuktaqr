"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function EnterprisePage() {
  const router = useRouter();
  const [domains, setDomains] = useState<Array<{ id: string; hostname: string; status: string; sslStatus: string }>>([]);
  const [newHost, setNewHost] = useState("");
  const [subAccounts, setSubAccounts] = useState<Array<{ id: string; name: string; slug: string }>>([]);
  const [newSub, setNewSub] = useState("");
  const [apiKeys, setApiKeys] = useState<Array<{ id: string; name: string; keyPrefix: string }>>([]);
  const [newKeyName, setNewKeyName] = useState("");
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [webhooks, setWebhooks] = useState<Array<{ id: string; url: string; events: string[] }>>([]);
  const [newWebhookUrl, setNewWebhookUrl] = useState("");
  const [ocrInput, setOcrInput] = useState("Jane Muthoni\nHead of Growth\nSavannah Labs\njane@savannahlabs.ke\n+254 712 345 678\nhttps://savannahlabs.ke");
  const [ocrResult, setOcrResult] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function loadAll() {
    const [dRes, tRes, kRes, wRes] = await Promise.all([
      fetch("/api/v1/domains"),
      fetch("/api/v1/team"),
      fetch("/api/v1/keys"),
      fetch("/api/v1/webhooks"),
    ]);
    if (dRes.status === 401) {
      router.push("/login");
      return;
    }
    if (dRes.ok) setDomains((await dRes.json()).data);
    if (tRes.ok) setSubAccounts((await tRes.json()).subAccounts);
    if (kRes.ok) setApiKeys((await kRes.json()).data);
    if (wRes.ok) setWebhooks((await wRes.json()).data);
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function addDomain(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/domains", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hostname: newHost }),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg(data.dnsInstruction);
      setNewHost("");
      await loadAll();
    }
  }

  async function createSubAccount(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/team", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "create-subaccount", name: newSub }),
    });
    if (res.ok) {
      setNewSub("");
      await loadAll();
    }
  }

  async function createApiKey(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newKeyName }),
    });
    const data = await res.json();
    if (res.ok) {
      setCreatedKey(data.plaintextKey);
      setNewKeyName("");
      await loadAll();
    }
  }

  async function addWebhook(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/webhooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: newWebhookUrl }),
    });
    if (res.ok) {
      setNewWebhookUrl("");
      await loadAll();
    }
  }

  async function runOcr(saveToContacts: boolean) {
    const res = await fetch("/api/v1/ocr/business-card", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rawText: ocrInput, saveToContacts }),
    });
    if (res.ok) {
      const data = await res.json();
      setOcrResult(JSON.stringify(data, null, 2));
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <a href="/dashboard" className="text-xs text-zinc-600 underline">
            ← Back to Dashboard
          </a>
          <h1 className="mt-2 text-2xl font-bold">Enterprise, White-Label, API & OCR</h1>
        </div>
        <a
          href="/api/v1/gdpr/export"
          className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-medium hover:bg-zinc-50"
        >
          Download GDPR Data Export (JSON)
        </a>
      </div>

      {msg && <p className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold">White-Label Custom Domains (Cloudflare for SaaS)</h2>
          <form onSubmit={addDomain} className="flex gap-2">
            <input
              required
              placeholder="qr.clientbrand.com"
              value={newHost}
              onChange={(e) => setNewHost(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
            />
            <button type="submit" className="rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white">
              Add Domain
            </button>
          </form>
          <div className="space-y-1.5 text-xs">
            {domains.map((d) => (
              <div key={d.id} className="flex justify-between rounded-lg bg-zinc-50 px-3 py-2">
                <code>{d.hostname}</code>
                <span className="text-zinc-500">{d.sslStatus}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold">Sub-Accounts & RBAC Workspaces</h2>
          <form onSubmit={createSubAccount} className="flex gap-2">
            <input
              required
              placeholder="Client or Department Name"
              value={newSub}
              onChange={(e) => setNewSub(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
            />
            <button type="submit" className="rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white">
              Create
            </button>
          </form>
          <div className="space-y-1.5 text-xs">
            {subAccounts.map((s) => (
              <div key={s.id} className="flex justify-between rounded-lg bg-zinc-50 px-3 py-2">
                <strong>{s.name}</strong>
                <code className="text-zinc-500">{s.slug}</code>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold">REST API & MCP Keys</h2>
          <form onSubmit={createApiKey} className="flex gap-2">
            <input
              required
              placeholder="Key name (e.g. MCP Assistant)"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
            />
            <button type="submit" className="rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white">
              Generate
            </button>
          </form>
          {createdKey && (
            <p className="rounded-lg bg-amber-50 p-2.5 font-mono text-xs text-amber-900">
              Copy now (shown once): {createdKey}
            </p>
          )}
          <div className="space-y-1.5 text-xs">
            {apiKeys.map((k) => (
              <div key={k.id} className="flex justify-between rounded-lg bg-zinc-50 px-3 py-2">
                <span>{k.name}</span>
                <code>{k.keyPrefix}...</code>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold">CRM & Zapier Outbound Webhooks</h2>
          <form onSubmit={addWebhook} className="flex gap-2">
            <input
              type="url"
              required
              placeholder="https://hooks.example.com/nuktaqr"
              value={newWebhookUrl}
              onChange={(e) => setNewWebhookUrl(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
            />
            <button type="submit" className="rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white">
              Add Hook
            </button>
          </form>
          <div className="space-y-1.5 text-xs">
            {webhooks.map((w) => (
              <div key={w.id} className="rounded-lg bg-zinc-50 px-3 py-2">
                <p className="truncate font-mono">{w.url}</p>
                <p className="text-zinc-500">{w.events.join(", ")}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold">AI Business Card Reader (Local $0 OCR Parser)</h2>
        <textarea
          rows={5}
          value={ocrInput}
          onChange={(e) => setOcrInput(e.target.value)}
          className="w-full rounded-lg border border-zinc-300 p-3 font-mono text-xs"
        />
        <div className="flex gap-2">
          <button
            onClick={() => runOcr(false)}
            className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-medium hover:bg-zinc-50"
          >
            Extract Fields
          </button>
          <button
            onClick={() => runOcr(true)}
            className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"
          >
            Extract & Save to Contacts CRM
          </button>
        </div>
        {ocrResult && (
          <pre className="overflow-x-auto rounded-lg bg-zinc-50 p-3 text-xs">{ocrResult}</pre>
        )}
      </section>
    </main>
  );
}
