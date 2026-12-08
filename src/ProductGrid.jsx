import ProductCard from "./ProductCard";
import EmptyIcon from "./EmptyIcon";
import { ShoppingBasket } from "lucide-react";

export function ProductGridSkeleton({ count = 8 }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card overflow-hidden">
          <div className="aspect-square bg-cream-100 animate-pulse" />
          <div className="p-3 space-y-2">
            <div className="h-3.5 w-4/5 rounded bg-cream-200 animate-pulse" />
            <div className="h-3 w-1/2 rounded bg-cream-100 animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Responsive product grid: 2 columns on phones, up to 5 on wide screens. */
export default function ProductGrid({
  products,
  loading = false,
  priorityCount = 4,
  emptyIcon = ShoppingBasket,
  emptyText = "Nothing here yet.",
  fromCategory,
  hideSeason = false, // e.g. on the Seasonal page, where every card is the same season
}) {
  if (loading) return <ProductGridSkeleton />;

  if (!products.length) {
    return (
      <div className="card p-8 text-center">
        <EmptyIcon icon={emptyIcon} />
        <p className="text-ink-muted">{emptyText}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
      {products.map((product, idx) => (
        <ProductCard
          key={product.id}
          productId={product.id}
          name={product.name}
          image={product.image}
          images={product.images}
          thumbnailUrls={product.thumbnailUrls}
          description={product.description}
          avgRating={product.avgRating}
          reviewCount={product.reviewCount}
          seasonal={hideSeason ? false : product.seasonal}
          season={product.season}
          newUntil={product.newUntil}
          fromCategory={fromCategory}
          priority={idx < priorityCount}
        />
      ))}
    </div>
  );
}
