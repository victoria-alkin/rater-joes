// Approved products (id, name, category, thumbnail), loaded once per visit and
// shared by the navbar search and the product-tagging suggestions.
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "./firebase";
import { productCategories } from "./categories";
import { cardImageUrl } from "./utils/cardImage";

/** Lowercase, drop apostrophes, collapse everything else to single spaces. */
export const norm = (s) => (s || "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();

let productsPromise = null;

/** Forget the cached list (after a product is added, edited or deleted). */
export function refreshProducts() {
  productsPromise = null;
}

export function loadProducts() {
  if (!productsPromise) {
    productsPromise = getDocs(query(collection(db, "products"), where("approved", "==", true)))
      .then((snap) =>
        snap.docs
          .map((d) => {
            const p = d.data();
            return {
              id: d.id,
              name: p.name,
              category: p.category,
              categories: productCategories(p),
              thumb: cardImageUrl(p),
            };
          })
          .filter((p) => p.name)
          .map((p) => ({ ...p, words: norm(p.name).split(" ") }))
      )
      .catch((err) => {
        console.error("Failed to load products:", err);
        productsPromise = null; // try again next time
        return [];
      });
  }
  return productsPromise;
}
