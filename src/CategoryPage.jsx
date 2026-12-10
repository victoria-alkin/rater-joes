import { useParams, Link, useNavigate } from "react-router-dom";
import { useUpLink } from "./navHistory";
import EmptyIcon from "./EmptyIcon";
import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Search, Plus, ChevronLeft, ShoppingBasket } from "lucide-react";
import { fetchCategoryProducts } from "./categoryProducts";
import Navbar from "./Navbar";
import Footer from "./Footer";
import ProductCard from "./ProductCard";
import categories from "./categories";
import categoryAssets from "./categoryAssets";

// Helper to slugify category names for URLs
function slugifyCategory(category) {
  return category
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

// Build a map from slug to display name
const slugToCategory = Object.fromEntries(categories.map(cat => [slugifyCategory(cat), cat]));

// Renamed categories: old URL slug -> new slug, so shared links keep working
const renamedSlugs = { drinks: "beverages" };

export default function CategoryPage() {
  const { categoryName } = useParams();
  const [products, setProducts] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("top");
  const [loading, setLoading] = useState(true);

  const slug = decodeURIComponent(categoryName);
  const navigate = useNavigate();
  const upToCategories = useUpLink("/categories");
  useEffect(() => {
    if (renamedSlugs[slug]) navigate(`/category/${renamedSlugs[slug]}`, { replace: true });
  }, [slug, navigate]);
  const displayCategory = slugToCategory[slug] || null;
  const validCategory = !!displayCategory;
  const assets = categoryAssets[displayCategory] || {};

  useEffect(() => {
    const fetchProducts = async () => {
      if (!validCategory) {
        setLoading(false);
        return;
      }
      setLoading(true);
      const productList = await fetchCategoryProducts(displayCategory);
      setProducts(productList);
      setLoading(false);
    };
    fetchProducts();
  }, [displayCategory, validCategory]);

  const filteredProducts = products
    .filter((product) => {
      const q = searchQuery.toLowerCase();
      return (
        (product.name || "").toLowerCase().includes(q) ||
        (product.description || "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (sortBy === "az") return (a.name || "").localeCompare(b.name || "");
      if (sortBy === "reviews") return (b.reviewCount || 0) - (a.reviewCount || 0);
      // top rated: rated products first, then by rating, then by review count
      const ar = a.reviewCount ? a.avgRating || 0 : -1;
      const br = b.reviewCount ? b.avgRating || 0 : -1;
      return br - ar || (b.reviewCount || 0) - (a.reviewCount || 0);
    });

  const sortOptions = [
    { id: "top", label: "Top rated" },
    { id: "reviews", label: "Most reviewed" },
    { id: "az", label: "A–Z" },
  ];

  if (!validCategory) {
    return (
      <div className="page">
        <Navbar />
        <main className="flex-grow container-page py-16 text-center">
          <EmptyIcon icon={ShoppingBasket} />
          <h1 className="page-title mb-2">Category not found</h1>
          <p className="text-ink-muted mb-6">That aisle doesn't exist (yet).</p>
          <Link to="/categories" className="btn-primary">Browse all categories</Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="page">
      <Helmet>
        <title>{displayCategory}</title>
      </Helmet>
      <Navbar />

      <main className="flex-grow">
        {/* Banner */}
        <section className="relative h-32 sm:h-48 overflow-hidden bg-brand-800">
          {assets.headerImage && (
            <img
              src={assets.headerImage}
              alt=""
              className="absolute inset-0 w-full h-full object-cover"
              style={assets.headerPosition ? { objectPosition: assets.headerPosition } : undefined}
            />
          )}
          {/* Every header's artwork already spells out the category name, so the
              page title is only for screen readers there; just a light shade
              keeps the product count readable */}
          <div
            className={`absolute inset-0 bg-gradient-to-t ${
              assets.headerImage ? "from-black/55 via-transparent to-transparent" : "from-black/70 via-black/25 to-transparent"
            }`}
          />
          <div className="relative container-page h-full flex flex-col justify-between py-3 sm:py-5 text-white">
            <Link
              to="/categories"
              onClick={upToCategories}
              className="self-start inline-flex items-center gap-1 h-8 pl-1.5 pr-3 rounded-full bg-black/30 backdrop-blur text-sm font-medium hover:bg-black/40"
            >
              <ChevronLeft className="w-4 h-4" /> Categories
            </Link>
            <div>
              <h1 className={assets.headerImage ? "sr-only" : "font-display text-3xl sm:text-5xl font-semibold leading-tight"}>
                {displayCategory}
              </h1>
              {!loading && (
                <p className="text-sm font-medium text-white/90 mt-0.5 [text-shadow:0_1px_3px_rgba(0,0,0,0.7)]">
                  {products.length} product{products.length === 1 ? "" : "s"}
                </p>
              )}
            </div>
          </div>
        </section>

        <div className="container-page py-4 sm:py-6">
          {/* Search + Add */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-ink-faint pointer-events-none" />
              <input
                type="search"
                placeholder={`Search ${displayCategory.toLowerCase()}…`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input pl-11"
              />
            </div>
            <Link
              to={`/add-item?category=${encodeURIComponent(displayCategory)}`}
              className="btn-primary h-11 w-11 px-0 sm:w-auto sm:px-4"
              aria-label="Add new item"
            >
              <Plus className="w-5 h-5" />
              <span className="hidden sm:inline">Add item</span>
            </Link>
          </div>

          {/* Sort */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar mt-3 mb-4 -mx-4 px-4 sm:mx-0 sm:px-0">
            {sortOptions.map((o) => (
              <button
                key={o.id}
                onClick={() => setSortBy(o.id)}
                className={`chip shrink-0 ${sortBy === o.id ? "chip-active" : ""}`}
              >
                {o.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="card overflow-hidden">
                  <div className="aspect-square bg-cream-100 animate-pulse" />
                  <div className="p-3 space-y-2">
                    <div className="h-3.5 w-4/5 rounded bg-cream-200 animate-pulse" />
                    <div className="h-3 w-1/2 rounded bg-cream-100 animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredProducts.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
              {filteredProducts.map((product, idx) => (
                <ProductCard
                  key={product.id}
                  productId={product.id}
                  name={product.name}
                  image={product.image}
                  images={product.images}
                  thumbnailUrls={product.thumbnailUrls}
                  cardImage={product.cardImage}
                  description={product.description}
                  avgRating={product.avgRating}
                  reviewCount={product.reviewCount}
                  seasonal={product.seasonal}
                  season={product.season}
                  newUntil={product.newUntil}
                  fromCategory={displayCategory}
                  priority={idx < 4}
                />
              ))}
            </div>
          ) : (
            products.length === 0 && !searchQuery.trim() ? (
              <div className="card p-8 text-center">
                <EmptyIcon icon={ShoppingBasket} />
                <p className="text-ink-muted">No products here yet. Be the first to add one!</p>
                <Link to="/add-item" className="btn-primary h-11 px-5 mt-4 inline-flex">
                  <Plus className="w-4 h-4" /> Add a product
                </Link>
              </div>
            ) : (
              <div className="card p-8 text-center">
                <EmptyIcon icon={Search} />
                <p className="text-ink-muted">No matching products found in this category.</p>
              </div>
            )
          )}
        </div>

        {/* Full-width, edge to edge like the banner at the top */}
        {assets.footerImage && (
          <section className="relative h-28 sm:h-44 lg:h-52 mt-4 sm:mt-6 -mb-16 overflow-hidden bg-cream-100">
            <img src={assets.footerImage} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
