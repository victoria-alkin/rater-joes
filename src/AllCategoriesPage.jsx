import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShoppingBasket } from "lucide-react";
import Navbar from "./Navbar";
import Footer from "./Footer";
import categories from "./categories";
import categoryAssets from "./categoryAssets"; // optional for images
import { loadProducts } from "./productIndex";
import BackLink from "./BackLink";

// Helper to slugify category names for URLs
function slugifyCategory(category) {
  return category
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

export default function AllCategoriesPage() {
  // Product count per category (shared, cached product list)
  const [counts, setCounts] = useState(null);
  useEffect(() => {
    let alive = true;
    loadProducts().then((list) => {
      if (!alive) return;
      const c = {};
      list.forEach((p) => p.categories.forEach((cat) => (c[cat] = (c[cat] || 0) + 1)));
      setCounts(c);
    });
    return () => { alive = false; };
  }, []);

  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow container-page pt-3 sm:pt-6 pb-6 sm:pb-10">
        <BackLink className="mb-3 sm:mb-4" />
        <h1 className="page-title">Browse categories</h1>
        <p className="text-ink-muted mt-1 mb-5 sm:mb-8">Pick an aisle to see every product and its reviews.</p>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
          {categories.map((category, idx) => {
            const assets = categoryAssets[category] || {};
            const image = assets.thumbnailImage || assets.headerImage;

            return (
              <Link
                key={category}
                to={`/category/${slugifyCategory(category)}`}
                className="group relative block aspect-[4/3] sm:aspect-[4/3] rounded-2xl overflow-hidden shadow-card bg-brand-800 active:scale-[0.98] transition sm:hover:shadow-lift"
              >
                {image ? (
                  <img
                    src={image}
                    alt=""
                    loading={idx < 6 ? "eager" : "lazy"}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 sm:group-hover:scale-105"
                    style={
                      category === "Plants and Flowers"
                        ? { transform: "scale(2.3)", transformOrigin: "60% 85%" }
                        : undefined
                    }
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-white/70">
                    <ShoppingBasket className="w-10 h-10" strokeWidth={1.5} />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                <div className="absolute left-3 right-3 bottom-2.5 sm:left-4 sm:bottom-3.5 text-white drop-shadow">
                  <h2 className="font-semibold text-[15px] sm:text-lg leading-tight">{category}</h2>
                  {counts?.[category] > 0 && (
                    <div className="text-xs sm:text-[13px] text-white/85 mt-0.5">
                      {counts[category]} product{counts[category] === 1 ? "" : "s"}
                    </div>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </main>
      <Footer />
    </div>
  );
}
