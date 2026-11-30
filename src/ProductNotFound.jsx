import { Link, useParams, useLocation } from "react-router-dom";
import EmptyIcon from "./EmptyIcon";
import { ChevronLeft, SearchX } from "lucide-react";
import Navbar from "./Navbar";
import Footer from "./Footer";

export default function ProductNotFound() {
  const { id } = useParams();
  const location = useLocation();
  const fromRecipe = location.state?.fromRecipe;

  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow max-w-4xl mx-auto px-4 py-10 text-center">
        <div className="bg-white rounded-lg shadow-lg p-8 max-w-2xl mx-auto">
          <EmptyIcon icon={SearchX} className="w-14 h-14 mb-4" />
          <h1 className="text-3xl font-bold mb-4 text-gray-800">Product Not Found</h1>
          <p className="text-lg text-gray-600 mb-6">
            This product may have been deleted or is no longer available.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            {fromRecipe && (
              <Link
                to={fromRecipe}
                className="btn-primary h-12 px-6"
              >
                <ChevronLeft className="w-4 h-4" /> Return to Recipe
              </Link>
            )}
            <Link
              to="/"
              className="btn-primary h-12 px-6"
            >
              Keep Browsing
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
} 