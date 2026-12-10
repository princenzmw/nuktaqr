import { QR_SOLUTIONS } from "@nuktaqr/solutions";
import { QrStudioPreview } from "@/components/QrStudioPreview";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-block rounded-full bg-zinc-900 px-3 py-1 text-xs font-medium text-white">
            AGPL-3.0 Open Source
          </span>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">NuktaQR</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Self-hostable dynamic QR studio with {QR_SOLUTIONS.length} solutions, 21 shapes,
            4096px PNG/SVG/PDF/EPS export, and TOTP MFA.
          </p>
        </div>
        <div className="flex gap-2 text-sm">
          <a
            href="/login"
            className="rounded-lg border border-zinc-300 px-4 py-2 font-medium hover:bg-zinc-100"
          >
            Sign In
          </a>
          <a
            href="/dashboard"
            className="rounded-lg bg-zinc-900 px-4 py-2 font-medium text-white hover:bg-zinc-800"
          >
            Dashboard
          </a>
        </div>
      </header>

      <QrStudioPreview />
    </main>
  );
}
