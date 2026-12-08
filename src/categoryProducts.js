// Approved products listed in a category: either as their main `category` or
// in their `categories` list (products that belong in more than one aisle).
// Two simple queries merged, so no extra Firestore index is needed.
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "./firebase";

export async function fetchCategoryProducts(category) {
  const products = collection(db, "products");
  const [main, also] = await Promise.all([
    getDocs(query(products, where("category", "==", category), where("approved", "==", true))),
    getDocs(query(products, where("categories", "array-contains", category))),
  ]);
  const byId = new Map();
  for (const d of [...main.docs, ...also.docs]) {
    const p = { id: d.id, ...d.data() };
    if (p.approved === true && !byId.has(p.id)) byId.set(p.id, p);
  }
  return [...byId.values()];
}
