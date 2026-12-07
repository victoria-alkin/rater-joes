import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where, orderBy, limit } from "firebase/firestore";
import { db } from "./firebase";
import { useNavigate } from "react-router-dom";
import { MessageCircle, ChefHat } from "lucide-react";

export default function NewActivityWindow() {
  const [posts, setPosts] = useState([]);
  const [recipes, setRecipes] = useState([]);
  // Starts minimized everywhere; visitors open it when they want it
  const [minimized, setMinimized] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const postQuery = query(
      collection(db, "chat_posts"),
      orderBy("createdAt", "desc"),
      limit(12)
    );
    const unsubscribePosts = onSnapshot(postQuery, (snapshot) => {
      const postList = snapshot.docs.map((doc) => ({
        id: doc.id,
        type: "post",
        createdAt: doc.data().createdAt?.toDate(),
        text: doc.data().text,
      }));
      setPosts(postList);
    });

    const recipeQuery = query(
      collection(db, "recipes"),
      where("approved", "==", true),
      orderBy("createdAt", "desc"),
      limit(12)
    );
    const unsubscribeRecipes = onSnapshot(recipeQuery, (snapshot) => {
      const recipeList = snapshot.docs.map((doc) => ({
        id: doc.id,
        type: "recipe",
        createdAt: doc.data().createdAt?.toDate(),
        title: doc.data().title,
      }));
      setRecipes(recipeList);
    });

    return () => {
      unsubscribePosts();
      unsubscribeRecipes();
    };
  }, []);

  const combined = [...posts, ...recipes]
    .filter((item) => item.createdAt)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 12);

  const handleClick = (item) => {
    if (item.type === "recipe") {
      navigate(`/recipes/${item.id}`);
    } else if (item.type === "post") {
      navigate(`/chat?post=${item.id}`);
    }
  };

  return (
    <div className="fixed right-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-5 lg:right-5 z-30 w-auto lg:w-[340px] max-w-[calc(100vw-1.5rem)] text-sm">
      {minimized ? (
        <>
          {/* Mobile / tablet: compact pill */}
          <button
            onClick={() => setMinimized(false)}
            className="lg:hidden flex items-center gap-2 h-10 pl-3 pr-4 rounded-full bg-white text-brand-800 font-semibold shadow-lift border border-cream-200 active:scale-95 transition"
          >
            <span className="relative flex w-2.5 h-2.5">
              <span className="absolute inline-flex w-full h-full rounded-full bg-brand-500 opacity-60 animate-ping" />
              <span className="relative inline-flex w-2.5 h-2.5 rounded-full bg-brand-600" />
            </span>
            Activity
          </button>
          {/* Desktop: minimized bar */}
          <button
            onClick={() => setMinimized(false)}
            className="hidden lg:flex w-full items-center justify-between px-4 h-11 card shadow-lift hover:bg-cream-100 transition"
          >
            <span className="font-semibold text-ink">Live activity</span>
            <span className="text-xs font-semibold text-brand-800">Expand</span>
          </button>
        </>
      ) : (
        <div className="card shadow-lift overflow-hidden w-[min(340px,calc(100vw-1.5rem))] animate-fade-in">
          <div className="flex justify-between items-center px-4 h-11 border-b border-cream-200">
            <h3 className="font-semibold text-ink">Live activity</h3>
            <button
              onClick={() => setMinimized(true)}
              className="text-xs font-semibold text-brand-800 hover:underline"
            >
              Minimize
            </button>
          </div>
          <ul className="max-h-72 overflow-y-auto divide-y divide-cream-100">
            {combined.length === 0 && (
              <li className="px-4 py-3 text-ink-muted">Nothing new yet.</li>
            )}
            {combined.map((item) => (
              <li key={item.id}>
                <button
                  onClick={() => handleClick(item)}
                  className="w-full text-left px-4 py-2.5 hover:bg-cream-100 active:bg-cream-100 transition flex gap-2.5"
                >
                  <span className="shrink-0 mt-0.5 text-ink-faint">
                    {item.type === "post" ? <MessageCircle className="w-4 h-4" /> : <ChefHat className="w-4 h-4" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                      {item.type === "post" ? "New post" : "New recipe"}
                    </span>
                    <span className="block text-ink line-clamp-2">
                      {item.type === "post" ? item.text : item.title}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
