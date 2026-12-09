// "More in <category>": a sideways-scrolling row of other products from the
// same category (best rated first), at the bottom of a product page.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { fetchCategoryProducts } from "./categoryProducts";
import ProductCard from "./ProductCard";

function slugifyCategory(category) {
  return category
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

export default function MoreInCategory({ category, excludeId }) {
  const [items, setItems] = useState(null);

  useEffect(() => {
    if (!category) return;
    let ignore = false;
    fetchCategoryProducts(category)
      .then((all) => {
        if (ignore) return;
        const list = all
          .filter((p) => p.id !== excludeId && !p.rejected)
          // Rated first (best average, then most reviews), then the rest
          .sort((a, b) => {
            const ar = a.reviewCount ? a.avgRating || 0 : -1;
            const br = b.reviewCount ? b.avgRating || 0 : -1;
            return br - ar || (b.reviewCount || 0) - (a.reviewCount || 0);
          })
          .slice(0, 10);
        setItems(list);
      })
      .catch(() => !ignore && setItems([]));
    return () => {
      ignore = true;
    };
  }, [category, excludeId]);

  if (!items?.length) return null;

  return (
    <section className="mt-10 sm:mt-14" aria-labelledby="more-in-category">
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <h2 id="more-in-category" className="section-title">
          More in {category}
        </h2>
        <Link
          to={`/category/${slugifyCategory(category)}`}
          className="inline-flex items-center text-sm font-semibold text-brand-800 hover:underline shrink-0"
        >
          See all <ChevronRight className="w-4 h-4" />
        </Link>
      </div>
      <div className="flex gap-3 sm:gap-4 overflow-x-auto no-scrollbar snap-x -mx-4 px-4 sm:mx-0 sm:px-0 pb-2">
        {items.map((p) => (
          <div key={p.id} className="w-40 sm:w-48 shrink-0 snap-start">
            <ProductCard
              productId={p.id}
              name={p.name}
              image={p.image}
              images={p.images}
              thumbnailUrls={p.thumbnailUrls}
              cardImage={p.cardImage}
              description={p.description}
              avgRating={p.avgRating}
              reviewCount={p.reviewCount}
              seasonal={p.seasonal}
              season={p.season}
              newUntil={p.newUntil}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
