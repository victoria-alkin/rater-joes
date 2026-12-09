import { useEffect, useState } from "react";
import EmptyIcon from "./EmptyIcon";
import { useSearchParams, Link } from "react-router-dom";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "./firebase";
import { Search, Plus, X, ChefHat } from "lucide-react";
import Navbar from "./Navbar";
import Footer from "./Footer";
import LazyImage from "./LazyImage";
import recipesHeader from "./assets/recipes-header_v2.webp";
import recipesFooter from "./assets/recipes-footer.webp"
import recipeCategories from "./recipeCategories";
import { BannerBackLink } from "./BackLink";
import { cardImageUrl } from "./utils/cardImage";

export default function RecipesPage() {
  const [recipes, setRecipes] = useState([]);
  const [products, setProducts] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");

  const [searchParams, setSearchParams] = useSearchParams();
  const productFilter = searchParams.get("product");
  const categoryFilter = searchParams.get("category");

  const setCategoryFilter = (cat) => {
    const next = new URLSearchParams(searchParams);
    if (cat) next.set("category", cat);
    else next.delete("category");
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    const fetchData = async () => {
      const productSnap = await getDocs(collection(db, "products"));
      const productList = productSnap.docs.map((doc) => ({
        id: doc.id,
        name: doc.data().name,
      }));
      setProducts(productList);

      const recipeSnap = await getDocs(
        query(collection(db, "recipes"), where("approved", "==", true))
      );
      const recipeList = recipeSnap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setRecipes(recipeList);
    };

    fetchData();
  }, []);

  const filteredRecipes = recipes.filter((recipe) => {
    const lowerQuery = searchQuery.toLowerCase();
    const titleMatch = (recipe.title || "").toLowerCase().includes(lowerQuery);

    const taggedProductNames = (recipe.productIds || [])
      .map((id) => products.find((p) => p.id === id)?.name || "")
      .join(" ")
      .toLowerCase();

    const productMatch = taggedProductNames.includes(lowerQuery);
    const categoryMatch = (recipe.categories || []).join(" ").toLowerCase().includes(lowerQuery);

    const matchesSearch = titleMatch || productMatch || categoryMatch;
    const matchesFilter = productFilter
      ? recipe.productIds?.includes(productFilter)
      : true;
    const matchesCategory = categoryFilter
      ? (recipe.categories || []).includes(categoryFilter)
      : true;

    return matchesSearch && matchesFilter && matchesCategory;
  });

  const productName = products.find((p) => p.id === productFilter)?.name;

  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow">
        <section className="relative h-28 sm:h-40 lg:h-44 overflow-hidden bg-cream-100">
          {/* Wide screens: the artwork is shown at most 1200px wide (stretched
              wider, a short banner would crop the "Recipes" lettering), with
              a blurred copy filling the sides */}
          <img
            src={recipesHeader}
            alt=""
            aria-hidden="true"
            className="hidden lg:block absolute inset-0 w-full h-full object-cover blur-lg scale-125"
          />
          <img
            src={recipesHeader}
            className="absolute inset-0 w-full h-full object-cover lg:left-1/2 lg:-translate-x-1/2 lg:w-[1200px] lg:max-w-none lg:[mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]"
            alt=""
            loading="eager"
            fetchpriority="high"
            decoding="async"
          />
          {/* The banner artwork already says "Recipes" */}
          <h1 className="sr-only">Recipes</h1>
          <BannerBackLink />
        </section>

        <div className="container-page max-w-5xl py-4 sm:py-6">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-ink-faint pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search recipes or products…"
                className="input pl-11"
              />
            </div>
            <Link to="/submit-recipe" className="btn-primary h-11 w-11 px-0 sm:w-auto sm:px-4" aria-label="Submit a recipe">
              <Plus className="w-5 h-5" />
              <span className="hidden sm:inline">Submit recipe</span>
            </Link>
          </div>

          {/* Category filter */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar mt-3 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
            <button
              type="button"
              onClick={() => setCategoryFilter(null)}
              className={`chip shrink-0 ${!categoryFilter ? "chip-active" : ""}`}
            >
              All
            </button>
            {recipeCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(categoryFilter === cat ? null : cat)}
                className={`chip shrink-0 ${categoryFilter === cat ? "chip-active" : ""}`}
              >
                {cat}
              </button>
            ))}
          </div>

          {productFilter && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-brand-50 border border-brand-100 px-4 py-2.5">
              <span className="text-sm min-w-0">
                Recipes with <span className="font-semibold text-brand-800">{productName || "this product"}</span>
              </span>
              <Link to="/recipes" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-800 shrink-0">
                <X className="w-4 h-4" /> Clear
              </Link>
            </div>
          )}

          {filteredRecipes.length === 0 ? (
            <div className="card p-8 text-center mt-5">
              <EmptyIcon icon={ChefHat} />
              <p className="text-ink-muted">
                {categoryFilter ? `No ${categoryFilter.toLowerCase()} recipes yet.` : "No recipes match your search."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 mt-5">
              {filteredRecipes.map((recipe, recipeIdx) => {
                const cover = cardImageUrl(recipe);
                return (
                  <article
                    key={recipe.id}
                    className="relative card overflow-hidden flex flex-col transition active:scale-[0.99] sm:hover:shadow-lift"
                  >
                    {/* Whole-card link sits underneath the product chips */}
                    <Link to={`/recipes/${recipe.id}`} className="absolute inset-0 z-20" aria-label={recipe.title} />
                    {cover ? (
                      <div className="relative aspect-[16/10] bg-cream-100">
                        <LazyImage
                          src={cover}
                          alt={recipe.title}
                          className="w-full h-full object-cover"
                          priority={recipeIdx < 2}
                        />
                        {recipe.images?.length > 1 && (
                          <span className="absolute bottom-2 right-2 z-10 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-black/55 text-white">
                            +{recipe.images.length - 1} photo{recipe.images.length > 2 ? "s" : ""}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="aspect-[16/10] bg-cream-100 flex items-center justify-center text-ink-faint">
                        <ChefHat className="w-8 h-8" strokeWidth={1.5} />
                      </div>
                    )}
                    <div className="p-4 flex-1 flex flex-col pointer-events-none">
                      {recipe.categories?.length > 0 && (
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-brand-700 mb-1">
                          {recipe.categories.join(" · ")}
                        </div>
                      )}
                      <h2 className="font-semibold text-lg leading-snug">{recipe.title}</h2>
                      {recipe.description && (
                        <p className="text-sm text-ink-muted mt-1 line-clamp-2">{recipe.description}</p>
                      )}
                      {recipe.productIds?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-3">
                          {/* At most 3 product chips (the filtered product first),
                              so cards stay a similar height */}
                          {[...recipe.productIds]
                            .sort((a, b) => (b === productFilter) - (a === productFilter))
                            .slice(0, 3)
                            .map((id) => {
                            const product = products.find((p) => p.id === id);
                            return (
                              <Link
                                key={id}
                                to={`/products/${id}`}
                                state={{ fromRecipe: `/recipes/${recipe.id}` }}
                                className="relative z-30 pointer-events-auto max-w-full truncate text-xs font-medium px-2.5 py-1 rounded-full bg-cream-100 text-ink hover:bg-brand-50 hover:text-brand-800 transition"
                                title={product?.name}
                              >
                                {product?.name || "View product"}
                              </Link>
                            );
                          })}
                          {recipe.productIds.length > 3 && (
                            <span className="text-xs font-medium px-1.5 py-1 text-ink-faint">
                              +{recipe.productIds.length - 3} more
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Full-width, edge to edge like the banner at the top */}
        <section className="relative h-28 sm:h-44 lg:h-52 mt-4 sm:mt-6 -mb-16 overflow-hidden bg-cream-100">
          <img
            src={recipesFooter}
            className="absolute inset-0 w-full h-full object-cover"
            alt=""
            loading="lazy"
            decoding="async"
          />
        </section>
      </main>
      <Footer />
    </div>
  );
}
