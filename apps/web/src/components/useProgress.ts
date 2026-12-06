"use client";
import { useEffect, useState } from "react";
import { ApiClient } from "@/lib/api.ts";
import { accountProgress, readLocalOwner, readLocalProgress, readLocalSave, type SaveProgress } from "@/lib/progress.ts";
import { browserStorage } from "@/lib/storage.ts";

export type ShownProgress = {
  progress: SaveProgress | null;
  /** "account": signed in, so it is what /play will continue for the account. */
  source: "browser" | "account";
};

/**
 * The player's progress for display. It starts with this browser's save;
 * signed in, it follows the save /play will load for the account. Without the
 * API (offline, or a site without accounts) it stays on this browser's.
 */
export function useProgress(): ShownProgress {
  const [shown, setShown] = useState<ShownProgress>({ progress: null, source: "browser" });
  useEffect(() => {
    const store = browserStorage();
    setShown({ progress: readLocalProgress(store), source: "browser" });
    let live = true;
    const api = new ApiClient();
    api
      .session()
      .then(async ({ user }) => {
        if (!user) return;
        const cloud = await api.getSave();
        const progress = accountProgress({ userId: user.id, local: readLocalSave(store), localOwner: readLocalOwner(store), cloud });
        if (live) setShown({ progress, source: "account" });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return shown;
}
