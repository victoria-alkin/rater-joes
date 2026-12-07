// Pages are code-split: each one's code is a separate file loaded on first visit,
// and every deploy gives those files new names. A tab opened before a deploy
// still asks for the old names, which no longer exist, so the page failed to
// load and showed blank until a manual reload.
//
// lazyWithReload() wraps React.lazy: if a page's code fails to load, reload the
// whole site once to pick up the new version (then the click just works).
// A short guard prevents reload loops if the network is actually down.
import { lazy } from "react";

const KEY = "rj:chunkReloadAt";
const GUARD_MS = 15000;

export function reloadForNewVersion() {
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0);
    if (Date.now() - last < GUARD_MS) return false; // already tried just now
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    /* storage unavailable: still try once */
  }
  window.location.reload();
  return true;
}

export default function lazyWithReload(importer) {
  return lazy(() =>
    importer().catch((err) => {
      if (reloadForNewVersion()) return new Promise(() => {}); // wait for the reload
      throw err; // let the error boundary show a message
    })
  );
}

// Vite fires this when a dynamically imported file's dependencies fail to load
if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", (event) => {
    if (reloadForNewVersion()) event.preventDefault();
  });
}
