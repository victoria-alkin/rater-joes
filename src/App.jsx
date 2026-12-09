// Homepage
// - Products loaded once with getDocs (approved only)
// - Reviews load per product page; ratings come from cached avgRating/reviewCount
// - Mobile: swipeable rows per category; desktop: 6-item grid per category

import { useState, useEffect, useRef, useMemo } from "react";
import EmptyIcon from "./EmptyIcon";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "./firebase";
import { Link, useSearchParams } from "react-router-dom";
import { Search, X, ChevronRight, LayoutGrid, ArrowRight, Plus } from "lucide-react";
import "./index.css";

import { useAuth } from "./AuthContext";
import categories, { productCategories } from "./categories";
import Navbar from "./Navbar";
import Footer from "./Footer";
import groceriesImage from "./assets/groceries3.webp";
// Same artwork with a narrower middle gap and no empty strip at the bottom,
// so the shorter desktop hero still shows produce above and below the box
import groceriesDesktopImage from "./assets/groceries3-desktop.webp";
import ProductCard from "./ProductCard";
import NewActivityWindow from "./NewActivityWindow";
import usePageTracking from "./usePageTracking";

// Helper to slugify category names for URLs
function slugifyCategory(category) {
  return category
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

// Background color of the hero artwork, so the mobile hero blends into it
const HERO_CREAM = "#f6eed8";
// Transparent 1x1 GIF: what the phone/tablet hero images load on desktop
const BLANK_PIXEL = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
// Mobile produce strip crop: the image is pinned to the right edge (bread bag,
// broccoli, grapefruit side), scaled so the strip shows the band from ~10% to
// ~38% of the image height (the fruit in the top row).
const HERO_STRIP_SCALE = "385%"; // image height relative to the strip
const HERO_STRIP_TOP = "-38.5%"; // = -10% of the image height, as % of the strip

// Quick-link tiles: text only, each on a soft tint
const quickLinks = [
  {
    to: "/new-arrivals",
    label: "New",
    sub: "Just added",
    tone: "bg-brand-50 border-brand-300 text-brand-800",
  },
  {
    to: "/seasonal",
    label: "Seasonal",
    sub: "Limited time",
    tone: "bg-[#eef3e7] border-[#a9c095] text-[#3d5a2c]",
  },
  {
    to: "/trending",
    label: "Trending",
    sub: "Top this week",
    tone: "bg-amber-50 border-amber-300 text-amber-800",
  },
  {
    to: "/chat",
    label: "Chat",
    sub: "Ask & share",
    tone: "bg-sky-50 border-sky-300 text-sky-800",
  },
];

export default function App() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const urlQuery = searchParams.get("q") || "";
  const [searchQuery, setSearchQuery] = useState(urlQuery);
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const debounceTimeout = useRef();

  usePageTracking();

  useEffect(() => {
    const loadProducts = async () => {
      try {
        const q = query(collection(db, "products"), where("approved", "==", true));
        const snapshot = await getDocs(q);
        setProducts(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch (err) {
        console.error("Error loading products:", err);
      } finally {
        setLoading(false);
      }
    };
    loadProducts();
  }, []);

  // A search started from the navbar arrives as /?q=…
  useEffect(() => {
    if (!urlQuery) return;
    setSearchQuery(urlQuery);
    setDebouncedQuery(urlQuery.trim());
    window.scrollTo({ top: 0 });
  }, [urlQuery]);

  useEffect(() => {
    if (debounceTimeout.current) clearTimeout(debounceTimeout.current);
    debounceTimeout.current = setTimeout(() => setDebouncedQuery(searchQuery.trim()), 250);
    return () => clearTimeout(debounceTimeout.current);
  }, [searchQuery]);

  const searching = debouncedQuery.length > 0;

  const searchResults = useMemo(() => {
    if (!searching) return [];
    const q = debouncedQuery.toLowerCase();
    return products.filter(
      (p) =>
        (p.name || "").toLowerCase().includes(q) ||
        (p.description || "").toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q)
    );
  }, [products, debouncedQuery, searching]);

  const categorized = useMemo(() => {
    const map = {};
    for (const cat of categories) map[cat] = [];
    // A product in several categories shows up in each of those rows
    for (const p of products) for (const c of productCategories(p)) if (map[c]) map[c].push(p);
    return map;
  }, [products]);

  const visibleCategories = categories.filter((c) => categorized[c]?.length > 0);

  return (
    <div className="page">
      <Navbar />

      <main className="flex-grow">
        {/* ───── Hero (desktop: original centered-box design) ───── */}
        <section
          className="hidden lg:block relative bg-cover bg-center bg-no-repeat h-[17rem]"
          style={{ backgroundImage: `url(${groceriesDesktopImage})` }}
        >
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="bg-rose-800/80 w-[75%] max-w-5xl text-white text-center px-10 py-6 rounded shadow-lg">
              <h2 className="text-4xl font-bold mb-2">Explore Trader Joe's Reviews</h2>
              <p className="text-lg mb-4">
                Find the top-rated products and share your own feedback with the community.
              </p>
              {user ? (
                <button
                  onClick={() => {
                    const searchSection = document.getElementById("search-section");
                    if (searchSection) searchSection.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="inline-block px-6 py-2.5 bg-rose-900 rounded text-white hover:bg-red-700"
                >
                  Browse
                </button>
              ) : (
                <div>
                  <Link
                    to="/login"
                    className="inline-block px-6 py-2.5 bg-rose-900 rounded text-white hover:bg-red-700"
                  >
                    Log In
                  </Link>
                  <p className="mt-2 text-sm">
                    New here?{" "}
                    <Link to="/login?mode=signup" className="font-semibold underline underline-offset-2 hover:no-underline">
                      Sign up
                    </Link>
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ───── Hero (phones) ─────
            A red text box (echoing the desktop banner) on the artwork's cream
            color, overlapping a strip showing just the top row of produce
            (the top ~40% of the image). */}
        <section className="sm:hidden pt-3" style={{ backgroundColor: HERO_CREAM }}>
          <div className="container-page relative z-10">
            <div className="bg-rose-800/90 text-white text-center rounded-xl shadow-lg px-3 py-3.5">
              <h1 className="font-display text-[1.4rem] leading-[1.15] font-semibold">
                Explore Trader Joe's reviews
              </h1>
              <p className="mt-1.5 text-[13.5px] leading-snug text-white/85 max-w-xs mx-auto">
                Find the top-rated products and share your own feedback with the community.
              </p>
              {!user && (
                <>
                  <Link to="/login" className="btn mt-3 h-9 px-4 bg-white text-brand-800 hover:bg-brand-50">
                    Log in to review
                  </Link>
                  <p className="mt-1.5 text-[13px] text-white/85">
                    New here?{" "}
                    <Link to="/login?mode=signup" className="font-semibold text-white underline underline-offset-2">
                      Sign up
                    </Link>
                  </p>
                </>
              )}
            </div>
          </div>
          <div className="relative h-[120px] overflow-hidden -mt-3">
            <picture>
              {/* Desktop never shows this strip: a 1px blank there, so it isn't downloaded */}
              <source media="(min-width: 1024px)" srcSet={BLANK_PIXEL} />
              <img
                src={groceriesImage}
                alt=""
                className="absolute right-0 w-auto max-w-none"
                style={{ height: HERO_STRIP_SCALE, top: HERO_STRIP_TOP }}
                fetchpriority="high"
              />
            </picture>
            {/* Soften the top edge into the cream background */}
            <div
              className="absolute inset-x-0 top-0 h-8"
              style={{ background: `linear-gradient(to bottom, ${HERO_CREAM}, transparent)` }}
            />
          </div>
        </section>

        {/* ───── Hero (tablets) ───── */}
        <section className="hidden sm:block lg:hidden relative overflow-hidden">
          <picture>
            <source media="(min-width: 1024px)" srcSet={BLANK_PIXEL} />
            <img
              src={groceriesImage}
              alt=""
              className="absolute inset-0 w-full h-full object-cover"
            />
          </picture>
          <div className="absolute inset-0 bg-gradient-to-t from-brand-900/90 via-brand-900/60 to-brand-900/30" />
          <div className="relative container-page pt-10 pb-14 sm:pt-14 sm:pb-20 text-white">
            <h1 className="font-display text-[2rem] leading-[1.1] sm:text-5xl font-semibold max-w-xl">
              Explore Trader Joe's reviews
            </h1>
            <p className="mt-2 sm:mt-4 text-[15px] sm:text-lg text-white/85 max-w-md">
              Find the top-rated products and share your own feedback with the community.
            </p>
            {!user && (
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
                <Link to="/login" className="btn h-11 px-5 bg-white text-brand-800 hover:bg-brand-50">
                  Log in to review
                </Link>
                <span className="text-sm text-white/85">
                  New here?{" "}
                  <Link to="/login?mode=signup" className="font-semibold text-white underline underline-offset-2">
                    Sign up
                  </Link>
                </span>
              </div>
            )}
          </div>
        </section>

        {/* ───── Search (overlaps hero) ───── */}
        <div id="search-section" className="container-page -mt-3 sm:-mt-6 lg:mt-4 relative z-10">
          <div className="max-w-2xl lg:max-w-3xl lg:mx-auto flex gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-ink-faint pointer-events-none" />
            <input
              type="search"
              inputMode="search"
              placeholder="Search products…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input h-12 pl-12 pr-11 rounded-2xl shadow-lift border-transparent"
              aria-label="Search products"
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery("");
                  if (urlQuery) setSearchParams({}, { replace: true });
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-ink-muted hover:bg-cream-100"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          {/* Desktop: adding a product sits beside the search (not in the top bar) */}
          <Link to="/add-item" className="hidden lg:inline-flex btn-primary h-12 px-5 rounded-2xl shadow-lift shrink-0">
            <Plus className="w-4 h-4" /> Add item
          </Link>
          </div>
        </div>

        {searching ? (
          /* ───── Search results ───── */
          <section className="container-page mt-6">
            <p className="text-sm text-ink-muted mb-3">
              {searchResults.length === 0
                ? `No products match “${debouncedQuery}”.`
                : `${searchResults.length} result${searchResults.length === 1 ? "" : "s"} for “${debouncedQuery}”`}
            </p>
            {searchResults.length === 0 ? (
              <div className="card p-6 text-center">
                <EmptyIcon icon={Search} />
                <p className="text-ink-muted mb-4">Can't find it? Help the community by adding it.</p>
                <Link to="/add-item" className="btn-primary">Add a new item</Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
                {searchResults.slice(0, 60).map((p, idx) => (
                  <ProductCard key={p.id} productId={p.id} {...p} priority={idx < 4} />
                ))}
              </div>
            )}
          </section>
        ) : (
          <>
            {/* ───── Quick links ───── */}
            <div className="container-page mt-3 sm:mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 max-w-2xl sm:mx-0 lg:mx-auto lg:max-w-6xl">
              {quickLinks.map(({ to, label, sub, tone }) => (
                <Link
                  key={to}
                  to={to}
                  className={`group rounded-2xl border ${tone} px-3 py-2 sm:px-5 sm:py-3 flex flex-col justify-between min-h-[58px] sm:min-h-[66px] active:scale-[0.97] transition sm:hover:shadow-lift`}
                >
                  <span className="flex items-start justify-between gap-1">
                    <span className="font-display text-[17px] sm:text-xl font-semibold leading-tight">{label}</span>
                    <ArrowRight className="w-4 h-4 mt-1 shrink-0 opacity-60 transition-transform sm:group-hover:translate-x-0.5" />
                  </span>
                  <span className="block text-[11px] sm:text-xs text-ink-muted mt-1">{sub}</span>
                </Link>
              ))}
            </div>

            {/* ───── Category chips (sticky) ───── */}
            <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] lg:top-16 z-30 mt-2 sm:mt-3 bg-cream/90 backdrop-blur border-b border-cream-200/70">
              <div className="container-page flex gap-2 overflow-x-auto no-scrollbar py-2 sm:py-2.5">
                <Link to="/categories" className="chip chip-active shrink-0">
                  <LayoutGrid className="w-4 h-4" /> All
                </Link>
                {(loading ? categories : visibleCategories).map((cat) => (
                  <a key={cat} href={`#cat-${slugifyCategory(cat)}`} className="chip shrink-0">
                    {cat}
                  </a>
                ))}
              </div>
            </div>

            {/* ───── Category rows ───── */}
            <div className="mt-2 sm:mt-3 space-y-5 sm:space-y-8">
              {loading
                ? [0, 1, 2].map((i) => <RowSkeleton key={i} />)
                : visibleCategories.map((cat, catIndex) => (
                    <CategoryRow
                      key={cat}
                      title={cat}
                      products={categorized[cat]}
                      isFirst={catIndex === 0}
                    />
                  ))}
            </div>
          </>
        )}
      </main>

      <NewActivityWindow />
      <Footer />
    </div>
  );
}

function CategoryRow({ title, products, isFirst = false }) {
  const slug = slugifyCategory(title);
  const preview = products.slice(0, 10);

  return (
    <section id={`cat-${slug}`} className="scroll-mt-32 lg:scroll-mt-36">
      <div className="container-page flex items-end justify-between mb-2 sm:mb-3">
        <h2 className="section-title">{title}</h2>
        <Link
          to={`/category/${slug}`}
          className="flex items-center text-sm font-semibold text-brand-800 hover:underline shrink-0 ml-3"
        >
          See all {products.length > preview.length ? products.length : ""}
          <ChevronRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Mobile: horizontal swipe row. sm+: grid with 6 items */}
      <div className="container-page">
        <div className="-mx-4 px-4 sm:mx-0 sm:px-0 flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-px-4 pb-1 sm:grid sm:grid-cols-3 lg:grid-cols-6 sm:gap-4 sm:overflow-visible">
          {preview.map((product, idx) => (
            <ProductCard
              key={product.id}
              productId={product.id}
              {...product}
              priority={isFirst && idx < 3}
              className={`w-[42vw] max-w-[200px] shrink-0 snap-start sm:w-auto sm:max-w-none ${
                idx >= 6 ? "sm:hidden" : ""
              }`}
            />
          ))}
          {/* Trailing "see all" tile on mobile */}
          <Link
            to={`/category/${slug}`}
            className="sm:hidden w-[30vw] shrink-0 snap-start card flex flex-col items-center justify-center gap-2 text-brand-800 font-semibold text-sm"
          >
            <span className="w-10 h-10 rounded-full bg-brand-50 flex items-center justify-center">
              <ChevronRight className="w-5 h-5" />
            </span>
            See all
          </Link>
        </div>
      </div>
    </section>
  );
}

function RowSkeleton() {
  return (
    <div className="container-page">
      <div className="h-6 w-40 rounded bg-cream-200 animate-pulse mb-3" />
      <div className="flex gap-3 overflow-hidden sm:grid sm:grid-cols-3 lg:grid-cols-6 sm:gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className={`w-[42vw] max-w-[200px] shrink-0 sm:w-auto sm:max-w-none card overflow-hidden ${i >= 3 ? "hidden sm:block" : ""}`}>
            <div className="aspect-square bg-cream-100 animate-pulse" />
            <div className="p-3 space-y-2">
              <div className="h-3.5 w-4/5 rounded bg-cream-200 animate-pulse" />
              <div className="h-3 w-1/2 rounded bg-cream-100 animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
