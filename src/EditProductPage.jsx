import { useState, useEffect } from "react";
import { useParams, useNavigate, useLocation, Link } from "react-router-dom";
import { previousPath } from "./navHistory";
import { CheckCircle2, ChevronLeft, Home } from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "./firebase";
import { useAuth } from "./AuthContext";
import EditProductForm from "./EditProductForm";
import Navbar from "./Navbar";
import Footer from "./Footer";

export default function EditProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const docRef = doc(db, "products", id);
        const docSnap = await getDoc(docRef);
        
        if (docSnap.exists()) {
          setProduct({ id: docSnap.id, ...docSnap.data() });
        } else {
          // Product doesn't exist, redirect to not found page
          navigate(`/products/${id}/not-found`);
          return;
        }
      } catch (error) {
        console.error("Error fetching product:", error);
        navigate(`/products/${id}/not-found`);
        return;
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();
  }, [id, navigate]);

  const handleSave = async (message) => {
    setSuccessMessage(message);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  // Return to the product page. If that's where they came from, step back to
  // it, so the edit form isn't left in the history (Back on the product page
  // would otherwise open the edit form again).
  const location = useLocation();
  const backToProduct = (e) => {
    e?.preventDefault();
    const from = previousPath(location) || "";
    if (from.split(/[?#]/)[0] === `/products/${id}` && window.history.state?.idx > 0) navigate(-1);
    else navigate(`/products/${id}`, { replace: true });
  };
  const handleCancel = () => backToProduct();

  if (loading) {
    return (
      <div className="page">
        <Navbar />
        <main className="flex-grow flex items-center justify-center">
          <div className="text-center">
            <div className="w-8 h-8 rounded-full border-[3px] border-brand-100 border-t-brand-800 animate-spin mx-auto mb-4" />
            <p className="text-lg font-semibold">Loading product...</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!product) {
    return null;
  }

  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow max-w-4xl mx-auto px-4 py-10">
        <div className="bg-white rounded-lg shadow-lg p-6">
          {!successMessage && <h1 className="text-2xl font-bold mb-6">Edit Product: {product.name}</h1>}
          {successMessage ? (
            // Sent: say what happens next and offer a way onward
            <div className="text-center py-4">
              <span className="w-14 h-14 rounded-full bg-green-50 text-green-700 flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-8 h-8" />
              </span>
              <h2 className="font-display text-2xl font-semibold">Thanks! Your edit was sent</h2>
              <p className="text-ink-muted mt-1 max-w-sm mx-auto">
                An admin will review it, and it will show on the product page once approved.
              </p>
              <div className="flex flex-col sm:flex-row justify-center gap-2 mt-6">
                <Link to={`/products/${id}`} onClick={backToProduct} className="btn-primary h-11 px-6">
                  <ChevronLeft className="w-4 h-4" /> Back to {product.name}
                </Link>
                <Link to="/" className="btn-secondary h-11 px-6">
                  <Home className="w-4 h-4" /> Home
                </Link>
              </div>
            </div>
          ) : (
            <EditProductForm
              product={product}
              onCancel={handleCancel}
              onSave={handleSave}
            />
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
} 