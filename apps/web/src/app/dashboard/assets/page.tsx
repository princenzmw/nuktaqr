"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface AssetRow {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  publicUrl: string;
}

export default function AssetsPage() {
  const router = useRouter();
  const [items, setItems] = useState<AssetRow[]>([]);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function loadAssets() {
    const res = await fetch("/api/v1/assets");
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    if (res.ok) setItems((await res.json()).data);
  }

  useEffect(() => {
    void loadAssets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/assets", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setMsg(`Upload failed: ${data.error}`);
        return;
      }
      setMsg(`Uploaded ${data.data.fileName}`);
      await loadAssets();
    } finally {
      setUploading(false);
    }
  }

  async function deleteAsset(id: string) {
    await fetch(`/api/v1/assets/${id}`, { method: "DELETE" });
    await loadAssets();
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-6 py-10">
      <div>
        <a href="/dashboard" className="text-xs text-zinc-600 underline">
          ← Back to Dashboard
        </a>
        <h1 className="mt-2 text-2xl font-bold">File & Asset Manager (RustFS / Cloudflare R2)</h1>
        <p className="mt-1 text-xs text-zinc-500">
          Upload brand logos, PDFs, and brochure backgrounds (up to 15 MB) to use in QR Studio.
        </p>
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <label className="inline-block cursor-pointer rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800">
          {uploading ? "Uploading..." : "Upload File"}
          <input type="file" className="hidden" onChange={handleUpload} disabled={uploading} />
        </label>
        {msg && <p className="mt-3 text-xs text-zinc-700">{msg}</p>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((a) => (
          <div key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{a.fileName}</p>
              <p className="truncate text-xs text-zinc-500">
                {a.mimeType} · {(a.sizeBytes / 1024).toFixed(1)} KB
              </p>
              <a href={a.publicUrl} target="_blank" className="text-xs text-blue-600 underline">
                Open URL
              </a>
            </div>
            <button
              onClick={() => deleteAsset(a.id)}
              className="rounded-lg border border-red-200 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
            >
              Delete
            </button>
          </div>
        ))}
      </div>
    </main>
  );
}
