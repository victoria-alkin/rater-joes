// Remembers, for each page in this tab's history, which page linked to it,
// so a page can label its Back button ("Back to Desserts"). Stored per history
// entry (location.key), so it stays right after going back and forward.
import { useLocation, useNavigationType } from "react-router-dom";

const STORE = "rj-prev-paths";
let map = {};
try {
  map = JSON.parse(sessionStorage.getItem(STORE) || "{}");
} catch {
  map = {};
}
let current = null; // { key, path }

/** Call once, inside the router (before the routes render). */
export function useTrackNavigation() {
  const location = useLocation();
  const navType = useNavigationType();
  if (current?.key !== location.key) {
    const path = location.pathname + location.search;
    // Only new pages get a "came from"; going back/forward keeps what was saved
    if (navType !== "POP" && current && !(location.key in map)) {
      // A replaced page (e.g. a ?query tidied up) keeps the original's "came from"
      const from = navType === "REPLACE" ? map[current.key] : current.path;
      if (from) map[location.key] = from;
      try {
        sessionStorage.setItem(STORE, JSON.stringify(map));
      } catch {
        /* storage full or blocked: labels just fall back to "Back" */
      }
    }
    current = { key: location.key, path };
  }
}

/** The path of the page that linked to the current one (null if unknown). */
export function previousPath(location) {
  return map[location.key] || null;
}

export function NavTracker() {
  useTrackNavigation();
  return null;
}
