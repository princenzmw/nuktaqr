export async function purgeEdgeRouteCache(
  slug: string,
  hosts: string[] = ["q.nzamuwe.com"],
  fetchFn: typeof fetch = fetch
): Promise<void> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token || !slug) return;

  const base = url.replace(/\/+$/, "");
  const uniqueHosts = Array.from(new Set(hosts.filter(Boolean)));
  if (uniqueHosts.length === 0) return;

  const commands = uniqueHosts.map((host) => ["DEL", `nuktaqr:route:${host}:${slug}`]);
  await fetchFn(`${base}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
  }).catch(() => undefined);
}
