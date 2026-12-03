# Release checklist

What to check before running **Deploy production** (DEPLOY.md, ADR-0015), and after. Work through it on staging with the commit you mean to release. Phase 8's exit bar is this list completed once on staging; Phase 9 is the first production release.

Copy the list into the release's notes (a GitHub release or an issue) and tick it there. Fill in the commit at the top: `git log -1 --format='%h %s' <sha>`. Below, `<sha>` is that commit, and `<short>` its first 7 characters (how error reports are tagged).

## First release only

- [ ] **Production setup done** (DEPLOY.md, "One-time setup: production"), with secrets different from staging's.
- [ ] **Restore drill:** in the production Neon project, restore to a point a few minutes back (or branch from it), and check the API still starts against it. Note how long it took.
- [ ] **Privacy page** (`/privacy`): read it as the operator. It names the services and what each holds; change anything that isn't true for your setup, and update its date. Set `NEXT_PUBLIC_CONTACT_EMAIL` on the production Vercel project so the page gives an address for requests (without it the line is left out).
- [ ] **Search engines:** `SITE_INDEXING=on` is set on the production Vercel project only. The smoke test checks both environments.
- [ ] **Uptime emails reach you:** run the **Uptime** workflow by hand once, with `PRODUCTION_URL` set to a wrong URL, and check that the failure email arrives. Then set it back.

## Every release

**The commit**
- [ ] CI is green on it, and it has a successful `deploy/staging` status (the workflow refuses it otherwise).
- [ ] Read what changed since the last release: `git log --oneline <last released sha>..<sha>`.

**Database and saves**
- [ ] **Migrations work with the old API.** The new schema is migrated before the new machines start, and the old ones keep serving on it for a minute. Adding tables, nullable columns and indexes is safe. Renaming or dropping something the old API reads is not: split it into two releases (add and use the new one, then drop the old one in a later release).
- [ ] **Old saves load.** If the save format's `version` changed (`CURRENT_VERSION`), its migration has a fixture test (SAVE_SCHEMA.md), and a save made on production's current build loads on staging. Use the site's cloud save or a local save from a production browser.

**On staging, by hand**
- [ ] **New game:** play Chapter 1 through, then Chapter 2 using its [walkthrough](playtest/CHAPTER_02_WALKTHROUGH.md), in Chrome. Play 1.1, 2.1 and one later page in Firefox and Safari.
- [ ] **Accounts:** register, then sign out and sign in. Play a page, then open staging in another browser, sign in, and continue from the same place.
- [ ] **Password reset:** ask for a link, and check that the email arrives and the link works once.
- [ ] **Your data:** download it from the account page, then delete the test account and check that it can't sign in.
- [ ] **Errors:** `pnpm api:errors --release <short> --days 1` against staging lists nothing new from your play.
- [ ] **Speed:** `pnpm web:lighthouse <staging URL>/`. Performance and accessibility must score at least 90.

## Release

```sh
gh workflow run "Deploy production" -f sha=<sha>
gh run watch
```

## After

- [ ] The run is green: the smoke test passed and the commit has a `deploy/production` status.
- [ ] Open production, start or continue a game, and turn one page. Sign in, and check that the account page shows your progress.
- [ ] An hour later, `pnpm api:errors --release <short> --days 1` against production shows nothing new. Check again the next day.
- [ ] Record the release: the commit, the date, anything you saw.

**If something is wrong**, roll back (DEPLOY.md, "Rollback"). Site and game roll back together in Vercel. The API rolls back to its earlier image, which is safe when the migrations work with the old API (above).
