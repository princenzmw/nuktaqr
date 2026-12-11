import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db, webhooks } from "@nuktaqr/db";

export function signWebhookPayload(secret: string, body: string): string {
  return crypto.createHmac("sha256", secret).update(body).digest("hex");
}

export async function dispatchWorkspaceWebhook(params: {
  workspaceId: string;
  event: string;
  data: Record<string, unknown>;
}): Promise<number> {
  const activeHooks = await db
    .select()
    .from(webhooks)
    .where(and(eq(webhooks.workspaceId, params.workspaceId), eq(webhooks.isActive, true)));

  const body = JSON.stringify({
    event: params.event,
    timestamp: new Date().toISOString(),
    data: params.data,
  });

  let delivered = 0;
  for (const hook of activeHooks) {
    if (!hook.events.includes(params.event) && !hook.events.includes("*")) continue;
    const signature = signWebhookPayload(hook.secret, body);
    const res = await fetch(hook.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-NuktaQR-Event": params.event,
        "X-NuktaQR-Signature": `sha256=${signature}`,
      },
      body,
    }).catch(() => null);
    if (res?.ok) delivered++;
  }
  return delivered;
}
