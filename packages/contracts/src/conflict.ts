// Conflict resolution between two saves (SAVE_SCHEMA §5), free of Zod so
// pages that only display progress (`@the-margin/contracts/conflict`) can
// predict which save /play will load without shipping the schemas.
import type { Save } from "./save.ts";

/** SAVE_SCHEMA §5: higher means more story progress. */
export function progressScore(save: Save): number {
  const fired = Object.values(save.pages).reduce((n, p) => n + p.fired.length, 0);
  return save.progress.completedChapters.length * 1000 + save.progress.completedPages.length * 10 + fired;
}

/**
 * Deterministic conflict resolution (SAVE_SCHEMA §5). Returns the winner and
 * the loser; callers must keep the loser as a backup, never discard it.
 */
export function resolveConflict(local: Save, remote: Save): { winner: Save; loser: Save; winnerSource: "local" | "remote" } {
  const byScore = progressScore(local) - progressScore(remote);
  const byTime = Date.parse(local.updatedAt) - Date.parse(remote.updatedAt);
  const byRevision = local.revision - remote.revision;
  const localWins = byScore !== 0 ? byScore > 0 : byTime !== 0 ? byTime > 0 : byRevision >= 0;
  const winner = localWins ? local : remote;
  const loser = localWins ? remote : local;
  return {
    winner: { ...winner, revision: Math.max(local.revision, remote.revision) + 1 },
    loser,
    winnerSource: localWins ? "local" : "remote",
  };
}

/** Key order differs between the game's JSON and Postgres JSONB, so compare canonically. */
export function sameSave(a: unknown, b: unknown): boolean {
  const canon = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v;
  return JSON.stringify(canon(a)) === JSON.stringify(canon(b));
}
