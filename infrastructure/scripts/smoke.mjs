// Post-deploy smoke test: the site, its bundled game build and the API
// behind its /v1 proxy all answer. Usage:
//   node smoke.mjs https://site.example [--indexed | --noindex]
// --indexed checks that search engines may index the site (production);
// --noindex that they are told not to (staging). Neither: not checked.
const args = process.argv.slice(2);
const base = (args.find((a) => !a.startsWith("--")) ?? "").replace(/\/$/, "");
const indexing = args.includes("--indexed") ? "indexed" : args.includes("--noindex") ? "noindex" : null;
if (!/^https?:\/\//.test(base)) {
  console.error("Usage: node infrastructure/scripts/smoke.mjs <site URL> [--indexed | --noindex]");
  process.exit(2);
}
const noindex = (r) => /noindex/i.test(r.headers.get("x-robots-tag") ?? "");

const checks = [
  ["landing page", "/", async (r) => (await r.text()).includes("Escape the drawing")],
  ["play page", "/play", async (r) => r.ok],
  ["game build manifest", "/game/build.json", async (r) => typeof (await r.json()).fileSizes?.["index.wasm"] === "number"],
  ["engine binary", "/game/index.wasm", async (r) => (r.headers.get("content-type") ?? "").includes("application/wasm")],
  ["API health", "/v1/health", async (r) => (await r.json()).db === "ok"],
  ["API session", "/v1/auth/session", async (r) => typeof (await r.json()).csrfToken === "string"],
];
if (indexing === "indexed") {
  checks.push(["indexable", "/", async (r) => !noindex(r)]);
  checks.push(["robots.txt allows the site", "/robots.txt", async (r) => !/^Disallow: \/$/m.test(await r.text())]);
}
if (indexing === "noindex") checks.push(["not indexed", "/", async (r) => noindex(r)]);

let failed = 0;
for (const [name, path, ok] of checks) {
  try {
    // HEAD-like for the 38 MB binary: read headers only.
    const r = await fetch(base + path, { redirect: "follow" });
    const pass = r.ok && (await ok(r));
    if (path.endsWith(".wasm")) await r.body?.cancel();
    console.log(`${pass ? "ok  " : "FAIL"} ${name} (${path}, HTTP ${r.status})`);
    if (!pass) failed++;
  } catch (err) {
    console.log(`FAIL ${name} (${path}): ${err.message}`);
    failed++;
  }
}
process.exit(failed ? 1 : 0);
