import { useEffect, useState } from "react";
import { notify } from "./feedback";
import {
  collection,
  query,
  where,
  onSnapshot,
  updateDoc,
  doc,
  getDocs,
  getDoc,
} from "firebase/firestore";
import { db } from "./firebase";
import { useAuth } from "./AuthContext";
import { useNavigate } from "react-router-dom";
import { softReject, purgeExpiredOnce } from "./adminTrash";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { Inbox } from "lucide-react";
import EmptyIcon from "./EmptyIcon";

export default function PendingRecipes() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [pendingRecipes, setPendingRecipes] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckComplete, setAdminCheckComplete] = useState(false);

  useEffect(() => {
    const checkAdminStatus = async () => {
      if (!user) return;
      const userDoc = await getDoc(doc(db, "users", user.uid));
      setIsAdmin(userDoc.exists() && userDoc.data().isAdmin === true);
      setAdminCheckComplete(true);
    };
    checkAdminStatus();
  }, [user]);

  useEffect(() => {
    if (adminCheckComplete && (!user || !isAdmin)) {
      navigate("/");
    }
  }, [user, isAdmin, adminCheckComplete, navigate]);

  useEffect(() => {
    if (isAdmin) purgeExpiredOnce();
  }, [isAdmin]);

  useEffect(() => {
    if (!user || !isAdmin) return;

    const q = query(collection(db, "recipes"), where("approved", "==", false));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs
        .map((doc) => ({ id: doc.id, ...doc.data() }))
        .filter((x) => !x.rejected);
      setPendingRecipes(list);
    });

    return () => unsubscribe();
  }, [user, isAdmin]);

  const approveRecipe = async (id) => {
    await updateDoc(doc(db, "recipes", id), { approved: true });
    notify("Recipe approved!");
  };

  // Not deleted: moved to Recently deleted (/admin/deleted) for 30 days
  const rejectRecipe = async (id) => {
    try {
      await softReject(doc(db, "recipes", id));
      notify("Moved to Recently deleted. You can restore it for 30 days.");
    } catch (err) {
      console.error("Error deleting recipe:", err);
      notify("Failed to delete recipe.");
    }
  };

  if (!user || !isAdmin) {
    return <p className="text-center mt-10 text-red-600">Access denied</p>;
  }

  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow w-full max-w-3xl mx-auto px-4 py-6 sm:py-10">
        <h1 className="page-title">Pending recipes</h1>
        <p className="text-ink-muted mt-1 mb-6">Recipes waiting for your review.</p>

        {pendingRecipes.length === 0 ? (
          <div className="card p-8 text-center mt-6">
            <EmptyIcon icon={Inbox} />
            <p className="text-ink-muted">All caught up. No recipes are waiting for review.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {pendingRecipes.map((recipe) => (
              <div
                key={recipe.id}
                className="border rounded-lg p-4 bg-white shadow space-y-2"
              >
                <h2 className="text-xl font-semibold">{recipe.title}</h2>
                {recipe.categories?.length > 0 && (
                  <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
                    {recipe.categories.join(" · ")}
                  </p>
                )}
                {recipe.description && (
                  <p className="text-sm text-gray-700">{recipe.description}</p>
                )}
                <p className="text-sm whitespace-pre-line">{recipe.steps}</p>

                {recipe.images?.length > 0 && (
                  <div className="flex gap-2 overflow-x-auto pt-2">
                    {recipe.images.map((url, index) => (
                      <img
                        key={index}
                        src={url}
                        alt={`${recipe.title} ${index + 1}`}
                        className="w-40 h-32 object-cover rounded"
                      />
                    ))}
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => approveRecipe(recipe.id)}
                    className="btn-primary"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => rejectRecipe(recipe.id)}
                    className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}