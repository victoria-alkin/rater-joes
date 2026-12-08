// Open each new page at the top. Without this, clicking a link while scrolled
// down kept the old scroll position, so a page that was still loading (and
// short) showed only empty space below it, which looked like a blank page.
// Back/forward (POP) keeps the browser's own scroll restoration.
import { useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

export default function ScrollToTop() {
  const { pathname } = useLocation();
  const navType = useNavigationType();
  useLayoutEffect(() => {
    // "instant": the site uses smooth scrolling, which would animate from far down
    if (navType !== "POP") window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    // Only when the page changes (not for ?query or #hash changes on the same page)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
  return null;
}
