export interface Env {
  APP_ORIGIN: string;
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
}

interface CachedRoute {
  id: string;
  solutionType: string;
  hasHostedPage: boolean;
  targetUrl?: string;
  passcodeProtected?: boolean;
  utmQuery?: string;
  iosUrl?: string;
  androidUrl?: string;
}

function detectDevice(ua: string): { deviceType: string; os: string; browser: string } {
  const lower = ua.toLowerCase();
  const deviceType = /ipad|tablet/.test(lower)
    ? "tablet"
    : /mobi|android|iphone/.test(lower)
      ? "mobile"
      : "desktop";
  const os = /iphone|ipad|ios/.test(lower)
    ? "iOS"
    : /android/.test(lower)
      ? "Android"
      : /windows/.test(lower)
        ? "Windows"
        : /mac os/.test(lower)
          ? "macOS"
          : "Linux";
  const browser = /edg/.test(lower)
    ? "Edge"
    : /chrome/.test(lower)
      ? "Chrome"
      : /safari/.test(lower)
        ? "Safari"
        : /firefox/.test(lower)
          ? "Firefox"
          : "Other";
  return { deviceType, os, browser };
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const slug = url.pathname.replace(/^\/+/, "").split("/")[0];

    if (!slug || slug === "health") {
      return Response.json({ service: "nuktaqr-edge-redirect", status: "ok" });
    }

    const origin = env.APP_ORIGIN.replace(/\/+$/, "");
    const resolveRes = await fetch(`${origin}/api/v1/resolve/${encodeURIComponent(slug)}`, {
      headers: { "x-nuktaqr-host": url.host },
    });

    if (!resolveRes.ok) {
      return new Response("QR code not found or expired.", { status: resolveRes.status });
    }

    const route = (await resolveRes.json()) as CachedRoute;
    const ua = request.headers.get("user-agent") ?? "";
    const device = detectDevice(ua);
    const cf = (request as Request & { cf?: Record<string, unknown> }).cf ?? {};

    // Fire-and-forget scan analytics logging so redirects stay sub-25ms
    ctx.waitUntil(
      fetch(`${origin}/api/v1/analytics/ingest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qrCodeId: route.id,
          ip: request.headers.get("cf-connecting-ip") ?? "127.0.0.1",
          country: cf.country ?? null,
          region: cf.region ?? null,
          city: cf.city ?? null,
          referrer: request.headers.get("referer") ?? null,
          ...device,
        }),
      }).catch(() => undefined)
    );

    if (route.passcodeProtected || route.hasHostedPage || !route.targetUrl) {
      return Response.redirect(`${origin}/p/${encodeURIComponent(slug)}`, 302);
    }

    // Smart App Download OS routing
    if (route.solutionType === "app-download") {
      if (device.os === "iOS" && route.iosUrl) return Response.redirect(route.iosUrl, 302);
      if (device.os === "Android" && route.androidUrl) return Response.redirect(route.androidUrl, 302);
    }

    const destination = new URL(route.targetUrl);
    if (route.utmQuery) {
      for (const [k, v] of new URLSearchParams(route.utmQuery).entries()) {
        destination.searchParams.set(k, v);
      }
    }
    return Response.redirect(destination.toString(), 302);
  },
};
