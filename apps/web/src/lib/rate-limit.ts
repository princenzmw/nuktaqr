export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  backend: "upstash" | "memory";
}

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const memoryStore = new Map<string, MemoryBucket>();

export async function checkRateLimit(
  key: string,
  limit = 60,
  windowSeconds = 60,
  fetchFn: typeof fetch = fetch
): Promise<RateLimitResult> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  const now = Date.now();
  const windowKey = `nuktaqr:rl:${key}:${Math.floor(now / (windowSeconds * 1000))}`;
  const resetAt = (Math.floor(now / (windowSeconds * 1000)) + 1) * windowSeconds * 1000;

  if (url && token) {
    try {
      const base = url.replace(/\/+$/, "");
      const res = await fetchFn(`${base}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", windowKey],
          ["EXPIRE", windowKey, windowSeconds],
        ]),
      });

      if (res.ok) {
        const data = (await res.json()) as Array<{ result?: number }>;
        const count = Number(data?.[0]?.result ?? 1);
        return {
          allowed: count <= limit,
          limit,
          remaining: Math.max(0, limit - count),
          resetAt,
          backend: "upstash",
        };
      }
    } catch {
      // Fall through to local memory limiter on transient network error
    }
  }

  const existing = memoryStore.get(windowKey);
  if (!existing || existing.resetAt <= now) {
    memoryStore.set(windowKey, { count: 1, resetAt });
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - 1),
      resetAt,
      backend: "memory",
    };
  }

  existing.count += 1;
  return {
    allowed: existing.count <= limit,
    limit,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
    backend: "memory",
  };
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
  };
}

export function resetMemoryRateLimiter(): void {
  memoryStore.clear();
}
