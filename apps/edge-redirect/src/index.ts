export interface Env {
  APP_ORIGIN: string;
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
  EDGE_CACHE_TTL_SECONDS?: string;
  EDGE_INGEST_SECRET?: string;
}

export interface CachedRoute {
  id: string;
  solutionType: string;
  hasHostedPage: boolean;
  targetUrl?: string;
  passcodeProtected?: boolean;
  utmQuery?: string;
  iosUrl?: string;
  androidUrl?: string;
}

export function detectDevice(ua: string): { deviceType: string; os: string; browser: string } {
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

async function getCachedRoute(
  cacheKey: string,
  env: Env,
  fetchFn: typeof fetch = fetch
): Promise<CachedRoute | null> {
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) return null;
  try {
    const base = env.UPSTASH_REDIS_REST_URL.replace(/\/+$/, "");
    const res = await fetchFn(`${base}/get/${encodeURIComponent(cacheKey)}`, {
      headers: { Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: string | null };
    if (!data.result) return null;
    return JSON.parse(data.result) as CachedRoute;
  } catch {
    return null;
  }
}

async function setCachedRoute(
  cacheKey: string,
  route: CachedRoute,
  env: Env,
  fetchFn: typeof fetch = fetch
): Promise<void> {
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) return;
  const ttl = Number(env.EDGE_CACHE_TTL_SECONDS || "60");
  try {
    const base = env.UPSTASH_REDIS_REST_URL.replace(/\/+$/, "");
    await fetchFn(`${base}/setex/${encodeURIComponent(cacheKey)}/${ttl}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(route),
    });
  } catch {
    // Non-fatal cache write failure
  }
}

export async function handleEdgeRequest(
  request: Request,
  env: Env,
  ctx: { waitUntil: (promise: Promise<unknown>) => void },
  fetchFn: typeof fetch = fetch
): Promise<Response> {
  const url = new URL(request.url);
  const slug = url.pathname.replace(/^\/+/, "").split("/")[0];

  if (!slug || slug === "health") {
    return Response.json({
      service: "nuktaqr-edge-redirect",
      status: "ok",
      cache: env.UPSTASH_REDIS_REST_URL ? "upstash-enabled" : "origin-only",
      host: url.host,
    });
  }

  const origin = env.APP_ORIGIN.replace(/\/+$/, "");
  const cacheKey = `nuktaqr:route:${url.host}:${slug}`;

  let route = await getCachedRoute(cacheKey, env, fetchFn);
  let cacheStatus = "HIT";

  if (!route) {
    cacheStatus = "MISS";
    const resolveRes = await fetchFn(`${origin}/api/v1/resolve/${encodeURIComponent(slug)}`, {
      headers: { "x-nuktaqr-host": url.host },
    });

    if (!resolveRes.ok) {
      return Response.redirect(`${origin}/p/${encodeURIComponent(slug)}?status=unavailable`, 302);
    }

    route = (await resolveRes.json()) as CachedRoute;
    ctx.waitUntil(setCachedRoute(cacheKey, route, env, fetchFn));
  }

  const ua = request.headers.get("user-agent") ?? "";
  const device = detectDevice(ua);
  const cf = (request as Request & { cf?: Record<string, unknown> }).cf ?? {};

  const ingestHeaders: Record<string, string> = { "Content-Type": "application/json" };
  if (env.EDGE_INGEST_SECRET) {
    ingestHeaders["x-nuktaqr-edge-secret"] = env.EDGE_INGEST_SECRET;
  }

  // Non-blocking scan analytics ingestion
  ctx.waitUntil(
    fetchFn(`${origin}/api/v1/analytics/ingest`, {
      method: "POST",
      headers: ingestHeaders,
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

  let redirectTarget: string;
  if (route.passcodeProtected || route.hasHostedPage || !route.targetUrl) {
    redirectTarget = `${origin}/p/${encodeURIComponent(slug)}`;
  } else if (route.solutionType === "app-download" && device.os === "iOS" && route.iosUrl) {
    redirectTarget = route.iosUrl;
  } else if (route.solutionType === "app-download" && device.os === "Android" && route.androidUrl) {
    redirectTarget = route.androidUrl;
  } else {
    const destination = new URL(route.targetUrl);
    if (route.utmQuery) {
      for (const [k, v] of new URLSearchParams(route.utmQuery).entries()) {
        destination.searchParams.set(k, v);
      }
    }
    redirectTarget = destination.toString();
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: redirectTarget,
      "X-NuktaQR-Cache": cacheStatus,
      "Cache-Control": "no-store",
    },
  });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return handleEdgeRequest(request, env, ctx);
  },

  // Prevents Supabase Free Tier 7-day inactivity auto-pause by pinging /api/v1/health every 3 days
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    const origin = env.APP_ORIGIN.replace(/\/+$/, "");
    ctx.waitUntil(fetch(`${origin}/api/v1/health`).catch(() => undefined));
  },
};
