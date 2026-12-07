// Remember the last page a visitor was on, so logging in / signing up can
// take them back there instead of to the homepage.
const KEY = "rj:returnTo";
// Never return to these after logging in (/auth/action links are single-use)
const SKIP = ["/login", "/auth/action"];

export function rememberPath(pathname, search = "") {
  if (SKIP.includes(pathname)) return;
  try {
    sessionStorage.setItem(KEY, pathname + search);
  } catch {
    /* storage unavailable (private mode etc.) */
  }
}

export function returnPath(fallback = "/") {
  try {
    const p = sessionStorage.getItem(KEY);
    // Only allow in-site paths
    return p && p.startsWith("/") && !p.startsWith("//") ? p : fallback;
  } catch {
    return fallback;
  }
}
