const categories = ["Desserts", "Frozen Foods", "Snacks", "Ready-to-eat", "Dairy", "Cheeses", "Bakery", "Beverages", "Sauces, Dips, and Spreads", "Deli", "Meat and Seafood", "Produce", "Pantry", "Seasonings", "Plants and Flowers", "Wines and Liquors", "Skincare and Beauty", "Other"];

export default categories;
/**
 * Every category a product is listed in. `category` is the main one (shown on
 * cards and used for grouping); `categories` (when present) is the main one
 * first, plus any extra categories the product also appears in.
 */
export function productCategories(p) {
  if (!p) return [];
  const list = Array.isArray(p.categories) && p.categories.length ? p.categories : [p.category];
  return [...new Set([p.category, ...list].filter(Boolean))];
}
