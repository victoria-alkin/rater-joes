import { useEffect, useState } from 'react';
import EmptyIcon from "./EmptyIcon";
import { useAuth } from './AuthContext';
import { getSavedProductIds, getSavedRecipeIds } from './utils/savedListUtils';
import { db } from './firebase';
import { doc, getDoc } from 'firebase/firestore';
import Navbar from './Navbar';
import Footer from './Footer';
import { Link, useSearchParams } from 'react-router-dom';
import { Heart, ChevronRight, BookOpen, ChefHat, ShoppingBasket } from "lucide-react";

export default function MyListsPage() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  // Tab comes from the address (/my-lists?tab=recipes), so the profile menu's
  // "My saved recipes" link opens the right one, even from this page
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') === 'recipes' ? 'recipes' : 'products';
  const setTab = (t) => setSearchParams(t === 'recipes' ? { tab: 'recipes' } : {}, { replace: true });

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    (async () => {
      // Fetch saved product IDs
      const productIds = await getSavedProductIds(user.uid);
      // Fetch product details
      const productDetails = await Promise.all(
        productIds.map(async (id) => {
          const snap = await getDoc(doc(db, 'products', id));
          return snap.exists() ? { id, ...snap.data() } : null;
        })
      );
      setProducts(productDetails.filter(Boolean));

      // Fetch saved recipe IDs
      const recipeIds = await getSavedRecipeIds(user.uid);
      // Fetch recipe details
      const recipeDetails = await Promise.all(
        recipeIds.map(async (id) => {
          const snap = await getDoc(doc(db, 'recipes', id));
          return snap.exists() ? { id, ...snap.data() } : null;
        })
      );
      setRecipes(recipeDetails.filter(Boolean));
      setLoading(false);
    })();
  }, [user]);

  if (!user) {
    return (
      <div className="page">
        <Navbar />
        <main className="flex-grow container-page max-w-md py-16 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-brand-50 text-brand-800 flex items-center justify-center mb-4">
            <Heart className="w-7 h-7" />
          </div>
          <h1 className="page-title mb-2">My saved items</h1>
          <p className="text-ink-muted mb-6">Log in to see the products and recipes you've saved.</p>
          <Link to="/login" className="btn-primary h-11 px-6">Log in</Link>
        </main>
        <Footer />
      </div>
    );
  }

  const list = tab === "products" ? products : recipes;

  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow container-page max-w-3xl py-6 sm:py-10">
        <h1 className="page-title mb-4">My saved items</h1>

        <div className="inline-flex p-1 rounded-full bg-cream-100 border border-cream-200 mb-5" role="tablist">
          {[
            { id: "products", label: "Products", count: products.length },
            { id: "recipes", label: "Recipes", count: recipes.length },
          ].map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`h-9 px-4 rounded-full text-sm font-semibold transition ${
                tab === t.id ? "bg-white shadow-sm text-ink" : "text-ink-muted"
              }`}
            >
              {t.label}
              {!loading && <span className="ml-1.5 text-ink-faint font-medium">{t.count}</span>}
            </button>
          ))}
        </div>

        {loading ? (
          <ul className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <li key={i} className="card p-3 flex items-center gap-3">
                <div className="w-16 h-16 rounded-xl bg-cream-100 animate-pulse" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-2/3 rounded bg-cream-200 animate-pulse" />
                  <div className="h-3 w-1/3 rounded bg-cream-100 animate-pulse" />
                </div>
              </li>
            ))}
          </ul>
        ) : list.length === 0 ? (
          <div className="card p-8 text-center">
            <EmptyIcon icon={tab === "products" ? Heart : BookOpen} />
            <p className="text-ink-muted mb-4">
              {tab === "products"
                ? "No saved products yet. Tap Save on any product to keep it here."
                : "No saved recipes yet. Find something delicious to save!"}
            </p>
            <Link to={tab === "products" ? "/categories" : "/recipes"} className="btn-primary">
              {tab === "products" ? "Browse products" : "Browse recipes"}
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {list.map((item) => {
              const isProduct = tab === "products";
              const img = isProduct
                ? item.thumbnailUrls?.[0] || item.images?.[0] || item.image
                : item.thumbnailUrls?.[0] || item.images?.[0];
              return (
                <li key={item.id}>
                  <Link
                    to={isProduct ? `/products/${item.id}` : `/recipes/${item.id}`}
                    className="card p-3 flex items-center gap-3 active:scale-[0.99] transition sm:hover:shadow-lift"
                  >
                    {img ? (
                      <img src={img} alt="" loading="lazy" className="w-16 h-16 object-cover rounded-xl bg-cream-100 shrink-0" />
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-cream-100 flex items-center justify-center text-ink-faint shrink-0">
                        {isProduct ? <ShoppingBasket className="w-6 h-6" /> : <ChefHat className="w-6 h-6" />}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold leading-snug line-clamp-2">{isProduct ? item.name : item.title}</div>
                      <div className="text-xs text-ink-faint mt-0.5 line-clamp-1">
                        {isProduct ? item.category : item.description}
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-ink-faint shrink-0" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
      <Footer />
    </div>
  );
}
