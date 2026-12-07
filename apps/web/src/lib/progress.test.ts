import { test } from "node:test";
import assert from "node:assert/strict";
import { CHAPTERS, LOCAL_SAVE_KEY, type Save } from "@the-margin/contracts";
import { accountProgress, chapterProgress, continueLabel, readLocalOwner, readLocalProgress } from "./progress.ts";
import type { KeyValueStore } from "./storage.ts";

const save = (progress: Partial<Save["progress"]> = {}): Save => ({
  schema: "the-margin.save",
  version: 1,
  revision: 1,
  updatedAt: "",
  playtimeSec: 0,
  progress: { chapter: "ch01", page: "ch01_p01", completedPages: [], completedChapters: [], abilities: [], flags: {}, ...progress },
  player: { position: null, carrying: null },
  pages: {},
});

const store = (items: Record<string, string>): KeyValueStore => ({
  getItem: (k) => items[k] ?? null,
  setItem: () => {},
  removeItem: () => {},
});

const ch1 = CHAPTERS[0];
const prog = (p: Partial<Save["progress"]> = {}) => save(p).progress;

test("reads only valid saves", () => {
  assert.equal(readLocalProgress(null), null);
  assert.equal(readLocalProgress(store({ [LOCAL_SAVE_KEY]: "{bad" })), null);
  assert.equal(readLocalProgress(store({ [LOCAL_SAVE_KEY]: JSON.stringify({ schema: "x" }) })), null);
  assert.equal(readLocalProgress(store({ [LOCAL_SAVE_KEY]: JSON.stringify({ ...save(), progress: { ...save().progress, page: "../x" } }) })), null);
  assert.equal(readLocalProgress(store({ [LOCAL_SAVE_KEY]: JSON.stringify({ ...save(), progress: { ...save().progress, completedPages: [1] } }) })), null);
  assert.equal(readLocalProgress(store({ [LOCAL_SAVE_KEY]: JSON.stringify(save()) }))?.page, "ch01_p01");
  const throwing: KeyValueStore = { getItem: () => { throw new Error("blocked"); }, setItem: () => {}, removeItem: () => {} };
  assert.equal(readLocalProgress(throwing), null);
});

test("chapter status", () => {
  assert.deepEqual(chapterProgress(null, ch1), { status: "not-started" });
  assert.deepEqual(chapterProgress(prog(), ch1), { status: "not-started" });
  assert.deepEqual(chapterProgress(prog({ page: "ch01_p05", completedPages: ["ch01_p01", "ch01_p02", "ch01_p03", "ch01_p04"] }), ch1), { status: "in-progress", pagesDone: 4, currentPage: "ch01_p05" });
  assert.deepEqual(chapterProgress(prog({ completedChapters: ["ch01"] }), ch1), { status: "completed" });
  assert.deepEqual(chapterProgress(prog(), CHAPTERS[2]), { status: "unreleased" });
});

test("continue label", () => {
  assert.equal(continueLabel(null), null);
  assert.equal(continueLabel(prog()), null);
  assert.equal(continueLabel(prog({ page: "ch01_p05", completedPages: ["ch01_p04"] })), "Continue · page 1.5");
  assert.equal(continueLabel(prog({ page: "ch01_p08", completedChapters: ["ch01"] })), null);
});

test("signed in: the progress /play will continue for the account", () => {
  const at = (page: string, done: string[], revision = 1, updatedAt = "2026-12-01T00:00:00Z") =>
    ({ ...save({ page, completedPages: done }), revision, updatedAt }) as Save;
  const browser = at("ch01_p03", ["ch01_p01", "ch01_p02"]);
  const further = at("ch01_p05", ["ch01_p01", "ch01_p02", "ch01_p03", "ch01_p04"]);
  const me = (cloudRevision: number | null) => ({ userId: "u1", cloudRevision });

  // No cloud save yet: this browser's goes up.
  assert.equal(accountProgress({ userId: "u1", local: browser, localOwner: null, cloud: null })?.page, "ch01_p03");
  // A new browser: the cloud's.
  assert.equal(accountProgress({ userId: "u1", local: null, localOwner: null, cloud: { revision: 4, save: further } })?.page, "ch01_p05");
  // In step, or the cloud hasn't moved since this browser last synced: this browser's.
  assert.equal(accountProgress({ userId: "u1", local: browser, localOwner: me(4), cloud: { revision: 4, save: further } })?.page, "ch01_p03");
  // The cloud moved on (another browser): more progress wins, either way round.
  assert.equal(accountProgress({ userId: "u1", local: browser, localOwner: me(2), cloud: { revision: 4, save: further } })?.page, "ch01_p05");
  assert.equal(accountProgress({ userId: "u1", local: further, localOwner: me(2), cloud: { revision: 4, save: browser } })?.page, "ch01_p05");
  // No one's save joins the account like any other.
  assert.equal(accountProgress({ userId: "u1", local: further, localOwner: null, cloud: { revision: 4, save: browser } })?.page, "ch01_p05");
  // Another account's save is never shown for this one: its cloud save, or a fresh start.
  const theirs = { userId: "u2", cloudRevision: 9 };
  assert.equal(accountProgress({ userId: "u1", local: further, localOwner: theirs, cloud: { revision: 4, save: browser } })?.page, "ch01_p03");
  assert.equal(accountProgress({ userId: "u1", local: further, localOwner: theirs, cloud: null }), null);
  // Saves it can't read count as none.
  assert.equal(accountProgress({ userId: "u1", local: { schema: "x" }, localOwner: null, cloud: { revision: 4, save: further } })?.page, "ch01_p05");
});

test("reads who the browser's save belongs to", () => {
  assert.equal(readLocalOwner(store({})), null);
  assert.equal(readLocalOwner(store({ "the-margin.sync": "{bad" })), null);
  assert.deepEqual(readLocalOwner(store({ "the-margin.sync": JSON.stringify({ userId: "u1", cloudRevision: 3, pending: false }) })), { userId: "u1", cloudRevision: 3 });
  assert.deepEqual(readLocalOwner(store({ "the-margin.sync": JSON.stringify({ userId: "u1", cloudRevision: null }) })), { userId: "u1", cloudRevision: null });
});
