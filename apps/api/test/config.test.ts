import { describe, test } from "node:test";
import assert from "node:assert/strict";

type ConfigModule = typeof import("../src/config.ts");
const { loadConfig } = (await import(new URL("../dist/config.js", import.meta.url).href)) as ConfigModule;

const base = { DATABASE_URL: "postgresql://x@localhost/x" };
const secret = "s".repeat(48);

describe("configuration", () => {
  test("a deployed API refuses to start without the proxy secret", () => {
    assert.throws(() => loadConfig({ ...base, REQUIRE_PROXY_SECRET: "true" }), /PROXY_SECRET is required/);
    assert.equal(loadConfig({ ...base, REQUIRE_PROXY_SECRET: "true", PROXY_SECRET: secret }).proxySecret, secret);
  });

  test("without the requirement the secret is optional, but never short", () => {
    assert.equal(loadConfig(base).proxySecret, null);
    assert.throws(() => loadConfig({ ...base, PROXY_SECRET: "short" }), /at least 32/);
  });
});
