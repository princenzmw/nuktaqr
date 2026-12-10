import { QR_SOLUTIONS } from "@nuktaqr/solutions";
import { QrStudioPreview } from "@/components/QrStudioPreview";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <header className="mb-10 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-block rounded-full bg-zinc-900 px-3 py-1 text-xs font-medium text-white">
            AGPL-3.0 Open Source
          </span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight">NuktaQR</h1>
          <p className="mt-1 text-zinc-600">
            Self-hostable dynamic QR studio, {QR_SOLUTIONS.length} hosted solutions, analytics,
            bulk generation, wallet passes, and MCP server.
          </p>
        </div>
        <div className="flex gap-3 text-sm">
          <a
            href="/dashboard"
            className="rounded-lg bg-zinc-900 px-4 py-2 font-medium text-white hover:bg-zinc-800"
          >
            Open Dashboard
          </a>
          <a
            href="/api/health"
            className="rounded-lg border border-zinc-300 px-4 py-2 font-medium hover:bg-zinc-100"
          >
            API Health
          </a>
        </div>
      </header>

      <QrStudioPreview />
    </main>
  );
}
