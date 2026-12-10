import React, { Suspense } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import lazyWithReload from "./lazyWithReload";
import ErrorBoundary from "./ErrorBoundary";
import RouteTitle from "./RouteTitle";
import ScrollToTop from "./ScrollToTop";
import { NavTracker } from "./navHistory";
import './index.css'
import { AuthProvider } from "./AuthContext";
import { HelmetProvider } from "react-helmet-async";
import { FeedbackHost } from "./feedback";

// Lazy load all major route components (reloads once if a deploy renamed the files)
const App = lazyWithReload(() => import('./App.jsx'));
const AuthForm = lazyWithReload(() => import('./AuthForm.jsx'));
const AddItemForm = lazyWithReload(() => import('./AddItemForm'));
const ProductPage = lazyWithReload(() => import('./ProductPage'));
const Contact = lazyWithReload(() => import('./Contact'));
const PendingProducts = lazyWithReload(() => import('./PendingProducts.jsx'));
const ChatBoard = lazyWithReload(() => import('./ChatBoard.jsx'));
const Seasonal = lazyWithReload(() => import('./Seasonal.jsx'));
const PendingReviewImages = lazyWithReload(() => import('./PendingReviewImages.jsx'));
const CategoryPage = lazyWithReload(() => import('./CategoryPage'));
const AllCategoriesPage = lazyWithReload(() => import('./AllCategoriesPage'));
const SubmitRecipePage = lazyWithReload(() => import('./SubmitRecipePage'));
const RecipesPage = lazyWithReload(() => import('./RecipesPage'));
const PendingRecipes = lazyWithReload(() => import('./PendingRecipes'));
const RecipeDetailPage = lazyWithReload(() => import('./RecipeDetailPage'));
const EditRecipeForm = lazyWithReload(() => import('./EditRecipeForm.jsx'));
const NewArrivals = lazyWithReload(() => import('./NewArrivals.jsx'));
const ProductNotFound = lazyWithReload(() => import('./ProductNotFound.jsx'));
const EditProductPage = lazyWithReload(() => import('./EditProductPage.jsx'));
const MyListsPage = lazyWithReload(() => import('./MyListPage.jsx'));
const TrendingPage = lazyWithReload(() => import('./TrendingPage.jsx'));
const AuthActionPage = lazyWithReload(() => import('./AuthActionPage.jsx'));
const RecentlyDeleted = lazyWithReload(() => import('./RecentlyDeleted.jsx'));
const AdminMessages = lazyWithReload(() => import('./AdminMessages.jsx'));
const AdminActivity = lazyWithReload(() => import('./AdminActivity.jsx'));
const NotFound = lazyWithReload(() => import('./NotFound.jsx'));

function Loader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center" role="status" aria-label="Loading">
      <div className="w-8 h-8 rounded-full border-[3px] border-brand-100 border-t-brand-800 animate-spin" />
    </div>
  );
}

// Resets the error screen when the visitor navigates elsewhere
function RouteErrorBoundary({ children }) {
  const { pathname } = useLocation();
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HelmetProvider>
      <AuthProvider>
        <BrowserRouter>
          <RouteTitle />
          <NavTracker />
          <ScrollToTop />
          <RouteErrorBoundary>
          <Suspense fallback={<Loader />}>
            <Routes>
              <Route path="/" element={<App />} />
              <Route path="/login" element={<AuthForm />} />
              <Route path="/add-item" element={<AddItemForm />} />
              <Route path="/products/:id" element={<ProductPage />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/pending-products" element={<PendingProducts />} />
              <Route path="/chat" element={<ChatBoard />} />
              <Route path="/seasonal" element={<Seasonal />} />
              <Route path="/new-arrivals" element={<NewArrivals />} />
              <Route path="/pending-review-images" element={<PendingReviewImages />} />
              <Route path="/category/:categoryName" element={<CategoryPage />} />
              <Route path="/categories" element={<AllCategoriesPage />} />
              <Route path="/submit-recipe" element={<SubmitRecipePage />} />
              <Route path="/recipes" element={<RecipesPage />} />
              <Route path="/pending-recipes" element={<PendingRecipes />} />
              <Route path="/recipes/:id" element={<RecipeDetailPage />} />
              <Route path="/edit-recipe/:id" element={<EditRecipeForm />} />
              <Route path="/products/:id/not-found" element={<ProductNotFound />} />
              <Route path="/edit-product/:id" element={<EditProductPage />} />
              <Route path="/my-lists" element={<MyListsPage />} />
              <Route path="/trending" element={<TrendingPage />} />
              <Route path="/auth/action" element={<AuthActionPage />} />
              <Route path="/admin/deleted" element={<RecentlyDeleted />} />
              <Route path="/admin/messages" element={<AdminMessages />} />
              <Route path="/admin/activity" element={<AdminActivity />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          </RouteErrorBoundary>
          <FeedbackHost />
        </BrowserRouter>
      </AuthProvider>
    </HelmetProvider>
  </React.StrictMode>
)
