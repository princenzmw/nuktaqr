import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, users, workspaces, workspaceMembers, folders } from "@nuktaqr/db";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { z } from "zod";
import crypto from "node:crypto";

const registerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  workspaceName: z.string().min(2).max(120).optional(),
});

export async function POST(req: Request) {
  const parsed = registerSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase().trim();
  const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing.length > 0) {
    return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
  }

  const [user] = await db
    .insert(users)
    .values({
      email,
      name: parsed.data.name.trim(),
      passwordHash: hashPassword(parsed.data.password),
    })
    .returning();

  const wsName = parsed.data.workspaceName?.trim() || `${parsed.data.name.trim()}'s Workspace`;
  const wsSlug = `${wsName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32)}-${crypto.randomBytes(2).toString("hex")}`;

  const [workspace] = await db
    .insert(workspaces)
    .values({ name: wsName, slug: wsSlug })
    .returning();

  if (!user || !workspace) {
    return NextResponse.json({ error: "Failed to initialize account" }, { status: 500 });
  }

  await db.insert(workspaceMembers).values({
    workspaceId: workspace.id,
    userId: user.id,
    role: "owner",
  });

  await db.insert(folders).values({
    workspaceId: workspace.id,
    name: "General",
  });

  await setSessionCookie(user.id, workspace.id);
  return NextResponse.json(
    {
      user: { id: user.id, email: user.email, name: user.name, mfaEnabled: false },
      workspace,
    },
    { status: 201 }
  );
}
