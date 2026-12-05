# Architecture Decision Records

Each record lists its context, the decision, the alternatives considered, the reasoning, and the consequences.

## ADR-0001: Godot 4.7.2, Compatibility renderer, single-threaded web export
- **Context:** The game must run in desktop browsers. Godot's web export needs the Compatibility renderer. A threaded export needs SharedArrayBuffer, which requires COOP/COEP headers on every page, embed and asset.
- **Decision:** Pin Godot 4.7.2-stable (`.godot-version`), use Compatibility, and export with `thread_support=false`.
- **Alternatives:** threaded export (better audio latency, but cross-origin isolation complicates Next.js, CDN and any third-party embed); Godot 3.x (end of life for new features).
- **Reasoning:** A 2D puzzle game has no CPU-bound workload that needs threads.
- **Consequences:** Audio goes through the AudioWorklet fallback, which is fine for SFX. Hosting stays simple. Revisit only if profiling shows main-thread audio stalls.

## ADR-0002: 640×360 base resolution, viewport stretch, integer scaling (rendering superseded by ADR-0013)
- **Context:** The pixel art must stay crisp, and one comic page must fit on one screen with legible 5×7 lettering.
- **Decision:** Render at 640×360, `stretch_mode=viewport`, `scale_mode=integer`, nearest filtering, pixel snapping, letterboxed on paper colour.
- **Alternatives:** 480×270 (too cramped for lettering); 320×180 (pages become unreadable); `canvas_items` stretch (allows sub-pixel and mixed pixel sizes).
- **Consequences:** At window sizes between integer multiples there is a border. That's acceptable and on-theme (it's the page margin).
- **Superseded (2026-11-12):** the 640×360 page grid stays, as page units for layout and physics, but rendering moved to full resolution with vector ink. See ADR-0013.

## ADR-0003: Pages are JSON data built at runtime
- **Context:** Puzzles must be configurable, testable and extensible, not ad-hoc scripts.
- **Decision:** `data/pages/*.json` describes panels, openings, solids, props, NPCs, bubbles, captions, objects and triggers. `page.gd` builds them; behaviours are reusable scripts.
- **Alternatives:** hand-authored `.tscn` per page (visual editing, but hard to validate and diff, and logic leaks into scenes); a custom editor plugin now (premature).
- **Consequences:** No visual editor yet; positions are authored on an 8 px grid. A small in-editor page preview tool is a Phase 3 nice-to-have.

## ADR-0004: Words are data; objects react by category
- **Context:** The brief forbids hardcoding words.
- **Decision:** `words.json` maps word → category + parameters. Objects implement category handlers. Slots hold word ids.
- **Consequences:** New words cost nothing. New categories cost one handler per object type that accepts them. Saves store only `slot → word`.

## ADR-0005: In-house headless test runner instead of GUT
- **Context:** The game needs automated tests in CI with zero external downloads.
- **Decision:** `tests/run_tests.gd` (about 100 lines) discovers `test_*.gd`, runs `test_*` methods, reports results, and exits with a status code.
- **Alternatives:** GUT or GdUnit4 (feature-rich, but an extra dependency to pin and update with each Godot release).
- **Consequences:** No mocking framework. Systems are designed as pure functions or with node dependencies passed in, which is a design benefit. Revisit if the suite grows beyond about 300 tests.

## ADR-0006: pnpm workspaces without Turborepo or Nx
- **Context:** Three apps and two packages; Godot isn't a JS build.
- **Decision:** Plain pnpm workspaces with `pnpm -r` scripts.
- **Consequences:** Builds aren't cached. Add Turborepo only when CI exceeds about 10 minutes.

## ADR-0007: Opaque server sessions in HttpOnly cookies, not JWT
- **Context:** A browser-only client on the same site.
- **Decision:** 256-bit random session token in a `HttpOnly; Secure; SameSite=Lax` cookie, SHA-256 hashed in `sessions`, 30-day sliding expiry, CSRF double-submit.
- **Alternatives:** JWT access + refresh tokens (revocation complexity for no benefit with a single API).
- **Consequences:** One DB lookup per authenticated request, which is negligible at this scale and can be cached later.

## ADR-0008: Build the gameplay slice before the web and API scaffolds
- **Context:** Section 24 of the brief makes the first milestone a browser-playable vertical slice. Phase 1 also asks for Next.js and NestJS setup.
- **Decision:** Phase 1 delivers the monorepo, the Godot project, contracts, export tooling and CI. The Next.js and NestJS apps are created at the start of Phases 5 and 6.
- **Consequences:** The riskiest assumption (is it fun?) is tested first, and no idle scaffolding drifts out of date. The bridge contract is still defined now, so the game is built against it.

## ADR-0009: Original procedural assets for the prototype
- **Context:** No licensed assets exist yet, and the brief forbids unlicensed fonts, SFX and art.
- **Decision:** Sprites are authored as text grids in code, the 5×7 font is original, and SFX are synthesised at boot.
- **Consequences:** Zero licensing risk and a tiny `.pck`. The art and audio pass in Phase 7 replaces them through the same interfaces (`Sprites`, `Audio.play(name)`).
- **Update (ADR-0013):** the text-grid sprites and the 5×7 bitmap font were replaced by vector figures (`Figures`) and an original stroke lettering font (`ComicFont`), still authored in code, so the licensing position is unchanged.

## ADR-0010: The site is lean Next.js with plain CSS, and the launcher owns the canvas
- **Context:** Phase 5 must hit Lighthouse ≥ 90 for performance and accessibility on the landing page and launch the game reliably in three browsers. React and Next.js alone are about 520 KB of uncompressed JavaScript before any of our code.
- **Decision:** Next.js 16 (App Router, Turbopack) with static pages and one global stylesheet using the game's palette (text colours darkened to pass WCAG AA). No CSS framework, web fonts or images: the hero illustration is inline SVG. Pages that only display progress read the save with small type guards and import `@the-margin/contracts/chapters` and `/keys`, so Zod (about 60 KB) ships only where messages and settings are validated (`/play`, `/settings`). The launcher drives Godot's `Engine` API with resize policy 0 and a fixed in-memory pack path, reading `build.json` beside the export.
- **Alternatives:** Tailwind or a component library (more CSS and JS for a handful of pages); embedding the exported `index.html` in an iframe (simpler, but the bridge, focus, sizing and fullscreen would all cross a frame boundary, and the save's origin would be the build's, not the site's); Godot's full-window resize policy (it would cover the toolbar).
- **Consequences:** Lighthouse measured performance 98–100 and accessibility 100 on the landing page. `/play` must always be reached by a full page load. The game's save stays on the site's origin wherever the build is hosted, so the site can read it. A CDN on another origin needs CORS on the build files (Phase 8).

## ADR-0011: NestJS 12 (ESM) compiled with SWC; Prisma 7 with the pg adapter; contracts loaded as TypeScript
- **Context:** Phase 6 builds the API. Nest 12 ships as ESM and relies on decorator metadata for dependency injection. `packages/contracts` is TypeScript source with `.ts` imports, which the site bundles and the tests run through Node's type stripping. Prisma 7 replaces the Rust query engine with a TypeScript client plus a driver adapter.
- **Decision:** `apps/api` is an ESM package. SWC compiles only `src/` to `dist/`, with legacy decorators and decorator metadata; `tsc --noEmit` type-checks. At runtime Node loads `@the-margin/contracts` from source with type stripping (`--experimental-strip-types`, the default from Node 22.18). Prisma 7 generates its client into `src/generated` (gitignored) and connects through `@prisma/adapter-pg`, pinned to UTC. Argon2id comes from `@node-rs/argon2` (prebuilt binaries, no node-gyp). Integration tests use `node:test` against a real Postgres, starting the built app in-process on a free port.
- **Alternatives:** `tsc` emit (it would emit the contracts package into the API's output, because the contracts are source rather than a built package); building the contracts to JS (another build step in front of every consumer); Jest with ts-jest (a second test framework); Testcontainers (needs Docker on every machine, whereas CI has a service container and local development has `pnpm db:up` or any Postgres).
- **Consequences:** Node must be ^22.12 or ≥ 24 (Prisma 7's range; `.nvmrc` says 22). The API's `dist/` is not self-contained; it needs the workspace's `packages/contracts`. A container build therefore copies the workspace, not just `dist/` (Phase 8). Rate limits, cookie security and Argon2 cost are configuration, so the tests run fast and one suite checks the real limits.

## ADR-0012: Staging on Vercel + Fly.io + Neon, with the game build bundled into the site
- **Context:** Phase 8 needs a staging environment, and the Chapter 1 playtest needs a URL with accounts on. TDD §5.2 proposed S3 + CloudFront for game builds and left the API host open. Free hostnames such as `vercel.app` and `fly.dev` are on the Public Suffix List, so a site and an API on them are different sites, and the API's SameSite=Lax cookies wouldn't be sent between them.
- **Decision:** The site runs on Vercel and proxies `/v1/*` to the API on Fly.io (one container, Singapore), which uses Neon Postgres in the same region over a direct connection. The deploy copies the game export into `apps/web/public/game`, so Vercel serves it same-origin as part of the deployment. Deploys run from GitHub Actions after CI passes on `main`: API first (migrate and seed in Fly's release command), then the site, then a smoke test.
- **Alternatives:** S3 + CloudFront for builds (immutable caching and independent rollbacks, but an AWS account, IAM, CORS for every file and a second deploy step); a separate Fly app serving builds (cross-origin again); App Runner + RDS (more setup and cost for a staging environment); calling the API directly with `SameSite=None` cookies (third-party cookies, which Safari blocks).
- **Consequences:** One origin, so no CORS, first-party cookies, and the save stays on the site's origin. Site and game deploy and roll back together, so `NEXT_PUBLIC_GAME_BUILD_URL` is kept for a CDN later. Vercel Hobby's 100 MB file limit fits the 38 MB engine, but Hobby is non-commercial. Game files revalidate rather than cache immutably. The API trusts two proxy hops for client IPs, which a direct caller can spoof until the API is reachable only through the site (DEPLOY.md).

## ADR-0013: Hand-inked vector art at full resolution
- **Context:** Playtesting feedback: in the pixel art, props and scenes were often not understandable. Nib was an 8×13-pixel sprite in rooms of roughly 190×130, decoration had the same weight as the things the player could use, and movable panels were marked only by a thin shadow. The game is about comics, which are ink line art, not pixels.
- **Decision:** Keep the 640×360 page as the coordinate system ("page units") for layout, physics and save data, so every puzzle and test stays valid. Render with `stretch_mode=canvas_items`, `aspect=keep` and `scale_mode=fractional`, with linear filtering and no pixel snapping, so everything is drawn at the window's resolution (one unit is two pixels at 720p and three at 1080p). All art is antialiased vector drawing through one kit (`Ink`), characters are `Figures`, and lettering is `ComicFont`, an original single-stroke font with the old metrics. Shaders (paper, halftone, page turn) work in continuous page units, edged per screen pixel. Line weight carries meaning: heavy ink for what can be used or moves, thin grey for scenery (GDD §9).
- **Alternatives:** cleaner, bigger pixel art (cheaper, but the grid still limits detail and lettering); raising the base resolution (every page's data, physics constants and tests would change); imported bitmap art (licensing ledger, and a much larger download).
- **Consequences:** Crisp, readable art at any window size with no change to page data or the save format. 2D MSAA isn't available in the Compatibility renderer, so edges rely on antialiased strokes. Browser tests that map page units to screen pixels use the fitted, possibly fractional, scale.
- **Measured cost, and baking:** drawing thousands of antialiased strokes every frame is free on a GPU (page 1.1 holds 60 fps in hardware WebGL, as did the pixel build) but not where WebGL runs in software: CI's browsers, and players whose GPU the browser blocklists. There page 1.1 fell from 12 fps (pixel build) to under 5, and the browser tests timed out. Resolution was not the cause (rendering at 640×360 didn't help); the number of shapes was. So static art is rendered once into a texture at screen resolution (`BakedLayer`) and drawn as one sprite: the paper and margin, each panel's ground and border, the static part of every caption and bubble, the title. Only what moves is drawn live, loose words bob by moving a small layer instead of redrawing their sentence, and the paper shader became baked fibres. Page 1.1 in software WebGL is now 16.7 fps, better than the pixel build.


## ADR-0014: Error reports and logs kept in our own stack, not a hosted error tracker
- **Context:** Phase 8 needs monitoring before production: errors in the site, the engine and the game (which only show in a player's browser console), API failures, and uptime. A hosted tracker (Sentry and the like) needs an account, a third-party script and an ingest origin in the CSP, and sends error data off-platform.
- **Decision:** Browsers send error reports to the API (`POST /v1/client-errors`), which groups them by fingerprint (source, release, message with numbers folded, first stack line) into one counted Postgres row each. No user identity is sent or stored; paths carry no query string; rows unseen for 30 days are swept, and new groups stop being stored past 2000. `pnpm api:errors` lists them. The API writes one JSON line per request with a request id (returned as `x-request-id` and in 500 bodies), read with `fly logs`. Uptime is the deploy smoke test, run every 30 minutes by a scheduled GitHub Action, whose failure emails the owner.
- **Alternatives:** Sentry (best tooling: source maps, alerts, releases; but an account, a vendor script and a data processor to disclose); Grafana Cloud or Better Stack for logs and uptime (accounts again); logging browser errors to stdout only (Fly keeps logs briefly and can't group them).
- **Consequences:** No new accounts, nothing third-party on the page, and the CSP stays `'self'`. No alerting on error spikes and no source maps: stacks point at minified chunks (the release tag says which build). If error volume or triage needs grow, the reporter's `Sender` is the one place to swap for a vendor SDK.

## ADR-0015: Production promotes commits that staging has passed
- **Context:** Phase 8 needs a production environment, and Phase 9 a release that can be trusted. Staging (ADR-0012) deploys every green commit on `main`, so it is where a release is checked: by the smoke test, and by hand (RELEASE.md).
- **Decision:** Production is a second environment of the same shape: its own Neon project, Fly app (`fly.production.toml`, one machine always running, rolling deploys) and Vercel project, with secrets shared with nothing. Both run one reusable workflow (`deploy.yml`). A passing smoke test marks the commit with a `deploy/<environment>` status. **Deploy production** runs only by hand, from `main`, and deploys a commit only if it is on `main` and has a successful `deploy/staging` status (by default the newest such commit). Deployed APIs refuse to start without the proxy secret (`REQUIRE_PROXY_SECRET`). Only production is indexed by search engines (`SITE_INDEXING=on`; every other deployment sends `X-Robots-Tag: noindex`).
- **Alternatives:** deploy production on every green commit (no point at which a person has played the build); deploy on a git tag (a tag can name a commit staging never ran); promote staging's exact Vercel deployment and Fly image (true build-once, but the site's build bakes in its API origin and indexing setting, and two projects can't share a deployment); one database with schemas per environment (a staging bug could reach player data).
- **Consequences:** Production always runs code that has run in staging, built from the same commit by the same workflow, though not the same bytes. Migrations run before the new API machines start while old ones still serve, so every migration must work with the previous API (expand, then contract in a later release; RELEASE.md). Production costs more than staging: a machine always on, Neon's paid plan for its restore window, and Vercel Pro.

## ADR-0016: The game ships on a slim engine built from source
- **Context:** The stock Godot web template is a 39.5 MB `index.wasm` (6.9 MB with Brotli), nearly all of the first load. It carries 3D, XR, navigation, video, networking, the advanced text server and widgets the game never uses (RISKS R4).
- **Decision:** CI and deploys export with a web template built from the pinned Godot source by `infrastructure/scripts/build-web-template.sh`, using the SCons profile `infrastructure/godot/web_template.py`: release, single-threaded, `optimize=size` with full LTO, 2D only, no advanced GUI, and only the modules the game uses (GDScript, RegEx, 2D physics, FreeType, the fallback text server). Emscripten is pinned to the version Godot's own CI uses (4.0.11). The template is cached in GitHub Actions by the hash of its inputs and rebuilt on a miss (`.github/actions/setup-godot`). `godot.mjs export --slim` fails if `index.wasm` is over 24 MB, so the stock engine can't ship by accident. Local exports may use either template.
- **Alternatives:** keep the stock template (simplest, but the largest download); also strip classes with a build profile (`.gdbuild`; a little smaller again, but a class the game later uses would fail only at run time); commit the built template to the repo or a release asset (no rebuilds, but a 5 MB binary whose provenance is a person's machine).
- **Consequences:** `index.wasm` is 22.3 MB instead of 39.5 MB: 3.6 MB instead of 6.9 MB with Brotli, 5.4 MB instead of 10.1 MB with gzip (−47 %). The browser tests play the game on this exact engine. A cache miss adds the build (about 30 CPU-minutes) to a CI run, once per change to the profile, the script or the Godot version, and when the cache expires after 7 days unused. Using a new engine feature can mean adding a module to the profile, which says what is left out. CI no longer downloads the 1.3 GB stock template bundle. (Leaving out JavaScript eval was tried: `javascript_eval=no` also removes `JavaScriptBridge.get_interface`, so the game never reached the site; the browser tests caught it. The site's CSP forbids eval instead.)
