# Deploying staging

Staging is one public URL with accounts on, for playtests and for checking releases before production (Phase 8). See ADR-0012 for why it is shaped this way.

```text
browser ──► Vercel: the-margin-staging.vercel.app
              ├─ the site (apps/web)
              ├─ /game/*  the Godot export, bundled into the deployment (same origin)
              └─ /v1/*    proxied ──► Fly.io: the-margin-api-staging.fly.dev (apps/api, Singapore)
                                         └─ Neon Postgres (Singapore), direct connection
```

The browser only ever talks to the site's origin. Cookies are first-party, so neither CORS nor cross-site cookies are involved, and the game's save lives on the site's origin like it does locally.

## Deploys

`.github/workflows/deploy-staging.yml` runs after CI passes on `main`, and can be run by hand (`gh workflow run "Deploy staging"`):

1. **api**: `flyctl deploy` builds `apps/api/Dockerfile` on Fly's builders. Before the new machines take traffic, the release command (`apps/api/release.sh`) runs `prisma migrate deploy` and the idempotent seed.
2. **web**: exports the game with the pinned Godot, copies it into `apps/web/public/game`, then `vercel build` and `vercel deploy --prebuilt --prod`.
3. **smoke**: `infrastructure/scripts/smoke.mjs` checks the landing and play pages, `/game/build.json`, that `/game/index.wasm` is served as `application/wasm`, and the API's health and session through the proxy.

The API image is also built and booted against Postgres on every PR (CI job `api-image`), so a broken Dockerfile shows up before it reaches a deploy.

## One-time setup

These need your accounts. Type secrets into the commands yourself; don't paste them into chats or commits.

1. **Neon.** Create a project (`the-margin-staging`, region AWS Asia Pacific, Singapore). Copy the **direct** connection string, not the pooled one: the pooler rejects the `options` startup parameter the API uses to pin connections to UTC (DATABASE.md).
2. **Fly.io.**
   ```sh
   brew install flyctl
   fly auth login
   fly apps create the-margin-api-staging
   fly secrets set -a the-margin-api-staging DATABASE_URL='postgresql://…?sslmode=require'
   openssl rand -base64 48            # the proxy secret: use the same value in step 3
   fly secrets set -a the-margin-api-staging PROXY_SECRET='…'
   fly deploy . --config apps/api/fly.toml --dockerfile apps/api/Dockerfile   # the first deploy, by hand
   fly tokens create deploy -a the-margin-api-staging                         # for CI: FLY_API_TOKEN
   ```
3. **Vercel.**
   ```sh
   vercel login
   vercel link                      # at the repo root: new project "the-margin-staging"
   ```
   In the project settings set **Root Directory** to `apps/web` (framework: Next.js). Then point the proxy at the API:
   ```sh
   vercel env add API_ORIGIN production     # https://the-margin-api-staging.fly.dev
   vercel env add PROXY_SECRET production   # the value from step 2
   ```
   Create a token at vercel.com/account/tokens. The org and project ids are in `.vercel/project.json` (gitignored).
4. **Resend** (password reset email).
   - Create an account at resend.com. Under **Domains**, add a domain you own and add the DNS records it shows (SPF, DKIM); wait until it says *Verified*. Without a verified domain Resend only delivers to your own address, from `onboarding@resend.dev`: enough to try it, not for players.
   - Create an API key with *Sending access*, then:
   ```sh
   fly secrets set -a the-margin-api-staging RESEND_API_KEY='re_…' MAIL_FROM='The Margin <hello@your-domain>'
   ```
   Links in emails point at the first `WEB_ORIGINS` entry; set `SITE_URL` if the site has another address. Until the key is set, reset requests are accepted but no email is sent (the API logs a warning without the link).
5. **GitHub.** Create an environment named `staging` with secrets `FLY_API_TOKEN`, `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`. Then set the repository variable `STAGING_URL` (`https://the-margin-staging.vercel.app`). It switches the workflow on: until it exists, deploys are skipped.
6. If Vercel gives the site a different URL, change `WEB_ORIGINS` in `apps/api/fly.toml` to match. The API refuses writes from any other origin.

## Monitoring (TDD §6b, ADR-0014)

- **Errors players hit** (site, engine, game): `DATABASE_URL='<Neon direct URL>' pnpm api:errors --days 7` (add `--stack` for stacks, `--source game`, `--release <sha>`).
- **API logs:** `fly logs -a the-margin-api-staging`, one JSON line per request. A 500's body has `details.requestId`; search the logs for it.
- **Uptime:** the **Uptime** workflow runs the smoke test every 30 minutes once `STAGING_URL` is set. GitHub emails you when a scheduled run fails (Settings → Notifications → Actions, "failed workflows only" is the default).

## Rollback

- **Site and game:** `vercel rollback` (or promote an earlier deployment in the dashboard). The game build is part of the deployment, so they roll back together.
- **API:** `fly releases -a the-margin-api-staging`, then `fly deploy --image <earlier image>`. Migrations are forward-only: a rollback across a migration needs a new migration, not a revert.

## Costs and limits (staging)

- **Neon:** the free plan is enough.
- **Fly.io:** one shared-CPU 512 MB machine that stops when idle (`auto_stop_machines`), so the first request after a quiet spell takes a second or two longer.
- **Vercel:** Hobby allows static files up to 100 MB (the engine is 38 MB). Hobby is for non-commercial use, so production needs Pro.

## Known gaps

- With `PROXY_SECRET` set, the API answers only requests that came through the site's `/v1` (TDD §6); the Fly health check is exempt. Without it (a forgotten secret), the API still works but trusts `X-Forwarded-For` (`TRUST_PROXY=2`), which a direct caller can forge. To rotate the secret, set the new value on Vercel and Fly together and redeploy both; requests fail with 403 in between.
- Game files have no content hashes, so they are served with revalidation (`max-age=0`) rather than immutable caching. Repeat visits cost a 304 per file, not a re-download.
- There is no production environment yet. It will be the same shape with its own Fly app, Neon project and Vercel project.
