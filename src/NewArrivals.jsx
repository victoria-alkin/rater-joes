import { useState, useEffect } from "react";
import { Sparkles } from "lucide-react";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "./firebase";
import Navbar from "./Navbar";
import Footer from "./Footer";
import PageBanner from "./PageBanner";
import ProductGrid from "./ProductGrid";
import newArrivalsHeader from "./assets/category-banners/newarrivals.webp";

export default function NewArrivals() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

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
      const productList = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      setProducts(productList);
      setLoading(false);
    };
    fetchNewArrivals();
  }, []);

  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow">
        <PageBanner
          image={newArrivalsHeader}
          title="New arrivals"
          subtitle="The latest products added to Rater Joe's"
          objectPosition="center 40%"
          showTitle={false}
        />
        <div className="container-page py-5 sm:py-8">
          <ProductGrid
            products={products}
            loading={loading}
            emptyIcon={Sparkles}
            emptyText="No new arrivals at the moment."
          />
        </div>
      </main>
      <Footer />
    </div>
  );
}
