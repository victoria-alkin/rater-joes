import { useState, useEffect } from "react";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db } from "./firebase";
import Navbar from "./Navbar";
import Footer from "./Footer";
import PageBanner from "./PageBanner";
import ProductGrid from "./ProductGrid";
import { seasonStyles } from "./ProductCard";
import { seasonOrder, getCurrentSeason } from "./seasons";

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


// Where each banner's painted season name sits, so it stays in view when the
// wide banner crops the image (Winter's word is in the middle, the rest near the top)
const titlePosition = { Winter: "46%", Spring: "20%", Summer: "20%", Fall: "20%" };

export default function Seasonal() {
  const [seasonalProducts, setSeasonalProducts] = useState({});
  const [loading, setLoading] = useState(true);
  const currentSeason = getCurrentSeason();
  const [selected, setSelected] = useState(currentSeason);
  // Current season first, then the rest in calendar order
  const tabs = [currentSeason, ...seasonOrder.filter((s) => s !== currentSeason)];

  useEffect(() => {
    const q = query(collection(db, "products"), where("seasonal", "==", true));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const productsBySeason = { Winter: [], Spring: [], Summer: [], Fall: [] };
      snapshot.forEach((doc) => {
        const data = doc.data();
        if (data.season && productsBySeason[data.season]) {
          productsBySeason[data.season].push({ id: doc.id, ...data });
        } else {
          console.log('Skipped product (invalid or missing season):', { id: doc.id, ...data });
        }
      });
      setSeasonalProducts(productsBySeason);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const list = seasonalProducts[selected] || [];

  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow">
        <PageBanner
          image={seasonImages[selected]}
          title={selected}
          subtitle={selected === currentSeason ? "In stores now, for a limited time" : "Limited-time seasonal favorites"}
          objectPosition={`center ${titlePosition[selected] || "20%"}`}
          showTitle={false}
        />

        <div className="container-page py-4 sm:py-6">
          <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 mb-4" role="tablist">
            {tabs.map((season) => (
              <button
                key={season}
                role="tab"
                aria-selected={selected === season}
                onClick={() => setSelected(season)}
                className={`chip shrink-0 ${selected === season ? "chip-active" : ""}`}
              >
                {season}
                {season === currentSeason && (
                  <span
                    className={`ml-1 text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full ${
                      selected === season ? "bg-white/20" : "bg-brand-50 text-brand-800"
                    }`}
                  >
                    Now
                  </span>
                )}
                {!loading && (
                  <span className={selected === season ? "text-white/70" : "text-ink-faint"}>
                    {(seasonalProducts[season] || []).length}
                  </span>
                )}
              </button>
            ))}
          </div>

          <ProductGrid
            products={list}
            loading={loading}
            emptyText={`No ${selected.toLowerCase()} products yet.`}
          />
        </div>
      </main>
      <Footer />
    </div>
  );
}
