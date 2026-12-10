# NuktaQR

Open-source, self-hostable dynamic QR code, digital business card, landing page, analytics, bulk management, wallet pass, and MCP platform (AGPL-3.0).

Built to target full 1:1 feature parity with enterprise QR platforms while running at **$0 locally via Docker** or on **free cloud tiers** (Cloudflare Pages/Workers + R2 + Cloudflare for SaaS, Supabase/Neon, Upstash Redis, and Resend).

## Quickstart (Windows PowerShell 5.1 & PowerShell 7+)

Run each line individually (PowerShell 5.1 does not support `&&` chaining):

```powershell
Expand-Archive -Path .\nuktaqr-monorepo-v2.zip -DestinationPath .\nuktaqr -Force
Set-Location .\nuktaqr
Copy-Item .env.example .env
docker compose up -d
pnpm install
pnpm db:push
pnpm db:seed
pnpm dev
```

- Web studio & dashboard: `http://localhost:3000`
- Demo dynamic page: `http://localhost:3000/p/demo`
- Edge redirect worker: `http://localhost:8787/demo`
- Mailpit inbox UI: `http://localhost:8025`
- MinIO console: `http://localhost:9001` (`minioadmin` / `minioadmin`)
- Start MCP server separately when needed: `pnpm mcp:dev`

## Push to GitHub Locally

```powershell
git init -b main
git add .
git commit -m "Initial NuktaQR monorepo scaffold"
git remote add origin https://github.com/<your-username>/nuktaqr.git
git push -u origin main
```

## Deploying on `nzamuwe.com` (Cloudflare DNS, $0 Tier)

1. **Dashboard & API (`qr.nzamuwe.com`):** Deploy `apps/web` to Cloudflare Pages or Vercel and bind `qr.nzamuwe.com`.
2. **Short Links & Landing Pages (`q.nzamuwe.com`):** Deploy `apps/edge-redirect` via `pnpm --filter @nuktaqr/edge-redirect deploy` and attach route `q.nzamuwe.com/*`.
3. **Asset CDN (`assets.nzamuwe.com`):** Create a Cloudflare R2 bucket `nuktaqr-assets` and attach custom domain `assets.nzamuwe.com`.
4. **Transactional Email (`mail.nzamuwe.com`):** Verify `mail.nzamuwe.com` in Resend so DNS records stay isolated from root email on `nzamuwe.com`.
5. **White-Label Custom Domains:** Enable **Cloudflare for SaaS** on `nzamuwe.com` (100 customer hostnames free) and set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ZONE_ID`.

## License

Licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)**. See [LICENSE](./LICENSE).
