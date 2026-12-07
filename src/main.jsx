import React, { Suspense, lazy } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route } from "react-router-dom";
import './index.css'
import { AuthProvider } from "./AuthContext";
import { HelmetProvider } from "react-helmet-async";
import { FeedbackHost } from "./feedback";

// Lazy load all major route components
const App = lazy(() => import('./App.jsx'));
const AuthForm = lazy(() => import('./AuthForm.jsx'));
const AddItemForm = lazy(() => import('./AddItemForm'));
const ProductPage = lazy(() => import('./ProductPage'));
const Contact = lazy(() => import('./Contact'));
const PendingProducts = lazy(() => import('./PendingProducts.jsx'));
const ChatBoard = lazy(() => import('./ChatBoard.jsx'));
const Seasonal = lazy(() => import('./Seasonal.jsx'));
const PendingReviewImages = lazy(() => import('./PendingReviewImages.jsx'));
const CategoryPage = lazy(() => import('./CategoryPage'));
const AllCategoriesPage = lazy(() => import('./AllCategoriesPage'));
const SubmitRecipePage = lazy(() => import('./SubmitRecipePage'));
const RecipesPage = lazy(() => import('./RecipesPage'));
const PendingRecipes = lazy(() => import('./PendingRecipes'));
const RecipeDetailPage = lazy(() => import('./RecipeDetailPage'));
const EditRecipeForm = lazy(() => import('./EditRecipeForm.jsx'));
const NewArrivals = lazy(() => import('./NewArrivals.jsx'));
const ProductNotFound = lazy(() => import('./ProductNotFound.jsx'));
const EditProductPage = lazy(() => import('./EditProductPage.jsx'));
const MyListsPage = lazy(() => import('./MyListPage.jsx'));
const TrendingPage = lazy(() => import('./TrendingPage.jsx'));
const AuthActionPage = lazy(() => import('./AuthActionPage.jsx'));
const RecentlyDeleted = lazy(() => import('./RecentlyDeleted.jsx'));

function Loader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center" role="status" aria-label="Loading">
      <div className="w-8 h-8 rounded-full border-[3px] border-brand-100 border-t-brand-800 animate-spin" />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HelmetProvider>
      <AuthProvider>
        <BrowserRouter>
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
            </Routes>
          </Suspense>
          <FeedbackHost />
        </BrowserRouter>
      </AuthProvider>
    </HelmetProvider>
  </React.StrictMode>
)
