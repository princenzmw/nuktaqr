"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { QR_SOLUTIONS } from "@nuktaqr/solutions";

interface BatchRow {
  id: string;
  name: string;
  solutionType: string;
  status: string;
  totalRows: number;
  processedRows: number;
  createdAt: string;
}

export default function BulkPage() {
  const router = useRouter();
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [batchName, setBatchName] = useState("Team Cards Batch");
  const [solutionType, setSolutionType] = useState("digital-business-card");
  const [csvText, setCsvText] = useState(
    "name,slug,firstName,lastName,title,organization,email\nAlice Card,,Alice,Wanjiku,Designer,NuktaQR,alice@nzamuwe.com\nBob Card,,Bob,Otieno,Engineer,NuktaQR,bob@nzamuwe.com"
  );
  const [msg, setMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function loadBatches() {
    const res = await fetch("/api/v1/bulk");
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    if (res.ok) setBatches((await res.json()).data);
  }

  useEffect(() => {
    void loadBatches();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvText(await file.text());
  }

  async function runBulk(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMsg(null);
    try {
      const res = await fetch("/api/v1/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batchName, solutionType, csvText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(`Error: ${data.error}`);
        return;
      }
      setMsg(`Created ${data.createdCount} dynamic QR codes in batch "${data.batch.name}".`);
      await loadBatches();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-6 py-10">
      <div>
        <a href="/dashboard" className="text-xs text-zinc-600 underline">
          ← Back to Dashboard
        </a>
        <h1 className="mt-2 text-2xl font-bold">Bulk QR Upload & A4 Print Sheets</h1>
      </div>

      <form onSubmit={runBulk} className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Batch Name</label>
            <input
              value={batchName}
              onChange={(e) => setBatchName(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Solution Type</label>
            <select
              value={solutionType}
              onChange={(e) => setSolutionType(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            >
              {QR_SOLUTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <a
            href={`/api/v1/bulk/template?solutionType=${solutionType}`}
            className="rounded-lg border border-zinc-300 px-3 py-1.5 font-medium hover:bg-zinc-50"
          >
            Download Sample CSV Template
          </a>
          <input type="file" accept=".csv,text/csv" onChange={handleFileUpload} className="text-xs" />
        </div>

        <textarea
          rows={6}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          className="w-full rounded-lg border border-zinc-300 p-3 font-mono text-xs"
        />

        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
        >
          {submitting ? "Generating..." : "Create Bulk QR Batch"}
        </button>
        {msg && <p className="text-xs text-emerald-700">{msg}</p>}
      </form>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold">Completed Batches ({batches.length})</h2>
        <div className="mt-3 divide-y divide-zinc-100">
          {batches.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div>
                <strong>{b.name}</strong>{" "}
                <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs">{b.solutionType}</span>
                <p className="text-xs text-zinc-500">
                  {b.processedRows}/{b.totalRows} QR codes · Status: {b.status}
                </p>
              </div>
              <a
                href={`/api/v1/bulk/${b.id}/print-sheet?cols=3&rows=4`}
                className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50"
              >
                Download A4 Print Sheet (PDF)
              </a>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
