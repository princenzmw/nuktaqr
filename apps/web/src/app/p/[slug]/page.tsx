import { eq } from "drizzle-orm";
import { db, qrCodes } from "@nuktaqr/db";
import { getSolutionById } from "@nuktaqr/solutions";

export default async function PublicSolutionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const record = await db.query.qrCodes
    .findFirst({ where: eq(qrCodes.slug, slug) })
    .catch(() => null);

  if (!record || !record.isActive || record.deletedAt) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 text-center">
        <h1 className="text-xl font-semibold">QR Page Not Found</h1>
        <p className="mt-2 text-sm text-zinc-600">
          No active NuktaQR page exists for slug <code>{slug}</code>.
        </p>
      </main>
    );
  }

  const solution = getSolutionById(record.solutionType);

  return (
    <main className="mx-auto max-w-xl px-6 py-12">
      <div className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-700">
          {solution?.name ?? record.solutionType}
        </span>
        <h1 className="mt-3 text-2xl font-bold">{record.name}</h1>
        <pre className="mt-6 overflow-x-auto rounded-lg bg-zinc-50 p-4 text-xs text-zinc-700">
          {JSON.stringify(record.payload, null, 2)}
        </pre>
      </div>
    </main>
  );
}
