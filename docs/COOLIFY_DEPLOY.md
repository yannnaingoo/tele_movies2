# Coolify deployment (repeatable / fresh clone)

Deploy **`nextjs-frontend/`** as a Node.js app on Coolify. Use a **new** Supabase project per deployment. Do not reuse the original project’s hidden SQL or privileges—everything required is in `supabase/migrations/` (`001` → `029`).

## Prerequisites

1. GitHub clone of this repository
2. Brand-new Supabase project
3. Coolify application (any domain)

## 1. Database (new Supabase)

In the Supabase SQL Editor (or `psql` / `scripts/apply_migration.sh`), apply **every** file in order:

```text
supabase/migrations/001_….sql
…
supabase/migrations/028_….sql
supabase/migrations/029_public_table_privileges.sql   ← required for anon SELECT
```

```bash
export DATABASE_URL='postgresql://postgres:PASSWORD@db.PROJECT_REF.supabase.co:5432/postgres'
for f in supabase/migrations/*.sql; do
  ./scripts/apply_migration.sh "$(basename "$f")"
done
```

`029` grants least-privilege table access so public pages work on a fresh project without relying on the old database’s ACLs.

## 2. Coolify application settings

| Setting | Value |
|---------|--------|
| **Base Directory** | `nextjs-frontend` |
| **Build Pack** | Nixpacks (or Dockerfile in `nextjs-frontend/`) |
| **Install** | `npm ci` (Nixpacks default) |
| **Build** | `npm run build` |
| **Start** | `npm run start` |
| **Port** | `3000` |
| **Domain** | Your domain (any) — do not hardcode in the repo |

Root `package.json` exists so Nixpacks can detect Node even if Base Directory is unset; **always set Base Directory = `nextjs-frontend`** to avoid duplicate lockfile warnings.

### Build env (important)

| Variable | Build time | Runtime |
|----------|------------|---------|
| `NODE_ENV` | **Off** (runtime only) — or use `development` at build | `production` |
| `NEXT_PUBLIC_SUPABASE_URL` | **On** | **On** |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **On** | **On** |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Legacy alias (optional) | Legacy alias (optional) |
| `SUPABASE_SECRET_KEY` | Off (runtime only) | **On** |
| `SUPABASE_SERVICE_ROLE_KEY` | Legacy alias (optional) | Legacy alias (optional) |
| `ADMIN_SESSION_SECRET` | Off (runtime only) | **On** |

Coolify warns when `NODE_ENV=production` is available at build time — it skips devDependencies (`typescript`, etc.) and can break `next build`.

If the build dies at **“Collecting page data”** with exit code **255**, increase the server/build container memory (≥ **2 GB** RAM recommended for Next.js 15).

## 3. Environment variables (Coolify)

### Public (build + runtime)

| Variable | Required |
|----------|----------|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Legacy alias (optional) |
| `NEXT_PUBLIC_SITE_URL` | Yes — `https://your-coolify-domain` (use `http://…` for sslip.io HTTP previews) |
| `ADMIN_COOKIE_SECURE` | Optional — `false` forces non-Secure cookies on HTTP; `true` forces Secure |

### Server-only secrets (runtime only — never `NEXT_PUBLIC_`)

| Variable | Required |
|----------|----------|
| `SUPABASE_SECRET_KEY` | Yes — admin + scrapers + writes |
| `SUPABASE_SERVICE_ROLE_KEY` | Legacy alias (optional) |
| `ADMIN_SESSION_SECRET` | Yes — session HMAC + default bootstrap gate |
| `ADMIN_BOOTSTRAP_SECRET` | Optional — if set, first-admin form must use this instead of session secret |
| `CRON_SECRET` | Yes if you call cron routes |
| `TELEGRAM_BOT_TOKEN` | If using Telegram |
| `TELEGRAM_SITE_URL` | Same public HTTPS origin as the site |
| `SMTP_*` | If using password reset email |
| `GROQ_API_KEY` | Optional captions |

Copy from `nextjs-frontend/.env.example`. Use **this deployment’s** Supabase keys only.

## 4. First admin (bootstrap)

1. Open `https://YOUR_DOMAIN/admin/login`
2. When `admin_users` is empty, the UI shows **Create first admin**
3. Enter username, email, password, and **Bootstrap secret** (= `ADMIN_BOOTSTRAP_SECRET` or `ADMIN_SESSION_SECRET`)
4. Submit → creates `superadmin` → signs in

Rules:

| Admins in DB | Who can create admins |
|--------------|------------------------|
| 0 | Anyone with the bootstrap secret (one-time window) |
| ≥ 1 | Signed-in admin session only |

## 5. Cloudflare DNS + TLS

Coolify/Traefik already terminates TLS and obtains Let's Encrypt certificates for
the app domains, so the origin must be reached over HTTPS.

| Setting | Value | Why |
|---------|-------|-----|
| `A` record → server IP | **DNS only** (grey cloud) *or* proxied + Full (strict) | Let's Encrypt HTTP-01 needs to reach `/.well-known/acme-challenge/` on port 80 |
| SSL/TLS → Encryption mode | **Full (strict)** when proxied | Origin has a valid LE cert; Flexible makes Cloudflare talk plain HTTP to Traefik, which redirects to HTTPS → `ERR_TOO_MANY_REDIRECTS` |

### Adding a second domain (alias)

1. Add the new `A` records (apex + `www`) in that zone's Cloudflare DNS.
2. In Coolify → application → **Configuration → Domains**, append the new hosts to the
   existing comma-separated list, keeping the primary domain **first**:
   ```
   https://zenlamtuang.store,https://www.zenlamtuang.store,https://myanallcar.online,https://www.myanallcar.online
   ```
3. **Redeploy** — Coolify only regenerates the Traefik routers (and requests the new
   Let's Encrypt certificates) on deploy. Traefik will add `myanallcar.online` and
   `www.myanallcar.online` to `acme.json` automatically.
4. Keep `redirect = non-www` so each `www.<domain>` redirects to its own apex.
   The app's canonical URL stays `NEXT_PUBLIC_SITE_URL` (the primary domain).

Symptom of a wrong mode: every URL through Cloudflare returns `302` to itself
(`curl -I https://DOMAIN/` → `location: https://DOMAIN/`), while hitting the
origin directly with `curl -k --resolve DOMAIN:443:SERVER_IP https://DOMAIN/`
returns `200`.

## 6. Smoke checks

| Check | Expect |
|-------|--------|
| `GET /api/health/db` | `"ok": true`, `hasServiceRole: true` |
| Home / navbar | No `permission denied for table …` |
| `/admin/login` | Bootstrap or sign-in works |
| Admin → Videos | Lists (may be empty) |

## 7. Cloning again (checklist)

1. New domain + new Coolify app  
2. New Supabase project  
3. Apply migrations `001`→`029`  
4. New env keys (never copy production secrets from another clone blindly—generate new `ADMIN_*` / `CRON_*`)  
5. Deploy → bootstrap first admin  

No dependency on any previous Supabase project.
