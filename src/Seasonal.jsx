import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { Snowflake, Flower2, Sun, Leaf, Plus } from "lucide-react";
import { db } from "./firebase";
import Navbar from "./Navbar";
import Footer from "./Footer";
import PageBanner from "./PageBanner";
import ProductGrid from "./ProductGrid";
import EmptyIcon from "./EmptyIcon";
import GroupedProducts, { SortToggle, groupByCategory } from "./GroupedProducts";
import { seasonOrder, getCurrentSeason } from "./seasons";

// Season images
import winterImg from "./assets/winter2.webp";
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
// wide banner crops the image (tuned so the word stays in view from phones to wide screens)
// Phones: zoom in so the artwork fills the banner. The Winter image has wide
// empty margins above and below its artwork, which looked odd on a phone.
const mobileZoom = { Winter: "scale-[1.4] sm:scale-100" };

const titlePosition = { Winter: "43%", Spring: "14%", Summer: "27%", Fall: "24%" };

export default function Seasonal() {
  const [seasonalProducts, setSeasonalProducts] = useState({});
  const [loading, setLoading] = useState(true);
  const currentSeason = getCurrentSeason();
  const [selected, setSelected] = useState(currentSeason);
  const [sort, setSort] = useState("category");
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
  const categoryCount = groupByCategory(list).length;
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
          height="h-32 sm:h-44"
          imageClassName={mobileZoom[selected] || ""}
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
                    {categoryCount > 1 && ` in ${categoryCount} categories`}
                  </>
                )}
              </p>
            </div>
            {!loading && list.length > 1 && <SortToggle value={sort} onChange={setSort} />}
          </div>
        </div>

        {loading ? (
          <div className="container-page pt-4 sm:pt-6 pb-6">
            <ProductGrid products={[]} loading />
          </div>
        ) : !list.length ? (
          <div className="container-page pt-4 sm:pt-6 pb-6">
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
          </div>
        ) : (
          <GroupedProducts key={selected} products={list} sort={sort} idPrefix="season" />
        )}
      </main>
      <Footer />
    </div>
  );
}
