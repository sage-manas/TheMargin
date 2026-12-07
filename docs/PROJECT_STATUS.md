# Project Status

_Last updated: 2026-12-07: signed in, the chapters page shows the account's progress; CI's actions run on Node 24; the player is told when progress isn't being saved; a browser's save stays with its account; the game ships on a slim engine, half the download (ADR-0016). Phase 8 so far: security review (TDD §6), monitoring (TDD §6b), password reset, production pipeline (ADR-0015, RELEASE.md), privacy, slim engine. Chapter 2 "The Border" is merged; its playtest is next, using [the walkthrough](playtest/CHAPTER_02_WALKTHROUGH.md)._

## Current phase

**Phase 2 is done except for the human playtest. Phase 3 is done for Chapter 1's needs, and Phase 4 (Chapter 1) is content-complete: all eight pages are built and the end card follows the finale.** Phase 4 isn't done until its playtest bar is met (≥ 70 % unaided completion, median 20–35 min). The Phase 2 prototype passes every automated test and has been browser-tested in Chromium, Firefox and WebKit. It has **not** been play-tested by people and is **not** deployed. The roadmap gates Phase 3 on that playtest (Risks R1, R2). The Phase 3 work so far covers word categories, crates, pressure plates, moving platforms, the eraser, ink and music. Chapter 1 pages 1.4 and 1.5 need the first three whatever the playtest finds, so that work is low-regret; the eraser and ink are Chapter 4 and 5 mechanics, built now as sandboxes so the framework's data model covers them.

**Phase 5 (web platform) has started alongside the playtest**, since it doesn't depend on Chapter 2. The site has its landing page, `/play` launcher, chapters and settings pages; the auth UI is next. Of the exit bar, Lighthouse is met (landing page: performance 98–100, accessibility 100) and `/play` launches in Chromium, Firefox (CI) and WebKit.

**Phase 6 (backend) meets its bar:** the API's integration tests pass against a real Postgres, and the offline→online sync and conflict tests pass, both as unit tests on the sync logic and end to end in Chromium and WebKit (Firefox on CI). The auth UI completes Phase 5 too. The Chapter 1 playtest is still the open Phase 4 item.

**Chapter 1 is being reworked before the project moves further (2026-11-12).** Playtest feedback: the theme and concept are strong, but the pixel art made props and scenes hard to understand, and play was repetitive (every page was "slide a room, carry HEAVY/OPEN/UP to a slot, reach a door"). Decisions and status: hand-inked vector art (ADR-0013); two new reader-hand mechanics, scene captions and close-ups (GDD §4.7, §4.8); pages 1.3–1.7 rebuilt around them, each with its own verb and goal, keeping 1.1, 1.2 and 1.8 (GDD §6). All three parts were merged (PRs #15, #16), and **the playtest on the reworked chapter met the Phase 4 bar** (reported 2026-11-14). Phase 4 is done, and Phase 7 starts with Chapter 2, "The Border" (GDD §4.9, §4.10, §6b).

**Phase 8 (production readiness) has its staging and production pipelines** (DEPLOY.md, ADR-0012, ADR-0015) and a release checklist (RELEASE.md). Neither environment has deployed yet: both need their one-time account setup (Neon, Fly.io, Vercel and GitHub secrets). The Phase 8 exit bar is the release checklist completed on staging.

| Status level | Prototype pages 1.1–1.2 | Phase 3: crates, panel words, plates, platforms, eraser, ink, music | Phase 4: pages 1.3–1.5 | Phase 4: pages 1.6–1.8 |
|---|---|---|---|---|
| Implemented | ✅ | ✅ (sandbox pages `sb_mechanics`, `sb_weight`, `sb_platforms`, `sb_eraser`, `sb_ink`, `sb_music`) | ✅ (`ch01_p03`–`ch01_p05`, reached from page 1.2) | ✅ (`ch01_p06`–`ch01_p08`; the end card follows 1.8) |
| Automated tests (Godot headless) | ✅ | ✅ 42 tests | ✅ 7 tests, including each page solved through real physics (75 total) | ✅ 8 tests, including each page solved through real physics (83 total) |
| Browser-tested, Chromium + Firefox (Windows, 2026-11-02) | ✅ 6/6 | Not yet (sandbox pages aren't reachable from the title) | Firefox: on CI (PR #7 green) | Firefox: on the PR's CI |
| Browser-tested, Chromium + WebKit (macOS, 2026-11-07) | ✅ 10/10 | n/a | Arrival on 1.3 only (the e2e solves page 1 and lets page 2 turn itself) | 1.8 only, from a seeded save: erasure, L's ride and the end card ✅ |
| Human playtest | ❌ Required (Risk R1, R2) | ❌ | ❌ | ❌ |
| Production-deployed | ❌ (Phase 8–9) | ❌ | ❌ | ❌ |

## Completed milestones

- **Phase 0:** product overview, GDD (with the evaluated chapter plan), state diagrams, TDD (architecture, monorepo, Godot architecture, integration, deployment), database + ER diagram, save schema, API contract, risk register, roadmap and backlog, ADR-0001…0009.
- **Phase 1 (game-first subset, ADR-0008):** pnpm monorepo, Godot 4.7.2 project (Compatibility renderer, 640×360 integer scaling, single-threaded web export), `packages/contracts` (Zod), Godot wrapper and export scripts (Windows and macOS local binaries), a static server, and CI on GitHub Actions.
- **Phase 2:** browser-playable vertical slice. Panels and links, the reader's hand (mouse + keyboard), words and slots, a door that obeys its label, narrative triggers, original font/art/SFX, title/pause/reset/end card, versioned local save with a synchronous `localStorage` mirror, and a web bridge that validates against the contracts.
- **Phase 3 (started 2026-11-03):**
  - Words `LEFT`, `RIGHT`, `HEAVY`, `LIGHT` added; categories `motion`, `halt` and `mass` now have handlers.
  - **Crate** object: moves along its `motion` word until blocked, STOP holds it in mid air, and it falls when unlabelled. It carries Nib, never crushes Nib, and stays inside its panel. Its resting position is saved (`pages.<id>.objects`, an optional field, so older v1 saves still load).
  - **Narrator captions can hold bold words** (shared `Lettering` with speech bubbles). Words in a panel's caption act on the panel: HEAVY or STOP pins a lifted panel (drawn flat, refuses to move). This is the page 1.4 mechanic.
  - **Sandbox page** `sb_mechanics`, opened with `godot --path apps/game -- --page=sb_mechanics`. Sandbox play never writes the save.
- **Phase 3 (2026-11-05): weight.**
  - Crates accept `mass`: as drawn they weigh 1, HEAVY 2, LIGHT 0.5. Mass-labelled crates fall as drawn; LIGHT ones drift down at half speed.
  - **Pressure plates** (`button` objects): pressed while the weight resting on them reaches `needs × label mass`. Nib weighs 1 and adds to a crate Nib stands on. A plate's label accepts `mass` (LIGHT halves what it needs, HEAVY doubles it).
  - Doors can be wired to a plate (`"button": "<id>"`) and stand open while it is held; the door's own label still wins. New story events `button_pressed` / `button_released`.
  - Plate state is derived from positions, so the save format is unchanged; restoring a page settles plates silently.
  - Sandbox page `sb_weight` (`-- --page=sb_weight`) + 6 headless tests; page validation checks plate bounds and door→button references.
- **Phase 3 (2026-11-06): the eraser (GDD §4.3).**
  - **Pencil sketches** (`sketches` in panel data): graphite lines, solid while drawn. Ink is never a sketch, so ink can't be erased. A sketch can start `erased` (a smudge).
  - **The eraser is found, not given:** an `eraser` object Nib walks into. It becomes an ability (`progress.abilities: ["eraser"]`), so it is never drawn again on any page.
  - **X erases** the pencil line in reach, which removes its collision and leaves its crumbs; X on a smudge draws it back for those crumbs. The prompt explains refusals: ERASER FULL, NEEDS N CRUMBS, SOMETHING IS IN THE WAY (never over Nib or a crate). Crumbs show as pips above Nib.
  - **Crumbs are derived, never saved:** each sketch's difference from how it was drawn. The eraser holds `eraser_holds` (default 3), so you can't erase more than you can put back. Saves store `pages.<id>.sketches` (id → drawn, optional, so older v1 saves still load); a save implying an impossible crumb count resets that page's sketches.
  - New story events `eraser_found`, `sketch_erased`, `sketch_restored`; a "rub" SFX; the artist's pink `Palette.ERASER`.
  - Sandbox page `sb_eraser` (`-- --page=sb_eraser`): rub out a pencil wall (which fills the 2-crumb eraser), draw a step back to make room, erase the shelf so its crate drops on a plate and opens the door, and draw the second step to reach it. 6 headless tests; page validation checks sketch bounds, unique ids and crumb costs within capacity; the contracts schema and a contract test cover `sketches`.
- **Phase 3 (2026-11-06): ink (GDD §4.4).** PR #3 (eraser) merged with green CI, including Firefox.
  - **Ink traces existing pencil only.** A sketch with an `ink` cost (dots above it) can be traced with C: it becomes ink, solid and permanent, and the eraser never targets it.
  - **Faint sketches** are layout pencil, drawn but not solid until inked. This reconciles "pencil is solid" (§4.3) with "tracing a sketched bridge makes it real" (§4.4); the GDD records the decision.
  - **Ink drops and inkwells** (`ink` objects with `drops`) are collected by walking in, if the hat (`ink_holds`, default 3) has room for all of it; otherwise the pickup stays and says HAT FULL. The first ink adds `"ink"` to `progress.abilities`.
  - **Ink is derived like crumbs:** drops collected (`pages.<id>.collected`) less the cost of inked sketches. Sketch state in the save is now `true | false | "inked"`; old boolean saves still load. Impossible saves reset the page's sketches.
  - The eraser and ink share a `SketchTool` base (reach, highlight, refusal prompts, pips); their prompts stack when both have a target. New events `ink_collected`, `sketch_inked`; "ink" and "drip" SFX.
  - Sandbox page `sb_ink` (`-- --page=sb_ink`): the hat holds two, so the inkwell won't fit until a faint step is traced; trace two steps over an ink wall, then a third in the next panel to reach the door. 6 headless tests; page validation checks ink costs, drops and that faint sketches are traceable; contracts cover `"inked"` and `collected`.
- **Phase 3 (2026-11-06): music (GDD §10, TDD §3.7a).** Ink branch pushed as PR #4 so CI runs Firefox against it.
  - **Scores are data** (`data/music.json`): tempo, bars and step patterns for four synthesised instruments (`felt`, `pluck`, `pad`, `tap`). `MusicSynth` renders into a circular buffer, so loops are seamless. Everything is original and synthesised at runtime (ADR-0009, `ASSETS.md`).
  - **Chapter 1 has a loop, "Margins"** (A minor, 84 bpm, 23 s). Pages play their chapter's track or name one with `music` (`""` for silence); a page in the same chapter never restarts it; a new track cross-fades.
  - **No threads on the web, so tracks build a slice per frame** (4 ms during play, 12 ms on the title, which warms up the resume page's track). Music renders at 16 kHz. On the web export, `ch01` was ready 2.8 s after boot in Chromium and 1.9 s in WebKit.
  - **Ducking:** −12 dB while the artist letters a caption or shakes a panel. Holds nest, and a caption freed mid-sentence (page reset) lets go, so a duck can't leak.
  - **MUSIC volume** in the title and pause settings (the `musicVolume` setting already existed).
  - Sandbox `sb_music` (`-- --page=sb_music`): drag the lifted panel and the artist complains, ducking the music. 10 headless tests.
  - The test runner now fails a suite that doesn't parse instead of hanging the run.
- **Phase 3 (2026-11-06): moving platforms (GDD §4.2, backlog 22).** PR #4 (ink) merged with green CI; the music branch is PR #5.
  - **Platforms** (`platform` objects) are planks on a drawn `rail` (`{axis, min, max}`). As drawn they shuttle between the rail ends, resting 1 s at each. A `motion` word along the rail sends one to that end and holds it; STOP holds it in place. A lift refuses LEFT/RIGHT and a ferry refuses UP/DOWN (a new per-word `WordSlot.filter`), so a platform only takes words it can obey.
  - Platforms carry Nib and crates (the crate's move is split into `can_step` and `shift` so a platform can check and carry it), never move into Nib, and a shuttling platform that meets Nib turns back.
  - **Fixed a latent bug:** Nib picked up Godot's platform velocity from anything carrying them, so riding sideways moved Nib twice as far (a ferry ride drifted 21 px). Nib now sets `platform_floor_layers = 0`; carriers move Nib explicitly, as the Player docs always said.
  - Restored slot words are now checked against what the slot accepts, so a tampered save can't put LEFT on a lift (or OPEN on a crate).
  - Positions share `pages.<id>.objects` with crates (no schema change) and are restored only if on the rail.
  - Sandbox `sb_platforms` (`-- --page=sb_platforms`) with the three GDD uses: ride a drawn lift to a ledge, take STOP off a ferry to cross a pit, and lift a crate (LEFT on the crate, UP on the lift) until it slides onto a plate that opens the door. 8 headless tests, including the whole page solved with real walking and hopping (onto a moving lift); page validation checks rails stay in their panels and labels run along them.

- **Phase 4 (2026-11-07): Chapter 1 pages 1.3–1.5 (GDD §6).** Platforms (PR #6) had been merged into `phase3/music` after that branch was already merged, so it never reached `main`; this branch carries it.
  - **Page 1.2 turns to 1.3** with a new story action, `turn_page` (the door exit and the story now share `ComicPage.turn()`). The end card now follows page 1.5.
  - **1.3 "Next Door":** a horizontal track and a vertical one in a forced order (fetch Nib with H, raise V empty, ride V down).
  - **1.4 "The Heavy Room":** taking HEAVY from a room's caption frees it to slide; the same word on a box under a low shelf presses the plate that opens the door.
  - **1.5 "The Stairs":** lower a room to the start, ride a crate UP to a ledge, raise the room to the top.
  - **Fixed: a crate's label couldn't be reached while standing on it**, although its comment said it could (the sandbox test called `slot.put` directly). The label is now reachable with Nib's feet anywhere from just above the crate's top to 20 px below its bottom.
  - **Fixed: a crate or platform lifting Nib to a ceiling wedged them.** It stopped with Nib's head touching, overlapping ceiling and carrier by a hair, and Nib could no longer walk. Carriers now leave `Player.HEADROOM` (1 px), and the sandbox test now walks off the risen crate.
  - 7 headless tests in `test_chapter1.gd` (each page solved through real walking and hopping, plus checks that 1.3's order matters, 1.4's box can't be pressed without HEAVY, and 1.5's ledge can't be reached without UP); page validation covers the new pages; the capture tool renders them.

- **Phase 4 (2026-11-07): Chapter 1 pages 1.6–1.8 (GDD §6), completing the chapter.** Page 1.5 now turns to 1.6, and the end card after 1.8 reads END OF CHAPTER 1.
  - **1.6 "The Empty Room":** the neighbour's room, empty. Their bubble lies on the floor as a solid thing; Nib climbs onto it to reach a ledge and takes OPEN from it for the door.
  - **1.7 "The Long Way":** carry OPEN through three lifted panels. R is pinned by STOP, so Nib lends OPEN to its caption to free it, and V has to be slid out from under R's shaft to become the bridge.
  - **1.8 "From the Top":** the artist rubs out the little room from 1.1 as soon as Nib is next door, and the space it leaves is what lets L rise and carry Nib to the exit.
  - **Fallen bubbles** (`bubbles` in panel data): a speech bubble with no speaker, solid and fixed at the widest its words can make it, with its words reached from on top.
  - **`erase_panel {panel, respawn}`** story action and **`panel_entered`** event. An erased panel has no collision, no links and takes up no space; the action waits for Nib to be wholly in another panel, nudges Nib clear of the closed border, and ducks the music while the eraser rubs the panel out row by row. Panels can also start `erased` in data.
  - **Fixed: saved panel positions were checked one at a time,** so a panel saved where another one *started* (1.7's R over V, 1.8's L in the erased room) was refused on reload and Nib was sent back to the spawn. Lasting erasures and their respawn now apply first, then all saved positions together; if any clash, all start over.
  - 8 headless tests: the chapter runs 1.1→1.8; each new page solved with real walking and hopping; 1.6's ledge needs the bubble and its word is only reachable from on top; 1.7 and 1.8 restore their saved positions; the erasure waits for Nib and is re-applied instantly on load. Page validation covers fallen bubbles, erased panels and erase targets (fixed, holding nothing the page needs, with a respawn in a room that stays). The capture tool renders the new pages and the erasure mid-rub.

- **Phase 4 (2026-11-07): the finale in a real browser.** PR #8 (pages 1.6–1.8) merged with green CI, including Firefox.
  - **Fixed: finishing Chapter 1 was never recorded.** The end card showed, but `progress.completedChapters` stayed empty and `CHAPTER_COMPLETED` (in the bridge contract since Phase 1) was never sent. Cloud conflict resolution scores a finished chapter at 1000 against 10 per page (SAVE_SCHEMA §5), so this had to be in place before Phase 6. The end now records the page's chapter (`GameState.complete_chapter`, idempotent) and sends `CHAPTER_COMPLETED {chapterId}` before the save is committed. Sandbox pages (chapter `sandbox`) never do.
  - **New e2e: "the finale erases the first room and ends the chapter".** It seeds a save at 1.8 through the `localStorage` mirror, then in the browser walks next door, waits for the erasure, drags L up into the space, walks in, rides L down and leaves through the door. It checks L's saved positions, `PAGE_COMPLETED`, `CHAPTER_COMPLETED` and `completedChapters: ["ch01"]`. The e2e's `requestSave` helper is now shared.
  - 1 new headless test (a chapter is recorded once and the save still validates).

- **Phase 5 (2026-11-07): the site (`apps/web`, backlog 27; ADR-0010).** PR #9 (finale e2e) merged.
  - **Next.js 16** (App Router, static pages, one stylesheet in the game's palette with AA-contrast text colours, no web fonts or images; the hero art is inline SVG). Pages: `/` (pitch, how it plays, controls; the play button becomes "Continue · page 1.x" when there is a save to continue), `/chapters` (the catalogue with the player's progress: this browser's, or signed in, the account's), `/settings`, `/play`, and a 404.
  - **The `/play` launcher drives Godot's `Engine` API** (TDD §5.3): bridge first, then `build.json`, the engine script, a missing-features check, and the engine on the launcher's own canvas (resize policy 0, sized in device pixels below a toolbar). Loading bar, error and unsupported-browser states, mute, fullscreen, and back to the site. It asks for persistent storage (R5). Every link to `/play` is a full page load because an engine starts once per document.
  - **Builds are loaded by URL** (`NEXT_PUBLIC_GAME_BUILD_URL`, default `/game`, proxied to `pnpm game:serve` locally). The export script now writes `build.json` (executable, game and Godot versions, file sizes) and checks for both audio worklets.
  - **Settings are shared with the game.** New contract message `SETTINGS_UPDATED {settings}`: the game sends it once the bridge is up and on every change, so the site's mirror follows the pause menu. `SET_SETTINGS` is now validated (`SettingsPatchSchema`: any subset plus `muted`). `muted` is new in the game: transient, never saved, so the launcher's mute can't leave the game silent next time.
  - **Contracts:** `SettingsSchema` (+ defaults checked against `settings.gd`), the chapter catalogue `CHAPTERS` (checked against `apps/game/data/pages`), `BuildManifestSchema`, `LOCAL_SAVE_KEY` (checked against `save_manager.gd`). The package is side-effect free and exposes `/chapters` and `/keys` subpaths, so pages that only display progress don't ship Zod.
  - Tests: 7 site unit tests (bridge queueing and validation, progress and continue labels, settings mirror), 5 new contract tests, 1 new headless test (mute is never saved), and 4 site e2e tests (landing and continue, chapters progress, `/play` boot taking the site's settings and echoing them back with no console errors, and the missing-build error). CI runs the site's unit tests, the site e2e and a Lighthouse gate (`infrastructure/scripts/lighthouse.mjs`, ≥ 90 for performance and accessibility).

- **Phase 6 (2026-11-07): the API (`apps/api`, backlog 28; ADR-0011).** PR #10 (the site) merged with green CI, including Firefox and Lighthouse.
  - **NestJS 12 (ESM), compiled with SWC; Prisma 7 + `@prisma/adapter-pg`; PostgreSQL.** The schema follows DATABASE.md (citext emails, cascading user-owned rows, 64 KB save CHECK, seeded chapters and achievements from `packages/contracts`). The initial migration is committed and CI checks it matches the schema.
  - **Auth (ADR-0007, TDD §6):** register, login, logout and session, with Argon2id passwords (OWASP minimum cost). Sessions are 256-bit tokens in an HttpOnly SameSite=Lax cookie, stored as SHA-256, with a 30-day expiry that slides at most once a day. Logins take the same time and give the same answer for an unknown email and a wrong password. CSRF uses a double submit (header must equal the HttpOnly `tm_csrf` cookie, token from `GET /auth/session`) plus an Origin allowlist, on every state-changing request including login. Rate limits: register 5/min, login 10/min, others 120/min per IP. Helmet, strict CORS with credentials, a body limit sized for one save, and one error envelope for everything (internals logged, never sent).
  - **Saves:** `GET`/`PUT /saves/main` with an atomic compare-and-swap on the cloud revision (of racing writes from the same base exactly one wins; the rest get 409 with the server's copy), 422 for a save from a newer game, size and schema validation, and `PUT /saves/backup-:ts` keeping the newest 5 conflict losers.
  - **Progression, achievements, settings, profile:** chapters lock until released and reached; completing is validated, idempotent and awards `CH01_COMPLETE`, which clients can't unlock themselves. Achievement unlocks are idempotent. Settings default until set and are validated against `SettingsSchema`. `PATCH /me/profile`. `GET /health` pings the database.
  - **Fixed before it shipped:** a failed login would have revoked the browser's existing session (it now revokes only after success). Prisma's `pg` adapter read `timestamptz` 5.5 h off under a non-UTC server timezone, which made expired sessions valid. Connections are now pinned to UTC, and the test database runs in IST so this can't come back unnoticed.
  - **Contracts:** API request and response schemas (`api.ts`), the error codes, and the achievement catalogue (checked against the codes the game emits).
  - 28 integration tests (`pnpm api:test`), in a CI job with a Postgres 17 service. `pnpm db:up` starts Postgres locally. Test scripts now pass `--experimental-strip-types`, so Node 22.12–22.17 runs them too.

- **Phase 6 (2026-11-07): accounts and cloud sync in the site (backlog 29; completes the Phase 5 auth UI).** Stacked on PR #11 (the API).
  - **Auth UI:** `/account` (sign in, create account, sign out) and the signed-in name in the header. Errors are in plain words, including when the accounts server is unreachable (play still works). The site reaches the API at same-origin `/v1`, proxied to `API_DEV_ORIGIN` locally, so its cookies are the site's and need no CORS. `ApiClient` is Zod-free (every page shows the header) and refreshes a stale CSRF token once.
  - **Save sync (`SaveSync`, TDD §4.3):** on `/play` the browser's save is reconciled with the cloud, and each local save is pushed on the cloud revision it was based on. Offline, it retries from 2 s doubling to 5 min, or immediately on `online`/`visibilitychange`, and play made offline costs one push. Conflicts are resolved with `resolveConflict`: the loser goes to a cloud backup, and if the cloud wins the game gets `LOAD_CLOUD_SAVE`. Sync state survives reloads, so a save made offline before closing the tab syncs on the next visit. A different account on the same browser never receives the save already there (see the 2026-12-05 entry). A 401 stops syncing; invalid saves don't retry. The launcher's toolbar says where progress is: saved online, offline (will sync), or signed out.
  - **Found while wiring it:** `LOAD_CLOUD_SAVE` queued before the game started would have been dropped, because the bridge autoload drains its inbox before the main scene connects. The site now waits for `GAME_READY`.
  - **Outbox:** `CHAPTER_COMPLETED` and `ACHIEVEMENT_UNLOCKED` are forwarded to the API through a persisted queue. Settings changes are pushed after a debounce; cloud settings fill a browser that has none.
  - API rate limits can now be set from the environment (`RATE_LIMIT_*`), for test setups that share one IP.
  - Tests: 11 sync unit tests against an in-memory cloud with the API's compare-and-swap rules (first upload, new device, offline backoff and one push on reconnect, offline across a reload, both conflict directions, stale device, identical saves in another key order, account switch, 401/5xx/422). 3 e2e tests against the real site, API and game: a second browser continues from the account's save; offline play syncs once back online; a conflict with more progress elsewhere loads the cloud save into the running game. CI's browser job now has a Postgres service.

- **Housekeeping (2026-11-08):** PR #12 had been merged into its stacked base (`phase6/api`) after #11 was merged, so it never reached `main`. PR #13 carried it over unchanged, with green CI.
- **Phase 8 (2026-11-08): staging pipeline (backlog 30; ADR-0012, DEPLOY.md).**
  - **Shape:** the site on Vercel serves the game export bundled at `/game` and proxies `/v1` to the API on Fly.io, which uses Neon Postgres in Singapore. Everything is one origin for the browser: no CORS, first-party cookies. `next.config.ts` serves a bundled build when `public/game/build.json` exists (otherwise it proxies to the local export server). `API_ORIGIN` names the API in every environment (`API_DEV_ORIGIN` still works).
  - **API image** (`apps/api/Dockerfile`): Node 22 with OpenSSL for Prisma's migrations. It keeps the workspace layout (ADR-0011), runs as a non-root user, and has `release.sh` (migrate, then seed) as Fly's release command. `fly.toml`: one 512 MB shared machine that stops when idle, health check `/v1/health`, Secure cookies, two trusted proxy hops, `WEB_ORIGINS` set to the staging site.
  - **Workflow** `deploy-staging.yml`: after CI passes on `main` (or by hand), deploy the API, export the game into the site and deploy it to Vercel prebuilt, then smoke-test (`infrastructure/scripts/smoke.mjs`).
  - **CI job `api-image`** builds the image on every PR, runs its release step against Postgres 17, boots it and checks health and seeded data.
  - Checked locally: a production site build with the game bundled and no game server, with the API behind `/v1`, passed all 6 smoke checks and the site and cloud browser tests (Chromium 7/7).

- **Chapter 1 rework, part 1 (2026-11-12): hand-inked art (ADR-0013, GDD §9).**
  - **Rendering:** `canvas_items` stretch with fractional scaling, linear filtering, no pixel snapping. The 640×360 page stays the coordinate system, so page data, physics, saves and tests are unchanged; everything is drawn at the window's resolution.
  - **Drawing kit:** `Ink` re-implemented as antialiased vector strokes (same API, plus shapes, ellipses, arrowheads and named line weights). `ComicFont` replaces the 5×7 bitmap font: original single-stroke hand-lettering with the same metrics, so every caption and bubble keeps its layout. `Figures` replaces the text-grid sprites: Nib (pen-nib cap, face that looks ahead, streaming scarf, striding legs) and the neighbour, each with a pencil-ghost style. Paper, halftone and page-turn shaders work in continuous units.
  - **Readability rules:** heavy ink for things Nib can use (crates with planks and braces, doors with panels and a knob, raised plates with a "press" chevron, planks with grain), thin grey lines and muted colours for scenery. One `LabelTag` for every label: an empty one shows a red dashed outline. Movable panels carry chevrons pointing along their track (red under the hand), and every lifted panel's lane is dashed faintly on the page. Linked openings are inked corridors. Key prompts are keycaps (`Prompt`). Speech bubbles have curved tails; thoughts are puff bubbles.
  - `PixelMenu` is now `ComicMenu`; `pixel_font.gd` and `sprites.gd` are gone. The title reads PLAYTEST BUILD.
  - **Performance:** in software WebGL (CI browsers, blocklisted GPUs) the vector art first dropped page 1.1 from 12 to under 5 fps and the browser tests timed out. Static art is now baked once into textures at screen resolution (`BakedLayer`); text no longer redraws for bobbing words; the neighbour, prompts and borders redraw only on change. Page 1.1: 16.7 fps in software WebGL (pixel build: 12.1), 60 fps in hardware WebGL.
  - All 85 headless tests pass unchanged; the browser e2e passes (Chromium and WebKit on macOS); the cloud e2e maps page units with the fitted (fractional) scale.

- **Chapter 1 rework, part 2 (2026-11-12): scene captions and close-ups (GDD §4.7, §4.8; TDD §3.7b).**
  - **Scene captions:** LATER. and THAT NIGHT. are loose caption cards in panel corners; the reader's hand drags them between panels (or panel mode: Q, then arrows hop a card to the next panel). A panel with a card is that scene, and moving the card un-happens it where it was. A card is refused if it would make something solid over Nib or a crate.
  - **Conditional features:** vine (one-way leaf ledges), ice (melts to a puddle), gate, drawbridge, glow steps (one-way, spaced to a natural hop) and glow writing; characters (`when`, `solid`, an asleep pose) and props follow conditions. Night washes a room dark with a moon; LATER leaves cobwebs.
  - **Close-ups:** round insets with a fixed focus ring that show whatever control is under it, drawn big: a lever or a combination dial. Controls are switches for features, wired doors and story triggers. Sliding a panel changes what a close-up sees.
  - Save: optional `pages.<id>.scenes` and `.controls` (contracts too; cards restored together). New events `scene_changed` and `switch_changed`. Doors can be `labelled: false` (switch-only, so no word bypasses a lock). Sandboxes `sb_scenes` and `sb_closeups`.
- **Chapter 1 rework, part 3 (2026-11-12): pages 1.3–1.7 rebuilt (GDD §6).**
  - **1.3 Later** (move LATER in the right order, climb a vine out), **1.4 Close Up** (slide the lever's room under a close-up, pull it, free the neighbour), **1.5 That Night** (two cards, three rooms: vine, glow steps, a neighbour who sleeps only at night), **1.6 The Empty Room** (the neighbour's note glows at night; dial its code in a close-up; the fallen bubble is still the step), **1.7 The Long Night** (a word, a slide, a close-up and a card together). 1.1, 1.2 and 1.8 are unchanged.
  - Every page is solved through real walking and hopping in `test_chapter1`, plus order checks (1.3 needs LATER for the vine; 1.7's ice refreezes if LATER moves too soon; 1.6's door takes no word).
  - **Caught by the tests and fixed in the design:** 1.4's gate first stood at the doorway, which left Nib in a gutter where panels refuse to move; it now stands inside Nib's room. 1.5's glow steps first missed a natural hop (from mid-landing, and holding right); they now start over the landing's edge and sit one hop apart, and the neighbour's room is lower.
  - Old Chapter 1 saves for 1.3–1.7 load with their unknown panels and slots ignored (save version 1 is unchanged).
  - The browser e2e's site specs ignore Next.js prefetch aborts that WebKit reports as page errors.

- **Phase 7 (2026-11-14): Chapter 2 mechanics, swapping and stretching (GDD §4.9, §4.10; TDD §3.7c).** The reworked Chapter 1 met its playtest bar; PRs #15 and #16 merged.
  - **Swap:** panels in a swap group (one size) trade places when the hand drops one on another (or Q, then an arrow). Contents and Nib travel with them and links re-form. Refused in a gutter or with a pinned panel. Saved as positions, restored only as a rearrangement.
  - **Stretch:** a panel's right border, drawn with a grip, drags between a min and max width; floors written to the border follow it, right-side openings move with it, and the border stops short of anything in the room and of Nib. Saved as `pages.<id>.sizes` (contracts too).
  - Sandboxes `sb_swap` and `sb_stretch`; 5 new tests (swap order and linking, carrying Nib, round trips and impossible saves; stretching across a gap to link, refusals at content and Nib); page validation for swap groups and stretch ranges.
  - Docs: GDD §4.9, §4.10 and the Chapter 2 plan (§6b); risks reviewed (R1, R2 lowered).

- **Phase 7 (2026-11-14): Chapter 2 pages 2.1–2.8 (GDD §6b).**
  - **Pages:** 2.1 Reading Order (swap), 2.2 Stretch, 2.3 Make Room (narrow so a lifted room can pass), 2.4 Someone Outside (the artist swaps back unless Nib is in the room), 2.5 Room for Later (stretch until a caption card fits), 2.6 Close Shave (swap the lever under a close-up), 2.7 Page Layout (slide, word, swap), 2.8 The Border (stretch the artist's box). Every page solved through real physics in `test_chapter2`.
  - **Chapter flow:** page 1.8 now turns to 2.1. A chapter's end records it (`completedChapters`, `CHAPTER_COMPLETED`) and shows a chapter card (END OF CHAPTER 1, NEXT: CHAPTER 2: THE BORDER, with TURN THE PAGE or BACK TO TITLE); the end card follows 2.8. The save's `progress.chapter` follows the page; the title shows the save's chapter. `data/chapters.json` holds numbers and titles, checked against the site's catalogue.
  - **New:** a `panels_swapped` event and the artist's `swap_back` story action (refused, with its own line, while Nib is in either room); a caption card needs a panel wide enough to hold it beside a caption; drawbridges draw their chain only while raised (the stray line on 1.7 is gone).
  - **Look and sound:** Chapter 2 palette (`news`, `news_cyan`) and music, "Gutters" (D Dorian, 96 bpm).
  - **Site and API:** Chapter 2 is released in the catalogue (chapters page, progression: available once Chapter 1 is done); a `CH02_COMPLETE` achievement; landing copy updated.

- **Phase 8 (2026-11-17): security review (R10, TDD §6).**
  - **API only through the site:** the site's Proxy (`apps/web/src/proxy.ts`) adds a shared secret and the client IP to `/v1` requests; with `PROXY_SECRET` set, the API refuses anything else (403, health check exempt) and rate-limits by that IP. Closes the known gap where calling Fly directly could forge `X-Forwarded-For`.
  - **Sign-ins:** 20 failures per account per 15 minutes, then that account is refused before the password is checked; each user keeps their newest 10 sessions.
  - **Site CSP:** no third-party scripts, no `eval`, `frame-ancestors 'none'`. The game's bridge drained its inbox with `JavaScriptBridge.eval`; it now uses the interface.
  - **Dependencies:** zod 3.24 → 4.6.7 (high advisory `GHSA-mrhx-c7xc-m3w5`); no code changes needed.
  - Accepted risks recorded in TDD §6. Still open for Phase 8: monitoring, password reset (needs an email provider), production.
  - Chapter 2's testing walkthrough (`docs/playtest/`) was pushed after PR #17 merged, so it lands here.

- **Phase 8 (2026-11-24): monitoring (TDD §6b, ADR-0014).**
  - **Browser errors:** the site reports its uncaught errors and failed renders, the engine failing to start, and the game's `ERROR:` lines (from Godot's `onPrintError`), once per distinct error per page, tagged with the release. No user identity, no query strings.
  - **Intake:** `POST /v1/client-errors` groups them by fingerprint into `client_errors` (new migration), counted, swept after 30 days; `pnpm api:errors` lists the top ones.
  - **API logs:** one JSON line per request with a request id (`x-request-id`, and in 500 bodies).
  - **Uptime:** a scheduled workflow runs the smoke test on staging every 30 minutes; GitHub emails failures.
  - No hosted tracker: no new account, nothing third-party in the CSP. The trade-off is no alerting and no source maps (ADR-0014).

- **Phase 8 (2026-12-01): password reset (TDD §6, API_CONTRACT.md).**
  - **Flow:** "Forgot your password?" on the sign-in form → `/account/forgot` → an email with a one-time link (an hour; a newer link expires older ones) → `/account/reset` sets the password, signs out every session and signs in.
  - **No account enumeration:** asking always answers 202, and the email is sent after answering. At most 3 links per account per hour, and 5 requests per minute per IP.
  - **The token** is stored only hashed, travels in the URL fragment (never in logs or a Referer), and leaves the address bar once read.
  - **Email** through Resend (`RESEND_API_KEY`, `MAIL_FROM`; DEPLOY.md step 4 covers the domain). Tests and the browser e2e write emails to a folder instead.

- **Phase 8 (2026-12-02): production environment (ADR-0015, DEPLOY.md, RELEASE.md).**
  - **One deploy workflow** (`deploy.yml`) for both environments: API, then site with the game, then smoke test. A passing smoke test marks the commit `deploy/staging` or `deploy/production` on GitHub. Error reports now carry the deployed commit (prebuilt Vercel deploys had reported `dev`).
  - **Deploy production** runs by hand from `main`, and only deploys a commit that is on `main` and passed staging (by default the newest one).
  - **Production API** (`fly.production.toml`): one machine always on, rolling deploys. Both APIs now refuse to start without `PROXY_SECRET` (`REQUIRE_PROXY_SECRET`), so a forgotten secret fails the deploy.
  - **Search engines:** only production is indexed (`SITE_INDEXING=on`); everything else sends `X-Robots-Tag: noindex`. `robots.txt` keeps `/account/` and `/v1/` out. The smoke test checks which one it is.
  - **Uptime** checks production too, once `PRODUCTION_URL` is set.
  - **Release checklist** (RELEASE.md), including two first-release items still open: a privacy page and a Neon restore drill.

- **Phase 8 (2026-12-03): privacy page and account data (TDD §6, API_CONTRACT.md).**
  - **`/privacy`**, linked from every page's footer and the account page: what is stored with and without an account, the two cookies, which services hold what, and how long things are kept. A draft for the operator to check (RELEASE.md); its contact line appears once `NEXT_PUBLIC_CONTACT_EMAIL` is set.
  - **Download your data** (`GET /v1/me/export`): one JSON file with everything stored with the account, never a hash.
  - **Delete your account** (`POST /v1/me/delete`): asks for the password again; wrong ones count as failed sign-ins. Deletes every row by cascade and signs out; the browser's own save stays.
  - **Caught by the tests:** asking again first deleted the older links, which the hourly limit counted, so the limit never applied. Older links are now expired instead.
- **Phase 8 (2026-12-05): slim engine (ADR-0016, TDD §5.1).**
  - The game's engine is built from the pinned Godot source with only what the game uses (`infrastructure/godot/web_template.py`): 2D only, single-threaded, no advanced widgets, five modules. `index.wasm` is 22.3 MB instead of 39.5 MB, and 3.6 MB with Brotli instead of 6.9 MB.
  - CI and deploys share `.github/actions/setup-godot`, which restores the template from cache or builds it, and no longer download the 1.3 GB stock template bundle. `godot.mjs export --slim` fails over 24 MB, so the stock engine can't ship by accident.
  - Locally, `infrastructure/scripts/build-web-template.sh --install` builds it (Emscripten 4.0.11); the stock template still works for development.
- **Phase 8 (2026-12-05): a browser's save stays with its account (TDD §4.3).**
  - Signing in to a second account on a shared browser used to upload the first account's save into it when the second had none. Now the save belongs to the account it last synced with; another account's is never uploaded. The second account plays its own cloud save, or gets a fresh start. Played signed out, the save belongs to no one and joins the next account, so "play first, then sign up" still works.
  - Chapter completions and achievements waiting in the outbox are tagged with their account too.
  - The unit test that described the old behaviour ("another account starts from scratch" while it uploaded the save) was replaced; a browser test covers two accounts on one browser.
- **Phase 8 (2026-12-06): the player is told when progress isn't saved.**
  - `GAME_ERROR` was in the bridge contract but never sent. The game now sends it, once until saving works again, when a save can't be written: storage refused it, or the browser holds a save from a newer version, which this one won't overwrite. The launcher shows the message above the game until dismissed.
  - A browser test seeds a newer-version save and checks the notice, that it isn't repeated, and that the newer save is untouched.
- **Phase 8 (2026-12-07): the chapters page shows the account's progress.**
  - Signed in, the chapters page and the landing page's Continue button show the progress `/play` will continue, not just this browser's: the account's cloud save, or this browser's when it would win. They make the save sync's choice (TDD §4.3) without writing anything, and fall back to this browser's save when the API can't be reached.
  - The conflict rule moved to a Zod-free module (`@the-margin/contracts/conflict`), so those pages still don't ship Zod (checked in the production build).
  - Unit tests cover each case of the choice; a browser test puts a save in an account through the API and checks the chapters page and the landing page, signed in and out.

## Test status

| Suite | Command | Result |
|---|---|---|
| Godot unit + integration (incl. real-physics playthroughs of pages 1.1, 1.3–1.8 and 2.1–2.8, scene captions, close-ups, swap, stretch, crate/panel-word, plate, platform, eraser, ink and music tests) | `pnpm game:test` | 105 passed |
| Contracts (save schema incl. optional `objects`, `sketches` and `collected`, conflict resolution, bridge, settings, chapter catalogue vs the game's pages, storage key vs the game, achievements vs the game, API schemas, scene and control state) | `pnpm --filter @the-margin/contracts test` | 16 passed |
| API integration (auth, sessions, CSRF/Origin/CORS, rate limits, saves incl. races and conflicts, backups, progression, achievements, settings, isolation, cascade erasure; migration drift) | `pnpm api:test` (TEST_DATABASE_URL) | 45 passed (local Postgres 14, IST timezone; CI Postgres 17) |
| Site unit tests (bridge, progress, settings mirror, save sync incl. offline and conflicts, error reporter) | `pnpm --filter @the-margin/web test` | 22 passed |
| Lighthouse, landing page (production build) | `pnpm web:lighthouse` | Performance 99, accessibility 100 with the header's session check (earlier 98 and 100). Best practices 96 when no API is running, because the failed session request is logged |
| Browser e2e: boot; solving page 1 and arriving on page 3; immediate-reload persistence; keyboard panel mode; the 1.8 finale and end card from a seeded save; the site (landing, chapters, `/play` launch with settings, missing build); accounts and cloud saves (second browser, offline→online, conflict) | `pnpm e2e` (+ `E2E_WEBKIT=1` on macOS; needs Postgres, or `E2E_CLOUD=0`) | Chromium 15/15, WebKit 15/15 on macOS (2026-12-01, with password reset: register, ask for a link from another browser, use it, the first browser is signed out, the link works once). Earlier: Chromium 14/14, WebKit 14/14 (2026-11-24, with error reporting: an uncaught error reaches the API. In the first run one WebKit test failed once with "WebAssembly.Module doesn't parse… Code function's size … is too big" and passed in the full re-run: a WebKit flake to watch). Earlier: Chromium 13/13, WebKit 13/13 (2026-11-17, with the proxy secret and CSP on). Earlier: Chromium 12/12, WebKit 12/12 (2026-11-07 with the cloud specs). Earlier: Chromium 9/9, WebKit 9/9 with the site specs. Earlier: Chromium 5/5, WebKit 5/5 (2026-11-07 with the finale test; in the first full run WebKit's boot test failed once and then passed alone and in a full re-run, another timing flake to watch. Earlier 4/4 with pages 1.6–1.8, and earlier the same day with pages 1.3–1.5; earlier re-runs 2026-11-06 with music, and again with platforms, since Nib no longer takes platform velocity from floors. Earlier, after the eraser changes, one WebKit run of the page-1 solve failed once alongside the Firefox launch failures, then passed 4 times in a row, so it's a timing flake to watch). Firefox could not launch inside this session's macOS sandbox (an environment limit, not a game failure); CI covers Firefox on Linux |

## Known issues and limitations

1. The `localStorage` mirror is unavailable when a browser blocks site storage (some private modes). The game still plays, with the old IndexedDB-only behaviour.
2. Placeholder-grade art and synthesised audio. Only Chapter 1 has music; the title screen plays only room tone. The music isn't cached between sessions, so it is rebuilt on every boot (caching the rendered loop in `user://` is a possible optimisation).
3. Only Chapter 1 is in the story; the end card follows page 1.8. The browser e2e plays pages 1.1–1.2 and 1.8 (from a seeded save); 1.3–1.7 are covered by headless real-physics solutions only.
4. A crate can't carry another crate (a rising crate stops under one), so stacked crates don't add weight to a plate. LIGHT has no effect on panels yet. Since the rework, crates, plates and platforms appear only in sandboxes (kept for later chapters).
5. Captions that hold words can't be rewritten by story actions (validated by `test_pages`).
6. The sandbox page can only be opened from the command line or editor, not from the web build.
7. A cache miss of the slim engine template (ADR-0016) adds its build to a CI run or deploy: 8 minutes on an 8-core laptop (29 CPU-minutes), so likely 10–20 minutes on a 4-core runner. It is cached by its inputs, so this happens once per change to them, or after a week without a run on `main`.
8. CI was green on PR #2 and its merge to `main` (2026-11-06: Godot tests, web export, contracts, Chromium + Firefox on Linux). CI was also green on PR #3 (eraser). Firefox has not run against the ink changes yet; it runs on their PR. Headless Firefox on the GPU-less runner has no WebGL2, so CI runs Firefox headed under `xvfb-run` (`E2E_HEADED=1`).
9. ~~The workflow's actions (`checkout`, `setup-node`, `pnpm/action-setup`, `upload/download-artifact`, all v4) still target the deprecated Node 20 runtime.~~ Closed: every action now runs on Node 24 (checkout v7, setup-node v7, pnpm/action-setup v6, upload-artifact v7, download-artifact v8, cache v6, setup-python v7; setup-emsdk v16 and flyctl's `master` already did).
10. The eraser targets only whole sketches (no partial rubbing), and sketches are axis-aligned rects. Erasing a crate's support while Nib stands underneath leaves the crate hovering above Nib until Nib steps away (crates never crush Nib). The "underdrawing revealed by erasing" (GDD §4.3) isn't built yet.
11. **Only the first bold word in a narrator caption can be reached.** Every word in a caption shares the caption's `reach_at` point, and the nearest-slot pick keeps the first on a tie, so in `sb_mechanics` ("CRATES GO *UP*. UNTIL THEY *STOP*.") STOP can never be targeted. Story pages so far have one word per caption; `sb_platforms` uses two captions. A fix needs a design call (per-word reach points, or cycling targets).
12. Scene cards and close-ups are new verbs taught by a margin hint on their first page (1.3, 1.4). Watch in the playtest whether players find them unaided, and whether 1.5's two-card order is fair.
13. A scene card's corner sits over the panel's top-right; page layouts keep that corner clear, but nothing validates it yet.
14. The 1.8 erasure takes about 2 s and doesn't lock Nib; walking back into the sealed border during it is harmless. An erased panel can't be restored (no story action undoes it).
15. ~~Progress shown on the site's chapters page is this browser's only, even when signed in.~~ Closed: signed in, it is the account's, as `/play` will continue it (TDD §4.3).
16. `/play` and `/settings` ship Zod (about 60 KB) to validate bridge messages and settings; the landing and chapters pages don't.
17. A game build on a different origin from the site (the CDN) needs CORS headers on its files. Only same-origin `/game` has been tested.
18. The game tells the player (`GAME_ERROR`) only when progress isn't being saved. Other failures it handles (a corrupt save falling back to its backup, a rejected save) are reported to monitoring but not shown.
19. OpenAPI docs at `/v1/docs` are deferred. There's no email verification yet.
20. The API's `dist/` needs the workspace's `packages/contracts` at runtime (ADR-0011), which shapes the Phase 8 container build. Expired sessions are swept daily by an in-process timer, so with several instances each one sweeps.
21. On a shared browser, progress an account made after its session expired, before a different account signs in, isn't kept: the second account's start replaces it. (Another account's save is never uploaded, TDD §4.3.) Signing out doesn't clear the local save; the next person can continue it signed out, and it then joins the account they sign in to.
22. In WebKit at ×1 page scale, a Playwright drag lands one 8 px grid step short (fine at ×2, which the e2e uses). Check whether real Safari at ×1 does the same.
23. Settings conflicts are last-writer-wins, and cloud settings are pulled only into a browser with no settings of its own.
24. Staging and production aren't live until their one-time setup in DEPLOY.md is done. The production workflow has never run, and the reusable deploy workflow hasn't run against staging yet. The API image has only been built on CI (Docker wasn't running on the development machine).
25. ~~A direct caller of the Fly hostname could forge `X-Forwarded-For` to dodge rate limits.~~ Closed: deployed APIs require the proxy secret (ADR-0015), and `ProxyGuard` runs before the rate limiter, so direct callers are refused first.

## Architectural decisions

See [ADRs](architecture/decisions/README.md): 0001 engine/renderer/threads, 0002 resolution, 0003 pages as data, 0004 words as data, 0005 in-house test runner, 0006 pnpm without Turborepo, 0007 opaque cookie sessions, 0008 slice before web/API scaffolds, 0009 procedural original assets. The Phase 3 changes follow these ADRs; the crate collision approach is documented in TDD §3.5.

## Next recommended tasks

1. ~~Playtest the reworked Chapter 1~~ Done 2026-11-14: the Phase 4 bar was met. Run Chapter 2's playtest the same way (3–5 new players, the same bar).
2. **Playtest Chapter 2** with 3–5 new players, against the same bar (≥ 70 % unaided completion, median 20–35 min for the chapter). Watch: whether the ⇄ badge and the border grip are found unaided, whether 2.4's "move the room you're in" answer lands, and whether 2.5's "no room for the card" refusal reads.
3. **Do the one-time staging setup** (DEPLOY.md: Neon, Fly.io, Vercel, GitHub secrets; the pipeline is already on `main`) and run the first deploy, so Chapter 2's playtest can run from a URL with accounts on.
4. **Complete the release checklist on staging** (RELEASE.md), which is the Phase 8 exit bar. Before the first production release: review the privacy page and set its contact address, the production setup, and a Neon restore drill.
5. Decide how multi-word captions are reached (known issue 11) before a page needs one.
6. Listen to "Margins" in a browser and tune by ear (levels, duck depth), including the duck during the 1.8 erasure.
