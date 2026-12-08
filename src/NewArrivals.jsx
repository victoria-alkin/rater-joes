import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Sparkles, Plus } from "lucide-react";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "./firebase";
import Navbar from "./Navbar";
import Footer from "./Footer";
import PageBanner from "./PageBanner";
import ProductGrid from "./ProductGrid";
import EmptyIcon from "./EmptyIcon";
import GroupedProducts, { SortToggle, groupByCategory } from "./GroupedProducts";
import newArrivalsHeader from "./assets/new-arrivals-banner.webp";

// Products marked "New" stay here for 6 months after they're added (newUntil)
export default function NewArrivals() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState("category");

  useEffect(() => {
    const fetchNewArrivals = async () => {
      setLoading(true);
      const now = new Date().toISOString();
      const q = query(
        collection(db, "products"),
        where("approved", "==", true),
        where("newUntil", ">", now)
      );
      const snapshot = await getDocs(q);
      const productList = snapshot.docs
        .map((doc) => ({ id: doc.id, ...doc.data() }))
        .filter((p) => !p.rejected);
      setProducts(productList);
      setLoading(false);
    };
    fetchNewArrivals();
  }, []);

  const categoryCount = groupByCategory(products).length;

  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow">
        <PageBanner
          image={newArrivalsHeader}
          title="New arrivals"
          subtitle="The latest products added to Rater Joe's"
          objectPosition="center"
          showTitle={false}
          // Very wide artwork: short on phones so "NEW ARRIVALS" isn't cropped off the sides
          height="h-20 sm:h-32 lg:h-40 xl:h-44"
        />

        {/* Intro + sort */}
        <div className="container-page pt-4 sm:pt-6">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold leading-tight flex items-center gap-2">
                <Sparkles className="w-6 h-6 text-brand-700" /> New at Trader Joe's
              </h2>
              <p className="text-sm sm:text-base text-ink-muted mt-1">
                Products that just hit the shelves
                {!loading && products.length > 0 && (
                  <>
                    {" "}
                    · {products.length} product{products.length === 1 ? "" : "s"}
                    {categoryCount > 1 && ` in ${categoryCount} categories`}
                  </>
                )}
              </p>
            </div>
            {!loading && products.length > 1 && <SortToggle value={sort} onChange={setSort} />}
          </div>
        </div>

        {loading ? (
          <div className="container-page pt-4 sm:pt-6 pb-6">
            <ProductGrid products={[]} loading />
          </div>
        ) : !products.length ? (
          <div className="container-page pt-4 sm:pt-6 pb-6">
            <div className="card p-8 sm:p-10 text-center max-w-lg mx-auto">
              <EmptyIcon icon={Sparkles} />
              <h2 className="font-display text-xl font-semibold">No new arrivals right now</h2>
              <p className="text-ink-muted mt-1 mb-5">
                Spotted something new at Trader Joe's? Add it so others can rate it.
              </p>
              <Link to="/add-item" className="btn-primary h-11 px-5">
                <Plus className="w-4 h-4" /> Add a product
              </Link>
            </div>
          </div>
        ) : (
          <GroupedProducts products={products} sort={sort} idPrefix="new" />
        )}
      </main>
      <Footer />
    </div>
  );
}
