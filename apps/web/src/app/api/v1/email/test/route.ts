import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { sendEmail } from "@/lib/email";
import { checkRateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { z } from "zod";

const schema = z.object({
  to: z.string().email(),
  subject: z.string().min(1).default("NuktaQR Transactional Email Test"),
});

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rl = await checkRateLimit(`email-test:${session.user.id}`, 5, 60);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded" },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const result = await sendEmail({
    to: parsed.data.to,
    subject: parsed.data.subject,
    html: `<p>NuktaQR email delivery is active from <strong>${process.env.SMTP_FROM || "no-reply@mail.nzamuwe.com"}</strong>.</p>`,
    text: "NuktaQR email delivery is active.",
  });

  return NextResponse.json({ data: result }, { headers: rateLimitHeaders(rl) });
}
