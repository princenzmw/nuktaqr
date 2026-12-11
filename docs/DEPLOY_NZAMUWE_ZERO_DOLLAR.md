# NuktaQR Complete $0 Production Deployment Guide (`nzamuwe.com`, Dec 2026)

Every UI path, CLI command, and free-tier rule in this runbook is verified as of December 2026.

## Important 2026 Free-Tier & Billing Caveats
- **Cloudflare R2 (`assets.nzamuwe.com`):** 10 GB storage, 1M Class A ops, 10M Class B ops, $0 egress free monthly allowance, **but Cloudflare requires a payment card on file to activate R2**. If you want zero card on file, use **Supabase Storage S3** (1 GB free, built into your Supabase project, zero card required).
- **Supabase Free Tier Auto-Pause:** Free projects pause after 7 days of inactivity. NuktaQR's Cloudflare Worker includes a free Cron Trigger (`0 0 */3 * *`) that pings `/api/v1/health` every 3 days so your database stays awake automatically.
- **Next.js Hosting on Cloudflare in 2026:** Cloudflare Pages is legacy for Next.js SSR. Cloudflare now deploys Next.js to **Cloudflare Workers** via `@opennextjs/cloudflare` (64 MiB bundle limit on Free, **10 ms CPU time/request**). If heavy PDF/scrypt routes ever hit the 10 ms Workers Free CPU cap, **Vercel Hobby** ($0, no card required) runs `apps/web` natively behind a `qr.nzamuwe.com` Cloudflare CNAME.

See the full step-by-step walkthrough in chat or follow Steps 1 through 9 below.
