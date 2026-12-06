// Reads where the player is, for display: from the game's local save mirror,
// or, signed in, from whichever of it and the account's cloud save /play will
// load. Read-only: only the game and the save sync write saves. It checks just
// the fields it uses rather than pulling the full Zod save schema into every
// page.
import type { Save } from "@the-margin/contracts";
import { CHAPTERS, pageLabel, type Chapter } from "@the-margin/contracts/chapters";
import { resolveConflict, sameSave } from "@the-margin/contracts/conflict";
import { LOCAL_SAVE_KEY } from "@the-margin/contracts/keys";
import { SYNC_KEY } from "../sync/keys.ts";
import { readItem, type KeyValueStore } from "./storage.ts";

export type SaveProgress = Pick<Save["progress"], "page" | "completedPages" | "completedChapters">;

const PAGE_ID = /^ch\d\d_p\d\d$/;
const CHAPTER_ID = /^ch\d\d$/;
const ids = (v: unknown, re: RegExp): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string" && re.test(x));

function parse(text: string | null): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** The fields a display needs, from a save of unknown shape; null unless they're all valid. */
export function progressOf(save: unknown): SaveProgress | null {
  const s = save as { schema?: unknown; version?: unknown; progress?: Record<string, unknown> } | null;
  const p = s?.progress;
  if (s?.schema !== "the-margin.save" || s.version !== 1 || typeof p?.page !== "string" || !PAGE_ID.test(p.page)) return null;
  if (!ids(p.completedPages, PAGE_ID) || !ids(p.completedChapters, CHAPTER_ID)) return null;
  return { page: p.page, completedPages: p.completedPages, completedChapters: p.completedChapters };
}

/** The browser's save as stored, unchecked. */
export function readLocalSave(store: KeyValueStore | null): unknown {
  return parse(readItem(store, LOCAL_SAVE_KEY));
}

export function readLocalProgress(store: KeyValueStore | null): SaveProgress | null {
  return progressOf(readLocalSave(store));
}

/**
 * Just enough of a save for resolveConflict, which also reads the revision,
 * updatedAt and each page's fired story steps; null if it isn't a save.
 */
function comparable(save: unknown): Save | null {
  const progress = progressOf(save);
  if (!progress) return null;
  const s = save as { revision?: unknown; updatedAt?: unknown; pages?: unknown };
  const pages = s.pages && typeof s.pages === "object" ? (s.pages as Record<string, { fired?: unknown } | null>) : {};
  return {
    revision: typeof s.revision === "number" ? s.revision : 0,
    updatedAt: typeof s.updatedAt === "string" ? s.updatedAt : "",
    progress,
    pages: Object.fromEntries(Object.entries(pages).map(([id, pg]) => [id, { fired: Array.isArray(pg?.fired) ? pg.fired : [] }])),
  } as unknown as Save;
}

export type AccountSaves = {
  /** The signed-in account. */
  userId: string;
  /** The browser's save (localStorage), as stored. */
  local: unknown;
  /** The account the browser's save belongs to (SYNC_KEY): null for no one's. */
  localOwner: { userId: string; cloudRevision: number | null } | null;
  /** The account's cloud save, or null when it has none. */
  cloud: { revision: number; save: unknown } | null;
};

/** Who the browser's save belongs to (SYNC_KEY), as SaveSync stores it. */
export function readLocalOwner(store: KeyValueStore | null): AccountSaves["localOwner"] {
  const s = parse(readItem(store, SYNC_KEY)) as { userId?: unknown; cloudRevision?: unknown } | null;
  if (typeof s?.userId !== "string") return null;
  return { userId: s.userId, cloudRevision: typeof s.cloudRevision === "number" ? s.cloudRevision : null };
}

/**
 * The progress /play will continue for a signed-in account: the same choice
 * SaveSync's reconcile makes (TDD §4.3), without writing anything.
 */
export function accountProgress({ userId, local, localOwner, cloud }: AccountSaves): SaveProgress | null {
  // Another account's save is replaced by this account's cloud save, or a fresh start.
  if (localOwner && localOwner.userId !== userId) return progressOf(cloud?.save);
  const mine = comparable(local);
  const server = cloud ? comparable(cloud.save) : null;
  if (!server || !cloud) return mine && progressOf(local);
  if (!mine) return progressOf(cloud.save);
  // In step with the cloud, or the cloud hasn't moved since: this browser's is current.
  if (sameSave(local, cloud.save) || localOwner?.cloudRevision === cloud.revision) return progressOf(local);
  return resolveConflict(mine, server).winnerSource === "local" ? progressOf(local) : progressOf(cloud.save);
}

export type ChapterProgress =
  | { status: "unreleased" }
  | { status: "not-started" }
  | { status: "in-progress"; pagesDone: number; currentPage: string }
  | { status: "completed" };

export function chapterProgress(progress: SaveProgress | null, chapter: Chapter): ChapterProgress {
  if (!chapter.released) return { status: "unreleased" };
  if (!progress) return { status: "not-started" };
  if (progress.completedChapters.includes(chapter.id)) return { status: "completed" };
  const pagesDone = chapter.pages.filter((p) => progress.completedPages.includes(p)).length;
  const current = progress.page;
  if (pagesDone === 0 && !(chapter.pages.includes(current) && current !== chapter.pages[0])) {
    return { status: "not-started" };
  }
  return { status: "in-progress", pagesDone, currentPage: chapter.pages.includes(current) ? current : chapter.pages[0] };
}

/** "Continue · page 1.5", or null when there is nothing to continue. */
export function continueLabel(progress: SaveProgress | null): string | null {
  if (!progress) return null;
  const chapter = CHAPTERS.find((c) => c.pages.includes(progress.page));
  if (chapter && progress.completedChapters.includes(chapter.id)) return null;
  if (progress.completedPages.length === 0 && progress.page === CHAPTERS[0].pages[0]) return null;
  return `Continue · page ${pageLabel(progress.page)}`;
}
