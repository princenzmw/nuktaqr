import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, qrCodes } from "@nuktaqr/db";
import { verifyToken } from "@/lib/auth";
import { PublicSolutionClient } from "@/components/PublicSolutionClient";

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
    notFound();
  }

  let passcodeLocked = Boolean(record.passcodeHash);
  if (passcodeLocked) {
    const jar = await cookies();
    const token = verifyToken(jar.get(`nuktaqr_unlock_${slug}`)?.value);
    if (token && token.userId === record.id) {
      passcodeLocked = false;
    }
  }

  return (
    <PublicSolutionClient
      slug={record.slug}
      name={record.name}
      solutionType={record.solutionType}
      payload={record.payload}
      passcodeLocked={passcodeLocked}
    />
  );
}
