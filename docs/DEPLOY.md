# Deploying

Two environments of the same shape (ADR-0012), each with its own Fly app, Neon project and Vercel project:

- **Staging:** every commit on `main` that passes CI. A public URL with accounts on, for playtests and for checking a release. Not indexed by search engines.
- **Production:** by hand only, and only a commit staging has already deployed and smoke-tested (ADR-0015). The release checklist is [RELEASE.md](RELEASE.md).

Staging is drawn below; production is the same with `the-margin.vercel.app` (or your domain) and `the-margin-api.fly.dev`.

```text
browser ──► Vercel: the-margin-staging.vercel.app
              ├─ the site (apps/web)
              ├─ /game/*  the Godot export, bundled into the deployment (same origin)
              └─ /v1/*    proxied ──► Fly.io: the-margin-api-staging.fly.dev (apps/api, Singapore)
                                         └─ Neon Postgres (Singapore), direct connection
```

The browser only ever talks to the site's origin. Cookies are first-party, so neither CORS nor cross-site cookies are involved, and the game's save lives on the site's origin like it does locally.

## Deploys

Both environments run one workflow, `.github/workflows/deploy.yml`, with their own GitHub environment's secrets. **Deploy staging** calls it after CI passes on `main` (or by hand: `gh workflow run "Deploy staging"`). **Deploy production** runs only by hand (below). Each deploy:

1. **api**: `flyctl deploy` builds `apps/api/Dockerfile` on Fly's builders. Before the new machines take traffic, the release command (`apps/api/release.sh`) runs `prisma migrate deploy` and the idempotent seed.
2. **web**: exports the game with the pinned Godot, copies it into `apps/web/public/game`, then `vercel build` and `vercel deploy --prebuilt --prod`.
3. **smoke**: `infrastructure/scripts/smoke.mjs` checks the landing and play pages, `/game/build.json`, that `/game/index.wasm` is served as `application/wasm`, the API's health and session through the proxy, and whether search engines may index the site (staging: no; production: yes). When it passes, the commit gets a `deploy/staging` (or `deploy/production`) status on GitHub.

Error reports are tagged with the deployed commit (`NEXT_PUBLIC_RELEASE`, its first 7 characters), so `pnpm api:errors --release <sha>` shows one release.

The API image is also built and booted against Postgres on every PR (CI job `api-image`), so a broken Dockerfile shows up before it reaches a deploy.

## Releasing to production

Work through [RELEASE.md](RELEASE.md), then:

```sh
gh workflow run "Deploy production"                  # the newest commit on main that passed staging
gh workflow run "Deploy production" -f sha=<commit>  # or a specific one
gh run watch
```

The first job refuses a commit that isn't on `main` or has no successful `deploy/staging` status, and its summary says how many newer commits stay behind. Then the API deploys (migrations first, machines replaced one at a time), the site, and the smoke test.

## One-time setup: staging

These need your accounts. Type secrets into the commands yourself; don't paste them into chats or commits.

1. **Neon.** Create a project (`the-margin-staging`, region AWS Asia Pacific, Singapore). Copy the **direct** connection string, not the pooled one: the pooler rejects the `options` startup parameter the API uses to pin connections to UTC (DATABASE.md).
2. **Fly.io.**
   ```sh
   brew install flyctl
   fly auth login
   fly apps create the-margin-api-staging
   fly secrets set -a the-margin-api-staging DATABASE_URL='postgresql://…?sslmode=require'
   openssl rand -base64 48            # the proxy secret: use the same value in step 3
   fly secrets set -a the-margin-api-staging PROXY_SECRET='…'   # required: the API won't start without it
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

## One-time setup: production

The same steps with new names and new secrets: nothing is shared with staging, so a staging leak can't reach players' accounts.

1. **Neon.** A new project, `the-margin`, in Singapore. Use a paid plan: the Free plan's restore window is too short to recover from a bad migration found the next day. Copy the **direct** connection string.
2. **Fly.io.** The app name is in `apps/api/fly.production.toml`.
   ```sh
   fly apps create the-margin-api
   fly secrets set -a the-margin-api DATABASE_URL='postgresql://…?sslmode=require'
   openssl rand -base64 48            # a new proxy secret, not staging's
   fly secrets set -a the-margin-api PROXY_SECRET='…'
   fly secrets set -a the-margin-api RESEND_API_KEY='re_…' MAIL_FROM='The Margin <hello@your-domain>'
   fly tokens create deploy -a the-margin-api                                  # FLY_API_TOKEN for the production environment
   ```
   No first deploy by hand: the workflow does it. Production keeps one machine running (`min_machines_running = 1`), so it costs a few dollars a month more than staging.
3. **Vercel.** A new project, `the-margin`, on a **Pro** team (Hobby is non-commercial). Root Directory `apps/web`. Then:
   ```sh
   vercel env add API_ORIGIN production     # https://the-margin-api.fly.dev
   vercel env add PROXY_SECRET production   # the value from step 2
   vercel env add SITE_INDEXING production  # on
   vercel env add NEXT_PUBLIC_CONTACT_EMAIL production   # shown on /privacy for data requests
   ```
   `SITE_INDEXING=on` lets search engines index the site. Leave it off on staging: without it every response carries `X-Robots-Tag: noindex`.
4. **Domain** (optional, recommended). Add it to the Vercel project, then use it everywhere the site's URL appears: `WEB_ORIGINS` in `apps/api/fly.production.toml` (commit it), `PRODUCTION_URL` below, and a Resend sender on the same domain.
5. **GitHub.** Create an environment named `production` with the four secrets (`FLY_API_TOKEN`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, the production `VERCEL_PROJECT_ID`). Under **Deployment branches and tags**, allow `main` only. Adding yourself as a required reviewer is optional: running the workflow is already a deliberate act, and with a reviewer you approve the api and web jobs separately. Last, set the repository variable `PRODUCTION_URL` (e.g. `https://the-margin.vercel.app`). Until it exists, the workflow and the production uptime check do nothing.

## Monitoring (TDD §6b, ADR-0014)

- **Errors players hit** (site, engine, game): `DATABASE_URL='<Neon direct URL>' pnpm api:errors --days 7` (add `--stack` for stacks, `--source game`, `--release <sha>`). Use the production project's URL for production.
- **API logs:** `fly logs -a the-margin-api-staging` (or `-a the-margin-api`), one JSON line per request. A 500's body has `details.requestId`; search the logs for it.
- **Uptime:** the **Uptime** workflow runs the smoke test every 30 minutes against each environment whose URL variable is set. GitHub emails you when a scheduled run fails (Settings → Notifications → Actions, "failed workflows only" is the default).

## Rollback

- **Site and game:** `vercel rollback` (or promote an earlier deployment in the dashboard). The game build is part of the deployment, so they roll back together.
- **API:** `fly releases -a <app> --image`, then `fly deploy . --config <its fly config> --image <earlier image>`. Migrations are forward-only: a rollback across a migration needs a new migration, not a revert. That is why a release's migrations must keep working with the previous API (RELEASE.md).
- **Database:** Neon restores a branch to a point in time (Console → Branches → Restore), or makes a branch at that point to copy rows from. Practise once before the first release (RELEASE.md).

## Costs and limits

- **Neon:** the free plan is enough for staging; production needs a paid plan for its restore window.
- **Fly.io:** one shared-CPU 512 MB machine. Staging's stops when idle (`auto_stop_machines`), so its first request after a quiet spell takes a second or two longer; production keeps one running and starts more under load.
- **Vercel:** Hobby allows static files up to 100 MB (the engine is 22 MB, ADR-0016). Hobby is for non-commercial use, so production needs Pro.

## Known gaps

- The API answers only requests that came through the site's `/v1` (TDD §6); the Fly health check is exempt. Both Fly configs set `REQUIRE_PROXY_SECRET`, so an API without `PROXY_SECRET` fails its deploy instead of serving direct callers. To rotate the secret, set the new value on Vercel and Fly together and redeploy both; requests fail with 403 in between.
- Game files have no content hashes, so they are served with revalidation (`max-age=0`) rather than immutable caching. Repeat visits cost a 304 per file, not a re-download.
- Neither environment has a custom domain yet, and production isn't set up (its pipeline is in the repo, waiting for `PRODUCTION_URL`).
