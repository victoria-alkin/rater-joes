import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { useEffect, useState, useRef } from "react";
import {
  Home,
  LayoutGrid,
  Plus,
  ChefHat,
  Menu,
  X,
  Sparkles,
  Leaf,
  Flame,
  MessageCircle,
  Heart,
  BookOpen,
  Mail,
  ShieldCheck,
  LogOut,
  LogIn,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import logo from "./assets/logo.webp";
import { rememberPath } from "./returnTo";
import { NavSearchInline, NavSearchMobile } from "./NavSearch";
import NotificationBell from "./NotificationBell";

const primaryLinks = [
  { to: "/categories", label: "Categories" },
  { to: "/new-arrivals", label: "New Arrivals" },
  { to: "/seasonal", label: "Seasonal" },
  { to: "/trending", label: "Trending" },
  { to: "/recipes", label: "Recipes" },
  { to: "/chat", label: "Chat" },
];

const moreLinks = [
  { to: "/new-arrivals", label: "New Arrivals", icon: Sparkles },
  { to: "/seasonal", label: "Seasonal", icon: Leaf },
  { to: "/trending", label: "Trending", icon: Flame },
  { to: "/chat", label: "Community Chat", icon: MessageCircle },
  { to: "/contact", label: "Contact", icon: Mail },
];

const adminLinks = [
  { to: "/pending-products", label: "Pending Products" },
  { to: "/pending-review-images", label: "Pending Review Images" },
  { to: "/pending-recipes", label: "Pending Recipes" },
  { to: "/admin/deleted", label: "Recently Deleted" },
  { to: "/admin/messages", label: "Messages" },
];

function Avatar({ letter, className = "" }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full bg-amber-300 text-brand-900 font-bold ${className}`}
    >
      {letter}
    </span>
  );
}

export default function Navbar() {
  const { user, logout, userProfile } = useAuth();
  const nickname = userProfile?.nickname ?? null;
  const isAdmin = userProfile?.isAdmin ?? false;
  const displayName = nickname || user?.email || "";
  const initial = displayName.charAt(0).toUpperCase();

  const [menuOpen, setMenuOpen] = useState(false); // desktop user dropdown
  const [sheetOpen, setSheetOpen] = useState(false); // mobile "More" sheet
  const [adminOpen, setAdminOpen] = useState(false);
  const dropdownRef = useRef(null);
  const location = useLocation();

  // Close menus whenever the route changes, and remember the page so
  // logging in can bring the visitor back here
  useEffect(() => {
    setMenuOpen(false);
    setSheetOpen(false);
    rememberPath(location.pathname, location.search);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setSheetOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  // Lock page scroll while the mobile sheet is open
  useEffect(() => {
    if (!sheetOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [sheetOpen]);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    setSheetOpen(false);
  };

  return (
    <>
      {/* ───────── Top bar ───────── */}
      <header className="sticky top-0 z-40 bg-brand-800 text-white pt-safe shadow-sm">
        <div className="container-page flex h-14 lg:h-16 items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2 shrink-0" aria-label="Rater Joe's home">
            <img src={logo} alt="" className="w-8 h-8 rounded-full object-cover ring-2 ring-[#4a0a1d]" />
            <span className="font-display text-xl font-semibold tracking-tight">Rater Joe's</span>
          </Link>

          {/* Desktop links */}
          <nav className="hidden lg:flex items-center gap-1 text-sm font-medium">
            {primaryLinks.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  `px-3 py-2 rounded-full transition ${
                    isActive ? "bg-white/15 text-white" : "text-white/85 hover:text-white hover:bg-white/10"
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2 lg:flex-1 lg:justify-end">
            <NavSearchInline className="hidden lg:block w-full min-w-[9rem] max-w-[11rem] xl:max-w-[15rem]" />
            <div className="lg:hidden">
              <NavSearchMobile />
            </div>
            <Link
              to="/add-item"
              // The home page has its own "Add item" button beside its search bar
              className={`hidden ${location.pathname === "/" ? "" : "lg:inline-flex"} btn h-9 px-2.5 xl:px-4 bg-white text-brand-800 hover:bg-brand-50`}
              aria-label="Add item"
              title="Add item"
            >
              <Plus className="w-4 h-4" /> <span className="hidden xl:inline">Add item</span>
            </Link>

            {user && <NotificationBell />}
            {user ? (
              <div className="relative" ref={dropdownRef}>
                {/* Mobile: avatar opens the sheet; desktop: dropdown */}
                <button
                  onClick={() => setSheetOpen(true)}
                  className="lg:hidden"
                  aria-label="Open account menu"
                >
                  <Avatar letter={initial} className="w-8 h-8 text-sm" />
                </button>
                <button
                  onClick={() => setMenuOpen((p) => !p)}
                  className="hidden lg:flex items-center gap-1.5 rounded-full pl-1 pr-2 py-1 hover:bg-white/10 transition"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                >
                  <Avatar letter={initial} className="w-8 h-8 text-sm" />
                  <ChevronDown className={`w-4 h-4 transition-transform ${menuOpen ? "rotate-180" : ""}`} />
                </button>

                <div
                  role="menu"
                  className={`hidden lg:block absolute right-0 mt-2 w-64 origin-top-right card p-1.5 text-sm text-ink transition duration-150 ${
                    menuOpen ? "opacity-100 scale-100" : "opacity-0 scale-95 pointer-events-none"
                  }`}
                >
                  <div className="px-3 py-2.5 border-b border-cream-200 mb-1">
                    <div className="text-xs text-ink-muted">Signed in as</div>
                    <div className="font-semibold truncate">{displayName}</div>
                  </div>
                  <MenuItem to="/my-lists" icon={Heart}>My saved products</MenuItem>
                  <MenuItem to="/my-lists?tab=recipes" icon={BookOpen}>My saved recipes</MenuItem>
                  <MenuItem to="/contact" icon={Mail}>Contact</MenuItem>
                  {isAdmin && (
                    <>
                      <div className="px-3 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">
                        Admin
                      </div>
                      {adminLinks.map((l) => (
                        <MenuItem key={l.to} to={l.to} icon={ShieldCheck}>{l.label}</MenuItem>
                      ))}
                    </>
                  )}
                  <div className="border-t border-cream-200 mt-1 pt-1">
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-brand-700 hover:bg-brand-50"
                    >
                      <LogOut className="w-4 h-4" /> Log out
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <Link
                to="/login"
                className="btn h-9 bg-white/15 text-white hover:bg-white/25"
              >
                Log in
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* ───────── Mobile bottom tab bar ───────── */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-cream-200 shadow-nav pb-safe"
        aria-label="Main"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
          <TabLink to="/" icon={Home} label="Home" end />
          <TabLink to="/categories" icon={LayoutGrid} label="Browse" />
          <Link
            to="/add-item"
            className="flex flex-col items-center justify-center"
            aria-label="Add a new item"
          >
            <span className="w-12 h-12 -mt-5 rounded-full bg-brand-800 text-white flex items-center justify-center shadow-lift ring-4 ring-white active:scale-95 transition">
              <Plus className="w-6 h-6" strokeWidth={2.5} />
            </span>
            <span className="text-[11px] font-medium text-ink-muted mt-0.5">Add</span>
          </Link>
          <TabLink to="/recipes" icon={ChefHat} label="Recipes" />
          <button
            onClick={() => setSheetOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${
              sheetOpen ? "text-brand-800" : "text-ink-muted"
            }`}
            aria-label="More"
          >
            <Menu className="w-6 h-6" strokeWidth={sheetOpen ? 2.4 : 1.9} />
            More
          </button>
        </div>
      </nav>

      {/* ───────── Mobile "More" sheet ───────── */}
      {sheetOpen && (
        <div className="lg:hidden fixed inset-0 z-50" role="dialog" aria-modal="true">
          <div
            className="absolute inset-0 bg-black/40 animate-fade-in"
            onClick={() => setSheetOpen(false)}
          />
          <div className="absolute bottom-0 inset-x-0 bg-cream rounded-t-3xl shadow-lift animate-slide-up max-h-[85vh] overflow-y-auto pb-safe">
            <div className="sticky top-0 bg-cream pt-2.5 pb-2 px-5 flex items-center justify-between">
              <span className="absolute left-1/2 -translate-x-1/2 top-2 w-10 h-1.5 rounded-full bg-cream-200" />
              <span className="font-display text-lg font-semibold mt-3">Menu</span>
              <button
                onClick={() => setSheetOpen(false)}
                className="mt-3 w-9 h-9 rounded-full bg-white border border-cream-200 flex items-center justify-center"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-4 pb-6 space-y-4">
              {user ? (
                <div className="card flex items-center gap-3 p-3">
                  <Avatar letter={initial} className="w-11 h-11 text-lg" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-ink-muted">Hi there,</div>
                    <div className="font-semibold truncate">{displayName}</div>
                  </div>
                </div>
              ) : (
                <Link to="/login" className="btn-primary w-full h-12 text-base">
                  <LogIn className="w-5 h-5" /> Log in or sign up
                </Link>
              )}

              <div className="card divide-y divide-cream-100 overflow-hidden">
                {user && <SheetLink to="/my-lists" icon={Heart}>My saved products</SheetLink>}
                {user && <SheetLink to="/my-lists?tab=recipes" icon={BookOpen}>My saved recipes</SheetLink>}
                {moreLinks.map((l) => (
                  <SheetLink key={l.to} to={l.to} icon={l.icon}>{l.label}</SheetLink>
                ))}
              </div>

              {user && isAdmin && (
                <div className="card overflow-hidden">
                  <button
                    onClick={() => setAdminOpen((p) => !p)}
                    className="w-full flex items-center gap-3 px-4 h-14 text-left font-medium"
                    aria-expanded={adminOpen}
                  >
                    <ShieldCheck className="w-5 h-5 text-brand-800" />
                    <span className="flex-1">Admin</span>
                    <ChevronDown className={`w-5 h-5 text-ink-faint transition-transform ${adminOpen ? "rotate-180" : ""}`} />
                  </button>
                  {adminOpen && (
                    <div className="divide-y divide-cream-100 border-t border-cream-100">
                      {adminLinks.map((l) => (
                        <SheetLink key={l.to} to={l.to} inset>{l.label}</SheetLink>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {user && (
                <button
                  onClick={handleLogout}
                  className="btn-secondary w-full h-12 text-base text-brand-700"
                >
                  <LogOut className="w-5 h-5" /> Log out
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function TabLink({ to, icon: Icon, label, end = false }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${
          isActive ? "text-brand-800" : "text-ink-muted"
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon className="w-6 h-6" strokeWidth={isActive ? 2.4 : 1.9} />
          {label}
        </>
      )}
    </NavLink>
  );
}

function SheetLink({ to, icon: Icon, children, inset = false }) {
  return (
    <Link
      to={to}
      className={`flex items-center gap-3 h-14 pr-4 ${inset ? "pl-12" : "pl-4"} active:bg-cream-100 transition`}
    >
      {Icon && <Icon className="w-5 h-5 text-brand-800" />}
      <span className="flex-1 font-medium">{children}</span>
      <ChevronRight className="w-5 h-5 text-ink-faint" />
    </Link>
  );
}

function MenuItem({ to, icon: Icon, children }) {
  return (
    <Link
      to={to}
      role="menuitem"
      className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-cream-100 transition"
    >
      <Icon className="w-4 h-4 text-ink-muted" />
      {children}
    </Link>
  );
}
