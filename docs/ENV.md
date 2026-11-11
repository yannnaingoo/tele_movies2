# Environment variables

Never commit real `.env` / `.env.local` files. Use `nextjs-frontend/.env.example` as the template.

Each **new** Coolify/Supabase deployment must use **that** project’s URL and keys — never hardcode another project’s credentials in the repo.

> Supabase is retiring the legacy `anon` / `service_role` JWTs. Use the current **publishable** (`sb_publishable_…`) and **secret** (`sb_secret_…`) keys from **Settings → API Keys**. The app accepts the legacy env var names as aliases, so you can migrate without renaming every variable; new deployments should use the current names above.

## Public (browser / build — `NEXT_PUBLIC_*`)

| Variable | Required | Purpose |
|----------|----------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase API URL for this project |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Publishable key (current name; RLS applies) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Legacy alias | Still accepted when the publishable variable is unset |
| `NEXT_PUBLIC_SITE_URL` | Yes | Canonical public origin (`https://your-domain` or `http://…sslip.io` for HTTP previews) |
| `ADMIN_COOKIE_SECURE` | Optional | Override Secure cookie flag (`true`/`false`). Auto: follows `NEXT_PUBLIC_SITE_URL` scheme |

## Server-only secrets (never `NEXT_PUBLIC_`)

| Variable | Required | Purpose |
|----------|----------|---------|
| `SUPABASE_SECRET_KEY` | Yes | Admin APIs, scrape, Telegram; bypasses RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | Legacy alias | Still accepted when `SUPABASE_SECRET_KEY` is unset |
| `ADMIN_SESSION_SECRET` | Yes | HMAC for `admin_session` cookie; default first-admin bootstrap gate |
| `ADMIN_BOOTSTRAP_SECRET` | Optional | If set, first-admin form must use this value instead of `ADMIN_SESSION_SECRET` |
| `CRON_SECRET` | Yes in prod | Protects `/api/cron/*` |
| `TELEGRAM_BOT_TOKEN` | For posting | Bot API token |
| `TELEGRAM_CHANNEL_ID` | Fallback | If channels table empty |
| `TELEGRAM_DAILY_POST_COUNT` | Fallback | If DB settings unavailable |
| `TELEGRAM_SITE_URL` | Prod Telegram | Public HTTPS for Watch buttons (usually same host as site) |
| `GROQ_API_KEY` | Optional | Caption localization |
| `TELEGRAM_CAPTION_GROQ_MODEL` | Optional | Default `llama-3.3-70b-versatile` |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` | Password reset | Email delivery |
| `DEMO_MODE` | No | Demo soft mode |

### Removed / ignored (no VPS)

| Variable | Status |
|----------|--------|
| `SCRAPER_TRIGGER_URL` | Ignored — scrape is in-process |
| `SCRAPER_TRIGGER_TOKEN` | Ignored |

## Python worker (`python-scraper/.env`)

Only needed if you run the **legacy** local Python package. Not used in Coolify/Cloudflare production.

```bash
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_SECRET_KEY=sb_secret_...
# Legacy alias also accepted: SUPABASE_SERVICE_ROLE_KEY=...
```

## Cron authentication

```http
Authorization: Bearer <CRON_SECRET>
```
