"use client";
import { continueLabel } from "@/lib/progress.ts";
import { useProgress } from "./useProgress.ts";

// The label depends on the player's save, so it starts generic on the server
// and updates after hydration (and again once a signed-in account's save is
// known). A plain <a>: /play needs a fresh page.
export function PlayLink() {
  const { progress } = useProgress();
  return (
    <a className="button" href="/play">
      {continueLabel(progress) ?? "Start reading"}
    </a>
  );
}
