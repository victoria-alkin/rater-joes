import { Link } from "react-router-dom";
import { ChefHat } from "lucide-react";
import Navbar from "./Navbar";
import Footer from "./Footer";
import SubmitRecipeForm from "./SubmitRecipeForm";
import EmptyIcon from "./EmptyIcon";
import { useAuth } from "./AuthContext";

export default function SubmitRecipePage() {
  const { user, authReady } = useAuth();

  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow w-full max-w-3xl mx-auto p-4 sm:p-6">
        {!authReady ? (
          <div className="py-24 flex justify-center" role="status" aria-label="Loading">
            <div className="w-8 h-8 rounded-full border-[3px] border-brand-100 border-t-brand-800 animate-spin" />
          </div>
        ) : user ? (
          <SubmitRecipeForm />
        ) : (
          <div className="card p-8 text-center max-w-md mx-auto mt-6">
            <EmptyIcon icon={ChefHat} />
            <h1 className="font-display text-2xl font-semibold mb-2">Share a recipe</h1>
            <p className="text-ink-muted mb-6">
              Log in or create a free account to share your favorite Trader Joe's recipes.
            </p>
            <Link to="/login" className="btn-primary h-11 px-6">
              Log in to share a recipe
            </Link>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
