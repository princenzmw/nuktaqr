"use client";

import Link from "next/link";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface Bucket {
  label: string;
  count: number;
}

interface OverviewData {
  totalScans: number;
  uniqueScans: number;
  byQr: Bucket[];
  byCountry: Bucket[];
  byDevice: Bucket[];
  byOs: Bucket[];
  byBrowser: Bucket[];
}

function BarCard({ title, items }: { title: string; items: Bucket[] }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-zinc-900">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-xs text-zinc-500">No scan data yet.</p>
      ) : (
        <div className="mt-3 space-y-2.5">
          {items.map((item) => (
            <div key={item.label}>
              <div className="flex justify-between text-xs">
                <span className="truncate font-medium text-zinc-700">{item.label}</span>
                <span className="text-zinc-500">{item.count}</span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                <div
                  className="h-full rounded-full bg-zinc-900"
                  style={{ width: `${Math.round((item.count / max) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AnalyticsPage() {
  const router = useRouter();
  const [data, setData] = useState<OverviewData | null>(null);
  const [ga4, setGa4] = useState("");
  const [metaPixel, setMetaPixel] = useState("");
  const [gtm, setGtm] = useState("");
  const [cookieBanner, setCookieBanner] = useState(true);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetch("/api/v1/analytics/overview"), fetch("/api/v1/workspace/settings")]).then(
      async ([aRes, sRes]) => {
        if (aRes.status === 401) {
          router.push("/login");
          return;
        }
        if (aRes.ok) setData(await aRes.json());
        if (sRes.ok) {
          const cfg = (await sRes.json()).adsAnalyticsConfig ?? {};
          setGa4(cfg.ga4MeasurementId ?? "");
          setMetaPixel(cfg.metaPixelId ?? "");
          setGtm(cfg.googleTagManagerId ?? "");
          setCookieBanner(cfg.cookieBannerEnabled ?? true);
        }
      }
    );
  }, [router]);

  async function savePixels(e: React.FormEvent) {
    e.preventDefault();
    setSavedMsg(null);
    const res = await fetch("/api/v1/workspace/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ga4MeasurementId: ga4.trim() || undefined,
        metaPixelId: metaPixel.trim() || undefined,
        googleTagManagerId: gtm.trim() || undefined,
        cookieBannerEnabled: cookieBanner,
      }),
    });
    if (res.ok) setSavedMsg("Analytics pixels & cookie consent settings saved.");
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/dashboard" className="text-xs text-zinc-600 underline">
            ← Back to Dashboard
          </Link>
          <h1 className="mt-2 text-2xl font-bold">Real-Time Scan Analytics & Pixels</h1>
        </div>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/api/v1/analytics/overview?format=csv"
          download="nuktaqr-analytics.csv"
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
        >
          Export CSV Report
        </a>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <p className="text-xs font-medium uppercase text-zinc-500">Total Scans</p>
          <p className="mt-1 text-3xl font-bold">{data?.totalScans ?? 0}</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <p className="text-xs font-medium uppercase text-zinc-500">Unique Scanners</p>
          <p className="mt-1 text-3xl font-bold">{data?.uniqueScans ?? 0}</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <BarCard title="Top QR Codes" items={data?.byQr ?? []} />
        <BarCard title="Countries" items={data?.byCountry ?? []} />
        <BarCard title="Devices" items={data?.byDevice ?? []} />
        <BarCard title="Operating Systems" items={data?.byOs ?? []} />
        <BarCard title="Browsers" items={data?.byBrowser ?? []} />
      </div>

      <form onSubmit={savePixels} className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold">Ads, Retargeting Pixels & Cookie Manager</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">GA4 Measurement ID</label>
            <input
              placeholder="G-XXXXXXXXXX"
              value={ga4}
              onChange={(e) => setGa4(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Meta Pixel ID</label>
            <input
              placeholder="123456789012345"
              value={metaPixel}
              onChange={(e) => setMetaPixel(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Google Tag Manager ID</label>
            <input
              placeholder="GTM-XXXXXXX"
              value={gtm}
              onChange={(e) => setGtm(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
            />
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-zinc-700">
          <input
            type="checkbox"
            checked={cookieBanner}
            onChange={(e) => setCookieBanner(e.target.checked)}
          />
          Show GDPR Cookie Consent Banner on hosted landing pages
        </label>
        <button type="submit" className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white">
          Save Pixel Settings
        </button>
        {savedMsg && <p className="text-xs text-emerald-700">{savedMsg}</p>}
      </form>
    </main>
  );
}
