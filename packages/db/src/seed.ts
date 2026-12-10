import { config } from "dotenv";
config({ path: "../../.env" });
config();

import { eq } from "drizzle-orm";
import { db, sql, users, workspaces, workspaceMembers, folders, qrCodes } from "./index";

async function seed() {
  console.log("Seeding NuktaQR default workspace...");

  let [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, "admin@nzamuwe.com"))
    .limit(1);

  if (!user) {
    [user] = await db
      .insert(users)
      .values({
        email: "admin@nzamuwe.com",
        name: "NuktaQR Admin",
      })
      .returning();
  }

  let [workspace] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.slug, "default"))
    .limit(1);

  if (!workspace) {
    [workspace] = await db
      .insert(workspaces)
      .values({
        name: "NuktaQR Default Workspace",
        slug: "default",
      })
      .returning();
  }

  if (user && workspace) {
    await db
      .insert(workspaceMembers)
      .values({
        workspaceId: workspace.id,
        userId: user.id,
        role: "owner",
      })
      .onConflictDoNothing();

    const existingDemo = await db
      .select()
      .from(qrCodes)
      .where(eq(qrCodes.slug, "demo"))
      .limit(1);

    if (existingDemo.length === 0) {
      const [folder] = await db
        .insert(folders)
        .values({
          workspaceId: workspace.id,
          name: "Getting Started",
        })
        .returning();

      await db.insert(qrCodes).values({
        workspaceId: workspace.id,
        folderId: folder?.id ?? null,
        name: "Demo Digital Business Card",
        slug: "demo",
        mode: "dynamic",
        solutionType: "digital-business-card",
        payload: {
          firstName: "Prince",
          lastName: "Nzamuwe",
          organization: "NuktaQR",
          title: "Creator",
          website: "https://nzamuwe.com",
        },
        designConfig: {
          bodyShape: "rounded",
          frameStyle: "scan-me-bottom",
          frameText: "CONNECT",
          foregroundColor: "#111827",
        },
      });
    }
  }

  console.log("Seed complete. Demo workspace ID:", workspace?.id);
  await sql.end();
}

seed().catch(async (err) => {
  console.error("Seed failed:", err);
  await sql.end();
  process.exit(1);
});
