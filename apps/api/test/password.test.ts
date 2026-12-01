import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { Client, startApi, type Api } from "./helpers.ts";

let api: Api;
before(async () => (api = await startApi()));
after(() => api.close());
beforeEach(() => api.reset());

const NEW = "a brand new password";
const tokenIn = (text: string) => /#token=([\w-]{43})/.exec(text)?.[1];

async function ask(c: Client, email: string) {
  await c.session();
  return c.req("POST", "/auth/password/forgot", { email });
}

/** Waits for the API's fire-and-forget send. */
async function mail(n = 1) {
  for (let i = 0; i < 50 && api.outbox.length < n; i++) await new Promise((r) => setTimeout(r, 10));
  return api.outbox;
}

describe("password reset", () => {
  test("asking emails a one-time link to the account; the answer is the same for unknown emails", async () => {
    await new Client(api).register("nib@example.com");
    const c = new Client(api);
    const known = await ask(c, "NIB@example.com");
    const unknown = await ask(c, "nobody@example.com");
    assert.equal(known.status, 202);
    assert.equal(unknown.status, 202);
    assert.deepEqual(known.body, unknown.body);
    const [m] = await mail();
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(api.outbox.length, 1, "nothing is sent for an unknown email");
    assert.equal(m.to, "nib@example.com");
    assert.match(m.text, /^http:\/\/localhost:3000\/account\/reset#token=[\w-]{43}$/m);
    assert.ok(m.html.includes(tokenIn(m.text)!));
    // Only a hash is stored.
    const { rows } = await api.db.query("SELECT token_hash FROM password_resets");
    assert.equal(rows.length, 1);
    assert.ok(!rows[0].token_hash.toString("utf8").includes(tokenIn(m.text)!));
  });

  test("using the link sets the password, signs out every other session, and signs in", async () => {
    const old = new Client(api);
    await old.register("nib@example.com");
    const c = new Client(api);
    await ask(c, "nib@example.com");
    const token = tokenIn((await mail())[0].text)!;
    const r = await c.req("POST", "/auth/password/reset", { token, password: NEW });
    assert.equal(r.status, 200);
    assert.equal(r.body.user.email, "nib@example.com");
    assert.equal((await c.req("GET", "/me")).status, 200, "signed in here");
    assert.equal((await old.req("GET", "/me")).status, 401, "signed out elsewhere");
    const login = new Client(api);
    await login.session();
    assert.equal((await login.req("POST", "/auth/login", { email: "nib@example.com", password: "correct horse battery" })).status, 401);
    assert.equal((await login.req("POST", "/auth/login", { email: "nib@example.com", password: NEW })).status, 200);
  });

  test("a link works once, only the newest works, and an expired one doesn't", async () => {
    await new Client(api).register("nib@example.com");
    const c = new Client(api);
    await ask(c, "nib@example.com");
    const first = tokenIn((await mail(1))[0].text)!;
    await ask(c, "nib@example.com");
    const second = tokenIn((await mail(2))[1].text)!;
    const stale = await c.req("POST", "/auth/password/reset", { token: first, password: NEW });
    assert.equal(stale.status, 400);
    assert.equal(stale.body.error.code, "RESET_LINK_INVALID");
    assert.equal((await c.req("POST", "/auth/password/reset", { token: second, password: NEW })).status, 200);
    assert.equal((await c.req("POST", "/auth/password/reset", { token: second, password: "yet another password" })).body.error.code, "RESET_LINK_INVALID");
    await ask(c, "nib@example.com");
    const third = tokenIn((await mail(3))[2].text)!;
    await api.db.query("UPDATE password_resets SET expires_at = now() - interval '1 second' WHERE used_at IS NULL");
    assert.equal((await c.req("POST", "/auth/password/reset", { token: third, password: NEW })).body.error.code, "RESET_LINK_INVALID");
  });

  test("three links an hour per account; more requests are quietly ignored", async () => {
    await new Client(api).register("nib@example.com");
    const c = new Client(api);
    for (let i = 0; i < 5; i++) assert.equal((await ask(c, "nib@example.com")).status, 202);
    await mail(3);
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(api.outbox.length, 3);
  });

  test("the new password must be valid, and the request needs CSRF like every other", async () => {
    await new Client(api).register("nib@example.com");
    const c = new Client(api);
    await ask(c, "nib@example.com");
    const token = tokenIn((await mail())[0].text)!;
    const short = await c.req("POST", "/auth/password/reset", { token, password: "short" });
    assert.equal(short.status, 400);
    assert.equal(short.body.error.code, "VALIDATION_FAILED");
    assert.equal((await c.req("POST", "/auth/password/reset", { token, password: NEW }, { csrf: null })).status, 403);
    assert.equal((await c.req("POST", "/auth/password/reset", { token, password: NEW })).status, 200, "the link still works after those");
  });
});

describe("password reset rate limit", () => {
  let strict: Api;
  before(async () => (strict = await startApi((c) => ({ ...c, rateLimits: { ...c.rateLimits, reset: 5 } }))));
  after(() => strict.close());

  test("5 a minute per IP across asking and using", async () => {
    const c = new Client(strict);
    await c.session();
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) codes.push((await c.req("POST", "/auth/password/forgot", { email: `x${i}@example.com` })).status);
    assert.deepEqual(codes, [202, 202, 202, 202, 202, 429]);
  });
});
