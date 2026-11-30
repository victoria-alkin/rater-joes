import { useEffect, useState } from 'react';
import EmptyIcon from "./EmptyIcon";
import { db } from './firebase';
import { collection, getDocs, query, where, Timestamp, documentId } from 'firebase/firestore';
import Navbar from './Navbar';
import Footer from './Footer';
import { Link } from 'react-router-dom';
import { Flame, Star, BookOpen, ChevronRight } from "lucide-react";

function get14DaysAgo() {
  const now = new Date();
  now.setDate(now.getDate() - 14);
  return Timestamp.fromDate(now);
}

export default function TrendingPage() {
  const [trendingProducts, setTrendingProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchTrending() {
      setLoading(true);
      const since = get14DaysAgo();

      let reviewsSnap;
      try {
        const reviewsQ = query(
          collection(db, 'reviews'),
          where('createdAt', '>=', since),
          where('rating', '>=', 4)
        );
        reviewsSnap = await getDocs(reviewsQ);
      } catch (e) {
        console.error('Failed to fetch reviews:', e);
        setLoading(false);
        return;
      }
      const reviewCounts = {};
      reviewsSnap.forEach(doc => {
        const data = doc.data();
        if (data.productId) {
          reviewCounts[data.productId] = (reviewCounts[data.productId] || 0) + 1;
        }
      });

      let recipesSnap;
      try {
        const recipesQ = query(
          collection(db, 'recipes'),
          where('createdAt', '>=', since),
          where('approved', '==', true)
        );
        recipesSnap = await getDocs(recipesQ);
      } catch (e) {
        console.error('Failed to fetch recipes:', e);
        setLoading(false);
        return;
      }
      const recipeCounts = {};
      recipesSnap.forEach(doc => {
        const data = doc.data();
        if (Array.isArray(data.productIds)) {
          data.productIds.forEach(pid => {
            recipeCounts[pid] = (recipeCounts[pid] || 0) + 1;
          });
        }
      });

      const productScores = {};
      const allProductIds = Array.from(new Set([
        ...Object.keys(reviewCounts),
        ...Object.keys(recipeCounts)
      ]));
      allProductIds.forEach(pid => {
        productScores[pid] = (reviewCounts[pid] || 0) * 2 + (recipeCounts[pid] || 0);
      });

      const productDetails = [];
      for (let i = 0; i < allProductIds.length; i += 30) {
        const chunk = allProductIds.slice(i, i + 30);
        const snap = await getDocs(
          query(collection(db, 'products'), where(documentId(), 'in', chunk))
        );
        snap.forEach(d => {
          productDetails.push({
            id: d.id,
            ...d.data(),
            score: productScores[d.id],
            reviewCount: reviewCounts[d.id] || 0,
            recipeCount: recipeCounts[d.id] || 0,
          });
        });
      }
      const trending = productDetails.sort((a, b) => b.score - a.score).slice(0, 12);
      setTrendingProducts(trending);
      setLoading(false);
    }
    fetchTrending();
  }, []);

  const medal = ['bg-amber-400 text-amber-950', 'bg-stone-300 text-stone-800', 'bg-orange-300 text-orange-950'];

  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow container-page max-w-3xl py-6 sm:py-10">
        <div className="flex items-center gap-3 mb-1">
          <span className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <Flame className="w-6 h-6" />
          </span>
          <h1 className="page-title">Trending</h1>
        </div>
        <p className="text-ink-muted mb-5 sm:mb-8">
          Products getting the most love in the last 14 days.
        </p>

        {loading ? (
          <ul className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <li key={i} className="card p-3 flex items-center gap-3">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-cream-100 animate-pulse" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-2/3 rounded bg-cream-200 animate-pulse" />
                  <div className="h-3 w-1/3 rounded bg-cream-100 animate-pulse" />
                </div>
              </li>
            ))}
          </ul>
        ) : trendingProducts.length === 0 ? (
          <div className="card p-8 text-center">
            <EmptyIcon icon={Flame} />
            <p className="text-ink-muted">No trending products found for the last 14 days.</p>
          </div>
        ) : (
          <ol className="space-y-3">
            {trendingProducts.map((product, idx) => (
              <li key={product.id}>
                <Link
                  to={`/products/${product.id}`}
                  className="card p-3 flex items-center gap-3 sm:gap-4 active:scale-[0.99] transition sm:hover:shadow-lift"
                >
                  <div className="relative shrink-0">
                    <img
                      src={product.thumbnailUrls?.[0] || product.images?.[0] || product.image || ''}
                      alt=""
                      loading={idx < 4 ? 'eager' : 'lazy'}
                      className="w-16 h-16 sm:w-20 sm:h-20 object-cover rounded-xl bg-cream-100"
                    />
                    <span
                      className={`absolute -top-2 -left-2 w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center ring-2 ring-white ${
                        medal[idx] || 'bg-brand-800 text-white'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold leading-snug line-clamp-2">{product.name}</div>
                    <div className="text-xs text-ink-faint mt-0.5">{product.category}</div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
                      {product.reviewCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          {product.reviewCount} high review{product.reviewCount === 1 ? '' : 's'}
                        </span>
                      )}
                      {product.recipeCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-50 text-green-800">
                          <BookOpen className="w-3 h-3" />
                          {product.recipeCount} new recipe{product.recipeCount === 1 ? '' : 's'}
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-ink-faint shrink-0" />
                </Link>
              </li>
            ))}
          </ol>
        )}
      </main>
      <Footer />
    </div>
  );
}
