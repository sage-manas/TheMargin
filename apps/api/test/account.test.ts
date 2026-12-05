import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { AccountExportSchema } from "@the-margin/contracts";
import { Client, makeSave, startApi, type Api } from "./helpers.ts";

let api: Api;
before(async () => (api = await startApi()));
after(() => api.close());
beforeEach(() => api.reset());

const PASSWORD = "correct horse battery";

/** An account with something in every table the export covers. */
async function playedAccount(email = "nib@example.com") {
  const c = new Client(api);
  await c.register(email, PASSWORD);
  await c.req("PUT", "/saves/main", { baseRevision: null, save: makeSave({ page: "ch01_p02", completedPages: ["ch01_p01"] }) });
  await c.req("PUT", "/settings", (await c.req("GET", "/settings")).body);
  await c.req("POST", "/progression/ch01/complete");
  return c;
}

async function rowsFor(userId: string): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const t of ["users", "player_profiles", "sessions", "game_saves", "player_settings", "chapter_progress", "player_achievements", "password_resets"]) {
    const col = t === "users" ? "id" : "user_id";
    const { rows } = await api.db.query(`SELECT count(*)::int AS n FROM ${t} WHERE ${col} = $1`, [userId]);
    counts[t] = rows[0].n;
  }
  return counts;
}

describe("account data", () => {
  test("export is a download of everything stored about the account, without any hashes", async () => {
    const c = await playedAccount();
    const asker = new Client(api);
    await asker.session();
    await asker.req("POST", "/auth/password/forgot", { email: "nib@example.com" });
    const r = await c.req("GET", "/me/export");
    assert.equal(r.status, 200);
    assert.match(r.headers.get("content-disposition") ?? "", /attachment; filename="the-margin-data.json"/);
    assert.equal(r.headers.get("cache-control"), "no-store");
    const x = AccountExportSchema.parse(r.body);
    assert.equal(x.account.email, "nib@example.com");
    assert.equal(x.account.displayName, "Nib");
    assert.equal(x.sessions.length, 1);
    assert.deepEqual(x.saves.map((s) => s.slot), ["main"]);
    assert.equal((x.saves[0].payload as { progress: { page: string } }).progress.page, "ch01_p02");
    assert.ok(x.settings);
    assert.deepEqual(x.chapters.map((ch) => [ch.chapterId, ch.status]), [["ch01", "completed"]]);
    assert.equal(x.achievements.length, 1);
    const text = JSON.stringify(r.body);
    assert.doesNotMatch(text, /argon2|password_?hash|token_?hash/i);
  });

  test("export needs a session", async () => {
    assert.equal((await new Client(api).req("GET", "/me/export")).status, 401);
  });

  test("deleting asks for the password again, then removes the account and everything with it", async () => {
    const c = await playedAccount();
    const other = await playedAccount("other@example.com");
    const id = (await c.req("GET", "/me")).body.id;

    const wrong = await c.req("POST", "/me/delete", { password: "not the password" });
    assert.equal(wrong.status, 403);
    assert.equal(wrong.body.error.code, "FORBIDDEN");
    assert.equal((await rowsFor(id)).users, 1);

    const r = await c.req("POST", "/me/delete", { password: PASSWORD });
    assert.equal(r.status, 204);
    assert.ok(!c.cookies.has("tm_session"), "the session cookie is cleared");
    assert.ok(Object.values(await rowsFor(id)).every((n) => n === 0), JSON.stringify(await rowsFor(id)));

    // Signed out, the email is free again, and other accounts are untouched.
    assert.equal((await c.req("GET", "/me")).status, 401);
    const again = new Client(api);
    await again.session();
    assert.equal((await again.req("POST", "/auth/login", { email: "nib@example.com", password: PASSWORD })).status, 401);
    assert.equal((await again.register("nib@example.com", PASSWORD)).status, 201);
    assert.equal((await other.req("GET", "/saves/main")).status, 200);
  });

  test("deleting needs a session and a CSRF token", async () => {
    const anon = new Client(api);
    await anon.session();
    assert.equal((await anon.req("POST", "/me/delete", { password: PASSWORD })).status, 401);
    const c = await playedAccount();
    assert.equal((await c.req("POST", "/me/delete", { password: PASSWORD }, { csrf: null })).status, 403);
    assert.equal((await c.req("GET", "/me")).status, 200);
  });

});

describe("deleting, with the per-account sign-in limit", () => {
  let locked: Api;
  before(async () => (locked = await startApi((c) => ({ ...c, loginFailures: { limit: 3, windowMs: 60_000 } }))));
  after(() => locked.close());
  beforeEach(() => locked.reset());

  test("wrong passwords count as failed sign-ins, so a stolen session can't guess at it", async () => {
    const c = new Client(locked);
    await c.register("nib@example.com", PASSWORD);
    for (let i = 0; i < 3; i++) assert.equal((await c.req("POST", "/me/delete", { password: "wrong horse battery" })).status, 403);
    const r = await c.req("POST", "/me/delete", { password: PASSWORD });
    assert.equal(r.status, 429);
    assert.equal((await c.req("GET", "/me")).status, 200);
  });
});
