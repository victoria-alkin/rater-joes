import { useEffect, useState } from 'react';
import EmptyIcon from "./EmptyIcon";
import { db } from './firebase';
import {
  collection,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  Timestamp,
  documentId,
} from 'firebase/firestore';
import Navbar from './Navbar';
import Footer from './Footer';
import { Link } from 'react-router-dom';
import BackLink from './BackLink';
import { Flame, Star, BookOpen, ChevronRight, Trophy } from "lucide-react";
import { cardImageUrl } from "./utils/cardImage";

const WINDOW_DAYS = 14;
// If fewer than this many products are trending, add all-time favorites below
const MIN_TRENDING = 6;
const FAVORITES_COUNT = 8;

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return Timestamp.fromDate(d);
}

async function fetchTrending() {
  const since = daysAgo(WINDOW_DAYS);

  const reviewsSnap = await getDocs(
    query(collection(db, 'reviews'), where('createdAt', '>=', since), where('rating', '>=', 4))
  );
  const reviewCounts = {};
  reviewsSnap.forEach((d) => {
    const pid = d.data().productId;
    if (pid) reviewCounts[pid] = (reviewCounts[pid] || 0) + 1;
  });

  const recipesSnap = await getDocs(
    query(collection(db, 'recipes'), where('createdAt', '>=', since), where('approved', '==', true))
  );
  const recipeCounts = {};
  recipesSnap.forEach((d) => {
    (d.data().productIds || []).forEach((pid) => {
      recipeCounts[pid] = (recipeCounts[pid] || 0) + 1;
    });
  });

  const ids = Array.from(new Set([...Object.keys(reviewCounts), ...Object.keys(recipeCounts)]));
  const products = [];
  for (let i = 0; i < ids.length; i += 30) {
    const snap = await getDocs(
      query(collection(db, 'products'), where(documentId(), 'in', ids.slice(i, i + 30)))
    );
    snap.forEach((d) => {
      const data = d.data();
      if (data.approved !== true) return; // skip products still pending review
      products.push({
        id: d.id,
        ...data,
        score: (reviewCounts[d.id] || 0) * 2 + (recipeCounts[d.id] || 0),
        recentReviews: reviewCounts[d.id] || 0,
        recentRecipes: recipeCounts[d.id] || 0,
      });
    });
  }
  return products.sort((a, b) => b.score - a.score).slice(0, 12);
}

async function fetchFavorites(excludeIds) {
  // Single-field sort, so no composite index is needed; filter the rest here.
  const snap = await getDocs(
    query(collection(db, 'products'), orderBy('avgRating', 'desc'), limit(60))
  );
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((p) => p.approved === true && p.reviewCount > 0 && !excludeIds.has(p.id))
    .sort((a, b) => b.avgRating - a.avgRating || b.reviewCount - a.reviewCount)
    .slice(0, FAVORITES_COUNT);
}

const medal = ['bg-amber-400 text-amber-950', 'bg-stone-300 text-stone-800', 'bg-orange-300 text-orange-950'];

function ProductRow({ product, rank, eager, children }) {
  return (
    <li>
      <Link
        to={`/products/${product.id}`}
        className="card h-full p-3 flex items-center gap-3 sm:gap-4 active:scale-[0.99] transition sm:hover:shadow-lift"
      >
        <div className="relative shrink-0">
          <img
            src={cardImageUrl(product) || ''}
            alt=""
            loading={eager ? 'eager' : 'lazy'}
            className="w-16 h-16 sm:w-20 sm:h-20 object-cover rounded-xl bg-cream-100"
          />
          {rank != null && (
            <span
              className={`absolute -top-2 -left-2 w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center ring-2 ring-white ${
                medal[rank] || 'bg-brand-800 text-white'
              }`}
            >
              {rank + 1}
            </span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold leading-snug line-clamp-2">{product.name}</div>
          <div className="text-xs text-ink-faint mt-0.5">{product.category}</div>
          <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">{children}</div>
        </div>
        <ChevronRight className="w-5 h-5 text-ink-faint shrink-0" />
      </Link>
    </li>
  );
}

export default function TrendingPage() {
  const [trending, setTrending] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const t = await fetchTrending();
        let f = [];
        if (t.length < MIN_TRENDING) {
          f = await fetchFavorites(new Set(t.map((p) => p.id)));
        }
        if (!cancelled) {
          setTrending(t);
          setFavorites(f);
        }
      } catch (e) {
        console.error('Failed to load trending:', e);
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow container-page max-w-3xl lg:max-w-6xl pt-3 sm:pt-6 pb-6 sm:pb-10">
        <BackLink className="mb-3 sm:mb-4" />
        <div className="flex items-center gap-3 mb-1">
          <span className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <Flame className="w-6 h-6" />
          </span>
          <h1 className="page-title">Trending</h1>
        </div>
        <p className="text-ink-muted mb-5 sm:mb-8">
          Products getting the most love in the last {WINDOW_DAYS} days.
        </p>

        {loading ? (
          <ul className="grid lg:grid-cols-2 gap-3">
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
        ) : error ? (
          <div className="card p-8 text-center">
            <EmptyIcon icon={Flame} />
            <p className="text-ink-muted">Couldn't load trending products. Please refresh to try again.</p>
          </div>
        ) : (
          <>
            {trending.length > 0 ? (
              <ol className="grid lg:grid-cols-2 gap-3">
                {trending.map((product, idx) => (
                  <ProductRow key={product.id} product={product} rank={idx} eager={idx < 4}>
                    {product.recentReviews > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        {product.recentReviews} new 4+ star review{product.recentReviews === 1 ? '' : 's'}
                      </span>
                    )}
                    {product.recentRecipes > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-50 text-green-800">
                        <BookOpen className="w-3 h-3" />
                        {product.recentRecipes} new recipe{product.recentRecipes === 1 ? '' : 's'}
                      </span>
                    )}
                  </ProductRow>
                ))}
              </ol>
            ) : (
              <div className="card p-6 text-center">
                <p className="text-ink-muted">Nothing new is trending this week.</p>
              </div>
            )}

            {favorites.length > 0 && (
              <section className="mt-10">
                <div className="flex items-center gap-2 mb-1">
                  <Trophy className="w-5 h-5 text-amber-600" />
                  <h2 className="section-title">All-time favorites</h2>
                </div>
                <p className="text-sm text-ink-muted mb-4">The community's highest-rated products.</p>
                <ul className="grid lg:grid-cols-2 gap-3">
                  {favorites.map((product, idx) => (
                    <ProductRow key={product.id} product={product} eager={trending.length + idx < 4}>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        {Number(product.avgRating).toFixed(1)}
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-cream-100 text-ink-muted">
                        {product.reviewCount} review{product.reviewCount === 1 ? '' : 's'}
                      </span>
                    </ProductRow>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
