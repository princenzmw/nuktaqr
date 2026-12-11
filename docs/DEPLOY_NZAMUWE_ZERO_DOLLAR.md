# NuktaQR $0 Production Deployment Guide (`nzamuwe.com`)

This guide deploys NuktaQR live on `nzamuwe.com` with **$0/month** across every service, full production hardening, and all free external integrations enabled. The only deferred item is **Apple Wallet `.pkpass` signing** ($99/year Apple Developer Program), which is cleanly stubbed and ready to activate later.

## Subdomain Architecture
| Subdomain | Service | Cost |
| :--- | :--- | :--- |
| `qr.nzamuwe.com` | Dashboard, QR Studio & REST API (`apps/web`) | $0 |
| `q.nzamuwe.com` | Edge Short-Link Redirect Worker (`apps/edge-redirect`) | $0 (100K req/day) |
| `assets.nzamuwe.com` | Cloudflare R2 Asset CDN (`nuktaqr-assets` bucket) | $0 (10 GB, $0 egress) |
| `mail.nzamuwe.com` | Resend Transactional Email (isolated from root email) | $0 (3,000 emails/mo) |
| Customer domains | Cloudflare for SaaS Custom Hostnames | $0 (100 hostnames) |

---

## Step 1: Generate Production Secrets (PowerShell)
Run this in PowerShell to generate 3 cryptographically random 32-byte hex keys for `AUTH_SECRET`, `ENCRYPTION_KEY`, and `IP_HASH_SALT`:
```powershell
node -e "const c=require('crypto'); console.log('AUTH_SECRET=' + c.randomBytes(32).toString('hex')); console.log('ENCRYPTION_KEY=' + c.randomBytes(32).toString('hex')); console.log('IP_HASH_SALT=' + c.randomBytes(32).toString('hex'));"
```
Save these three values in a password manager.

## Step 2: Provision Supabase Postgres ($0)
1. Create a free project at `https://supabase.com/dashboard`.
2. Go to **Project Settings -> Database -> Connection string -> URI** (select **Transaction pooler** for serverless or **Direct** for migrations).
3. Push your Drizzle schema and seed the initial admin workspace from local PowerShell:
```powershell
$env:DATABASE_URL="YOUR_SUPABASE_DIRECT_CONNECTION_URI"
pnpm db:push
pnpm db:seed
Remove-Item Env:DATABASE_URL
```
4. Immediately change the seeded admin password after your first production login.

## Step 3: Provision Upstash Redis ($0)
1. Create a free Redis database at `https://console.upstash.com`.
2. Copy `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
3. These power both the **Cloudflare Worker edge cache** (`q.nzamuwe.com`) and the **API rate limiter** (`apps/web`).

## Step 4: Provision Cloudflare R2 (`assets.nzamuwe.com`, $0)
1. In the Cloudflare Dashboard, open **R2 Object Storage -> Create bucket** named `nuktaqr-assets`.
2. Open the bucket -> **Settings -> Public access -> Custom Domains -> Connect Domain** and enter `assets.nzamuwe.com`. Cloudflare creates the DNS record automatically.
3. Go to **R2 -> Manage R2 API Tokens -> Create API token** with **Object Read & Write** permission on `nuktaqr-assets`.
4. Save `S3_ENDPOINT` (`https://<ACCOUNT_ID>.r2.cloudflarestorage.com`), `S3_ACCESS_KEY_ID`, and `S3_SECRET_ACCESS_KEY`.

## Step 5: Provision Resend (`mail.nzamuwe.com`, $0)
1. In `https://resend.com/domains`, click **Add Domain** and enter `mail.nzamuwe.com` (using a subdomain protects your root `nzamuwe.com` email reputation).
2. Add the SPF/DKIM DNS records Resend gives you into Cloudflare DNS (Proxy status: **DNS only**).
3. Click **Verify DNS Records**, then create an API key (`RESEND_API_KEY`).

## Step 6: Deploy the Edge Redirect Worker (`q.nzamuwe.com`, $0)
1. Authenticate Wrangler once in PowerShell:
```powershell
Set-Location D:\Clones\CAREER\PRINCENZMW\BETTER_ME\nuktaqr\apps\edge-redirect
pnpm exec wrangler login
```
2. Push your Upstash secrets to the production Worker:
```powershell
pnpm exec wrangler secret put UPSTASH_REDIS_REST_URL --env production
pnpm exec wrangler secret put UPSTASH_REDIS_REST_TOKEN --env production
```
3. Deploy to `q.nzamuwe.com`:
```powershell
pnpm exec wrangler deploy --env production
```
4. Verify `https://q.nzamuwe.com/health` returns `{"service":"nuktaqr-edge-redirect","status":"ok","cache":"upstash-enabled"}`.

## Step 7: Deploy `apps/web` (`qr.nzamuwe.com`, $0)
1. In **Cloudflare Dashboard -> Workers & Pages -> Create -> Pages -> Connect to Git**, select `princenzmw/nuktaqr`.
   *(Alternative $0 host with zero Next.js adapter friction: Vercel Hobby connected to `princenzmw/nuktaqr` with root directory `apps/web`, then add custom domain `qr.nzamuwe.com` via a CNAME in Cloudflare DNS.)*
2. Set Root directory: `apps/web`, Build command: `pnpm --filter @nuktaqr/web build`.
3. Paste all environment variables from `.env.production.example`.
4. Attach custom domain `qr.nzamuwe.com`.
5. Verify `https://qr.nzamuwe.com/api/v1/health` reports `status: "ok"` and all free integrations active.

## Step 8: Enable Cloudflare for SaaS (100 Free White-Label Custom Domains)
1. In Cloudflare Dashboard -> `nzamuwe.com` -> **SSL/TLS -> Custom Hostnames**.
2. Set **Fallback Origin** to `q.nzamuwe.com`.
3. Create a Cloudflare API Token with **Zone -> SSL and Certificates -> Edit** on `nzamuwe.com`.
4. Add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ZONE_ID` to `apps/web` environment variables.

## Step 9: Enable Free External Integrations ($0)
- **Google Wallet Passes ($0):** Create a free issuer account at `https://pay.google.com/business/console`, create a Google Cloud Service Account with Wallet Object Issuer role, download its JSON key, and set `GOOGLE_WALLET_ISSUER_ID`, `GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL`, and `GOOGLE_WALLET_PRIVATE_KEY`.
- **Vision Business Card OCR ($0):** Create a free Gemini API key at `https://aistudio.google.com/apikey` and set `OCR_PROVIDER=gemini` and `OCR_LLM_API_KEY`.

## Deferred Paid Feature (For Later)
- **Apple Wallet `.pkpass` Live Signing ($99/year):** Requires enrolling in the Apple Developer Program to create a Pass Type ID certificate (`APPLE_PASS_CERT_BASE64`, `APPLE_WWDR_CERT_BASE64`). NuktaQR already generates the complete `pass.json` manifest and cleanly reports `deferred_paid_signing` until you add those certs later.
