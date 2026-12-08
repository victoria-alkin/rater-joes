// Product list grouped by category (in the site's category order, A to Z
// within each), with a sticky bar to jump between categories, or a flat list
// sorted by rating / newest. Used by the Seasonal and New Arrivals pages.
//
//   const [sort, setSort] = useState("category");
//   <SortToggle value={sort} onChange={setSort} />
//   <GroupedProducts products={list} sort={sort} idPrefix="season" />
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import ProductGrid from "./ProductGrid";
import categories from "./categories";

export const SORTS = [
  { id: "category", label: "By category" },
  { id: "top", label: "Top rated" },
  { id: "new", label: "Newest" },
];

export function slugifyCategory(category) {
  return category
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

// createdAt is a Firestore Timestamp on most products (an ISO string on a few)
const time = (t) => (t?.seconds ? t.seconds * 1000 : t ? Date.parse(t) || 0 : 0);

export function groupByCategory(list) {
  const rank = (c) => {
    const i = categories.indexOf(c);
    return i === -1 ? categories.length : i;
  };
  const out = [];
  [...list]
    .sort((a, b) => rank(a.category) - rank(b.category) || (a.name || "").localeCompare(b.name || ""))
    .forEach((p) => {
      const cat = categories.includes(p.category) ? p.category : "Other";
      const last = out[out.length - 1];
      if (last && last.category === cat) last.products.push(p);
      else out.push({ category: cat, products: [p] });
    });
  return out;
}

function sortFlat(list, sort) {
  if (sort === "top") {
    // Rated products first (best average, then most reviews), then the rest A to Z
    return [...list].sort((a, b) => {
      const ar = a.reviewCount ? a.avgRating || 0 : -1;
      const br = b.reviewCount ? b.avgRating || 0 : -1;
      return br - ar || (b.reviewCount || 0) - (a.reviewCount || 0) || (a.name || "").localeCompare(b.name || "");
    });
  }
  return [...list].sort((a, b) => time(b.createdAt) - time(a.createdAt));
}

/** Segmented control: By category / Top rated / Newest. */
export function SortToggle({ value, onChange, options = SORTS }) {
  return (
    <div className="inline-flex self-start sm:self-auto p-1 rounded-full bg-cream-100 shrink-0" role="tablist" aria-label="Sort">
      {options.map((o) => (
        <button
          key={o.id}
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={`h-8 px-3 sm:px-3.5 rounded-full text-[13px] sm:text-sm font-semibold transition ${
            value === o.id ? "bg-white text-ink shadow-sm" : "text-ink-muted hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * The list itself. Renders a full-width sticky category bar (when grouped),
 * then the products inside the page container.
 */
export default function GroupedProducts({ products, sort, idPrefix = "group" }) {
  const groups = useMemo(() => groupByCategory(products), [products]);
  const flat = useMemo(() => (sort === "category" ? [] : sortFlat(products, sort)), [products, sort]);
  const [activeCat, setActiveCat] = useState(null);
  const sectionId = (cat) => `${idPrefix}-${slugifyCategory(cat)}`;
  const chipId = (cat) => `${idPrefix}-chip-${slugifyCategory(cat)}`;

  // Highlight the bar chip for the section being looked at
  useEffect(() => {
    if (sort !== "category" || !groups.length) return;
    setActiveCat(groups[0].category);
    const els = groups.map((g) => document.getElementById(sectionId(g.category))).filter(Boolean);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveCat(visible[0].target.dataset.category);
      },
      // A band near the top of the screen, just under the sticky bars
      { rootMargin: "-140px 0px -60% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups, sort]);

  // Keep the highlighted chip visible in the sideways-scrolling bar
  useEffect(() => {
    if (activeCat) document.getElementById(chipId(activeCat))?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCat]);

  const jumpTo = (cat) => {
    setActiveCat(cat);
    document.getElementById(sectionId(cat))?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  if (sort !== "category") {
    return (
      <div className="container-page pt-4 sm:pt-6 pb-6">
        <ProductGrid products={flat} />
      </div>
    );
  }

  return (
    <>
      {groups.length > 1 && (
        <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] lg:top-16 z-30 mt-3 sm:mt-4 bg-cream/90 backdrop-blur border-b border-cream-200/70">
          <div className="container-page flex gap-2 overflow-x-auto no-scrollbar py-2 sm:py-2.5">
            {groups.map((g) => (
              <button
                key={g.category}
                id={chipId(g.category)}
                onClick={() => jumpTo(g.category)}
                className={`chip shrink-0 ${activeCat === g.category ? "chip-active" : ""}`}
              >
                {g.category}
                <span className={activeCat === g.category ? "text-white/70" : "text-ink-faint"}>{g.products.length}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="container-page pt-4 sm:pt-6 pb-6 space-y-8 sm:space-y-12">
        {groups.map((g, i) => (
          <section
            key={g.category}
            id={sectionId(g.category)}
            data-category={g.category}
            className="scroll-mt-32 lg:scroll-mt-36"
            aria-labelledby={`${idPrefix}-h-${i}`}
          >
            <div className="flex items-baseline justify-between gap-3 mb-3">
              <h2 id={`${idPrefix}-h-${i}`} className="section-title">
                {g.category}{" "}
                <span className="text-ink-faint font-sans text-base font-medium">{g.products.length}</span>
              </h2>
              <Link
                to={`/category/${slugifyCategory(g.category)}`}
                className="inline-flex items-center text-sm font-semibold text-brand-800 hover:underline shrink-0"
              >
                All {g.category.toLowerCase()} <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
            <ProductGrid products={g.products} priorityCount={i === 0 ? 4 : 0} />
          </section>
        ))}
      </div>
    </>
  );
}
