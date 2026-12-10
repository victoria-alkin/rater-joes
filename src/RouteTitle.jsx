// Browser tab title for every page: "Page · Rater Joe's" (home: "Rater Joe's").
// Pages with their own <Helmet><title> (product, recipe, category) override
// this while they're shown; leaving them falls back to the title here, so a
// product's name no longer sticks to the tab after moving to another page.
import { Helmet } from "react-helmet-async";
import { useLocation } from "react-router-dom";

const TITLES = {
  "/categories": "Categories",
  "/new-arrivals": "New Arrivals",
  "/seasonal": "Seasonal",
  "/trending": "Trending",
  "/recipes": "Recipes",
  "/chat": "Chat",
  "/add-item": "Add a product",
  "/submit-recipe": "Submit a recipe",
  "/my-lists": "My lists",
  "/login": "Log in",
  "/contact": "Contact",
  "/auth/action": "Account",
  "/admin/activity": "New on the site",
  "/pending-products": "Suggested edits",
  "/pending-recipes": "Pending recipes",
  "/pending-review-images": "Pending review photos",
  "/admin/deleted": "Recently deleted",
  "/admin/messages": "Messages",
};

function titleFor(pathname) {
  if (TITLES[pathname]) return TITLES[pathname];
  if (pathname.startsWith("/category/")) return "Categories";
  if (pathname.endsWith("/not-found")) return "Product not found";
  if (pathname.startsWith("/products/")) return "Product";
  if (pathname.startsWith("/recipes/")) return "Recipe";
  if (pathname.startsWith("/edit-product/")) return "Edit product";
  if (pathname.startsWith("/edit-recipe/")) return "Edit recipe";
  if (pathname === "/") return null; // home: just "Rater Joe's"
  return "Page not found";
}

export default function RouteTitle() {
  const { pathname } = useLocation();
  const title = titleFor(pathname);
  const base = { titleTemplate: "%s · Rater Joe's", defaultTitle: "Rater Joe's" };
  return title ? (
    <Helmet {...base}>
      <title>{title}</title>
    </Helmet>
  ) : (
    <Helmet {...base} />
  );
}
