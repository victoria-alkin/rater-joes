import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { Snowflake, Flower2, Sun, Leaf, Plus, ChevronRight } from "lucide-react";
import { db } from "./firebase";
import Navbar from "./Navbar";
import Footer from "./Footer";
import PageBanner from "./PageBanner";
import ProductGrid from "./ProductGrid";
import EmptyIcon from "./EmptyIcon";
import { seasonOrder, getCurrentSeason } from "./seasons";
import categories from "./categories";

// Season images
import winterImg from "./assets/winter.webp";
import springImg from "./assets/spring2.webp";
import summerImg from "./assets/summer.webp";
import fallImg from "./assets/fall.webp";

const seasonImages = {
  Winter: winterImg,
  Spring: springImg,
  Summer: summerImg,
  Fall: fallImg,
};

const seasonIcons = { Winter: Snowflake, Spring: Flower2, Summer: Sun, Fall: Leaf };

// Where each banner's painted season name sits, so it stays in view when the
// wide banner crops the image (Winter's word is in the middle, the rest near the top)
const titlePosition = { Winter: "46%", Spring: "20%", Summer: "20%", Fall: "20%" };

const SORTS = [
  { id: "category", label: "By category" },
  { id: "top", label: "Top rated" },
  { id: "new", label: "Newest" },
];

function slugifyCategory(category) {
  return category
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

const secs = (t) => t?.seconds || 0;

export default function Seasonal() {
  const [seasonalProducts, setSeasonalProducts] = useState({});
  const [loading, setLoading] = useState(true);
  const currentSeason = getCurrentSeason();
  const [selected, setSelected] = useState(currentSeason);
  const [sort, setSort] = useState("category");
  const [activeCat, setActiveCat] = useState(null);
  // Current season first, then the rest in calendar order
  const tabs = [currentSeason, ...seasonOrder.filter((s) => s !== currentSeason)];

  useEffect(() => {
    const q = query(collection(db, "products"), where("seasonal", "==", true));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const productsBySeason = { Winter: [], Spring: [], Summer: [], Fall: [] };
      snapshot.forEach((doc) => {
        const data = doc.data();
        // Only live products (not pending submissions or rejected ones)
        if (data.approved !== true || data.rejected) return;
        if (data.season && productsBySeason[data.season]) {
          productsBySeason[data.season].push({ id: doc.id, ...data });
        }
      });
      setSeasonalProducts(productsBySeason);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const list = seasonalProducts[selected] || [];
  const isNow = selected === currentSeason;

  // Group by category, in the site's usual category order; A to Z within each
  const groups = useMemo(() => {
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
  }, [list]);

  // Flat lists for the other sorts
  const flat = useMemo(() => {
    if (sort === "top") {
      // Rated products first (best average, then most reviews), then the rest A to Z
      return [...list].sort((a, b) => {
        const ar = a.reviewCount ? a.avgRating || 0 : -1;
        const br = b.reviewCount ? b.avgRating || 0 : -1;
        return br - ar || (b.reviewCount || 0) - (a.reviewCount || 0) || (a.name || "").localeCompare(b.name || "");
      });
    }
    return [...list].sort((a, b) => secs(b.createdAt) - secs(a.createdAt));
  }, [list, sort]);

  // Highlight the category bar chip for the section being looked at
  useEffect(() => {
    if (sort !== "category" || !groups.length) return;
    setActiveCat(groups[0].category);
    const els = groups.map((g) => document.getElementById(`season-${slugifyCategory(g.category)}`)).filter(Boolean);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveCat(visible[0].target.dataset.category);
      },
      // A band near the top of the screen, just under the sticky bars
      { rootMargin: "-140px 0px -60% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [groups, sort]);

  // Keep the highlighted chip visible in the (sideways-scrolling) category bar
  useEffect(() => {
    if (!activeCat) return;
    document
      .getElementById(`season-chip-${slugifyCategory(activeCat)}`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [activeCat]);

  const jumpTo = (cat) => {
    setActiveCat(cat);
    document.getElementById(`season-${slugifyCategory(cat)}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const SeasonIcon = seasonIcons[selected];

  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow">
        <PageBanner
          image={seasonImages[selected]}
          title={selected}
          subtitle={isNow ? "In stores now, for a limited time" : "Limited-time seasonal favorites"}
          objectPosition={`center ${titlePosition[selected] || "20%"}`}
          showTitle={false}
        />

        <div className="container-page pt-4 sm:pt-6">
          {/* Season tabs */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Season">
            {tabs.map((season) => {
              const Icon = seasonIcons[season];
              const on = selected === season;
              return (
                <button
                  key={season}
                  role="tab"
                  aria-selected={on}
                  onClick={() => {
                    setSelected(season);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={`chip h-9 px-3.5 shrink-0 ${on ? "chip-active" : ""}`}
                >
                  <Icon className={`w-4 h-4 ${on ? "" : "text-ink-faint"}`} />
                  {season}
                  {season === currentSeason && (
                    <span
                      className={`ml-0.5 text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full ${
                        on ? "bg-white/20" : "bg-brand-50 text-brand-800"
                      }`}
                    >
                      Now
                    </span>
                  )}
                  {!loading && (
                    <span className={on ? "text-white/70" : "text-ink-faint"}>
                      {(seasonalProducts[season] || []).length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Intro + sort */}
          <div className="mt-4 sm:mt-5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold leading-tight flex items-center gap-2">
                <SeasonIcon className="w-6 h-6 text-brand-700" /> {selected} at Trader Joe's
              </h2>
              <p className="text-sm sm:text-base text-ink-muted mt-1">
                {isNow ? "In stores now, for a limited time" : `Limited-time favorites that return each ${selected.toLowerCase()}`}
                {!loading && list.length > 0 && (
                  <>
                    {" "}
                    · {list.length} product{list.length === 1 ? "" : "s"}
                    {groups.length > 1 && ` in ${groups.length} categories`}
                  </>
                )}
              </p>
            </div>
            {!loading && list.length > 1 && (
              <div className="inline-flex self-start sm:self-auto p-1 rounded-full bg-cream-100 shrink-0" role="tablist" aria-label="Sort">
                {SORTS.map((o) => (
                  <button
                    key={o.id}
                    role="tab"
                    aria-selected={sort === o.id}
                    onClick={() => setSort(o.id)}
                    className={`h-8 px-3 sm:px-3.5 rounded-full text-[13px] sm:text-sm font-semibold transition ${
                      sort === o.id ? "bg-white text-ink shadow-sm" : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Category bar: jump to a category (sticks under the navbar) */}
        {!loading && sort === "category" && groups.length > 1 && (
          <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] lg:top-16 z-30 mt-3 sm:mt-4 bg-cream/90 backdrop-blur border-b border-cream-200/70">
            <div className="container-page flex gap-2 overflow-x-auto no-scrollbar py-2 sm:py-2.5">
              {groups.map((g) => (
                <button
                  key={g.category}
                  id={`season-chip-${slugifyCategory(g.category)}`}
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

        <div className="container-page pt-4 sm:pt-6 pb-6">
          {loading ? (
            <ProductGrid products={[]} loading />
          ) : !list.length ? (
            <div className="card p-8 sm:p-10 text-center max-w-lg mx-auto">
              <EmptyIcon icon={SeasonIcon} />
              <h2 className="font-display text-xl font-semibold">No {selected.toLowerCase()} products yet</h2>
              <p className="text-ink-muted mt-1 mb-5">
                Spotted a limited-time {selected.toLowerCase()} item at Trader Joe's? Add it so others can rate it.
              </p>
              <Link to="/add-item" className="btn-primary h-11 px-5">
                <Plus className="w-4 h-4" /> Add a product
              </Link>
            </div>
          ) : sort === "category" ? (
            <div className="space-y-8 sm:space-y-12">
              {groups.map((g, i) => (
                <section
                  key={g.category}
                  id={`season-${slugifyCategory(g.category)}`}
                  data-category={g.category}
                  className="scroll-mt-32 lg:scroll-mt-36"
                  aria-labelledby={`season-h-${i}`}
                >
                  <div className="flex items-baseline justify-between gap-3 mb-3">
                    <h2 id={`season-h-${i}`} className="section-title">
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
                  <ProductGrid products={g.products} priorityCount={i === 0 ? 4 : 0} hideSeason />
                </section>
              ))}
            </div>
          ) : (
            <ProductGrid products={flat} hideSeason />
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
