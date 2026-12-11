import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, users, workspaces, workspaceMembers } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";
import { z } from "zod";
import crypto from "node:crypto";

const actionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("create-subaccount"),
    name: z.string().min(2).max(120),
  }),
  z.object({
    type: z.literal("add-member"),
    email: z.string().email(),
    role: z.enum(["admin", "editor", "viewer"]).default("editor"),
  }),
]);

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const wsId = session.workspace.workspaceId;
  const members = await db
    .select({
      id: workspaceMembers.id,
      role: workspaceMembers.role,
      userName: users.name,
      userEmail: users.email,
    })
    .from(workspaceMembers)
    .innerJoin(users, eq(workspaceMembers.userId, users.id))
    .where(eq(workspaceMembers.workspaceId, wsId));

  const subAccounts = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.parentWorkspaceId, wsId));

  return NextResponse.json({ members, subAccounts });
}

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = actionSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  if (parsed.data.type === "create-subaccount") {
    const slug = `${parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 28)}-${crypto.randomBytes(2).toString("hex")}`;
    const [sub] = await db
      .insert(workspaces)
      .values({
        name: parsed.data.name.trim(),
        slug,
        parentWorkspaceId: session.workspace.workspaceId,
      })
      .returning();

    if (sub) {
      await db.insert(workspaceMembers).values({
        workspaceId: sub.id,
        userId: session.user.id,
        role: "owner",
      });
    }
    return NextResponse.json({ data: sub }, { status: 201 });
  }

  const [targetUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, parsed.data.email.toLowerCase().trim()))
    .limit(1);

  if (!targetUser) {
    return NextResponse.json(
      { error: "User must register an account first before being added to this workspace." },
      { status: 404 }
    );
  }

  const [member] = await db
    .insert(workspaceMembers)
    .values({
      workspaceId: session.workspace.workspaceId,
      userId: targetUser.id,
      role: parsed.data.role,
    })
    .onConflictDoNothing()
    .returning();

  return NextResponse.json({ data: member }, { status: 201 });
}
