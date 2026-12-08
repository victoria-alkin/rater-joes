// Shown for any address that doesn't match a page (was a blank screen), and
// reused by the product "not found" page.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, SearchX, ChevronLeft } from "lucide-react";
import Navbar from "./Navbar";
import Footer from "./Footer";
import EmptyIcon from "./EmptyIcon";

const QUICK = [
  { to: "/categories", label: "Categories" },
  { to: "/new-arrivals", label: "New arrivals" },
  { to: "/trending", label: "Trending" },
  { to: "/recipes", label: "Recipes" },
  { to: "/chat", label: "Chat" },
];

export default function NotFound({
  title = "Page not found",
  message = "That page doesn't exist or may have moved.",
  backTo,
  backLabel,
}) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");

  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow container-page max-w-lg py-10 sm:py-16 text-center">
        <EmptyIcon icon={SearchX} />
        <h1 className="page-title">{title}</h1>
        <p className="text-ink-muted mt-2">{message}</p>

        {backTo && (
          <Link to={backTo} className="btn-secondary h-11 px-5 mt-5">
            <ChevronLeft className="w-4 h-4" /> {backLabel}
          </Link>
        )}

        <form
          className="relative mt-6 text-left"
          onSubmit={(e) => {
            e.preventDefault();
            navigate(q.trim() ? `/?q=${encodeURIComponent(q.trim())}` : "/");
          }}
        >
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-ink-faint pointer-events-none" />
          <input
            type="search"
            inputMode="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search products…"
            aria-label="Search products"
            className="input h-12 pl-12 rounded-2xl shadow-card"
          />
        </form>

        <div className="flex flex-wrap justify-center gap-2 mt-4">
          {QUICK.map((l) => (
            <Link key={l.to} to={l.to} className="chip">
              {l.label}
            </Link>
          ))}
        </div>

        <Link to="/" className="btn-primary h-11 px-6 mt-6">
          Go to the home page
        </Link>
      </main>
      <Footer />
    </div>
  );
}
