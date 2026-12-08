// src/Footer.jsx
import { Link } from "react-router-dom";
import logo from "./assets/logo.webp";

const links = [
  { to: "/categories", label: "Categories" },
  { to: "/new-arrivals", label: "New Arrivals" },
  { to: "/seasonal", label: "Seasonal" },
  { to: "/trending", label: "Trending" },
  { to: "/recipes", label: "Recipes" },
  { to: "/chat", label: "Chat" },
  { to: "/contact", label: "Contact" },
];

export default function Footer() {
  return (
    <>
      <footer className="mt-16 border-t border-cream-200 bg-cream-100 text-sm text-ink-muted">
        <div className="container-page py-8 flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-xs">
            <Link to="/" className="flex items-center gap-2">
              <img src={logo} alt="" className="w-9 h-9 rounded-lg" />
              <span className="font-display text-lg font-semibold text-ink">Rater Joe's</span>
            </Link>
            <p className="mt-2 text-[13px] leading-relaxed">
              Community reviews of Trader Joe's products. Not affiliated with Trader Joe's.
            </p>
          </div>
          <nav className="grid grid-cols-2 sm:grid-cols-3 gap-x-8 gap-y-2">
            {links.map((l) => (
              <Link key={l.to} to={l.to} className="hover:text-brand-800 transition">
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="container-page pb-6 text-xs text-ink-faint">
          © {new Date().getFullYear()} Rater Joe's
        </div>
      </footer>
      <div className="mobile-nav-spacer bg-cream-100" aria-hidden="true" />
    </>
  );
}
