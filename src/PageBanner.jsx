import { Link, useNavigate } from "react-router-dom";
import { Plus, ChevronLeft } from "lucide-react";

/**
 * Image banner with the page title overlaid. Used by listing pages
 * (New Arrivals, Seasonal, etc.) so they share one look.
 */
export default function PageBanner({
  image,
  title,
  subtitle,
  objectPosition = "center",
  addLink = "/add-item",
  showTitle = true, // false when the artwork already has the title painted in
  height = "h-40 sm:h-60",
  back = true,
}) {
  const navigate = useNavigate();
  // Go back to wherever they came from on this site; from a shared link or a
  // fresh tab (nothing to go back to), go to the home page instead.
  const goBack = (e) => {
    if (window.history.state?.idx > 0) {
      e.preventDefault();
      navigate(-1);
    }
  };

  return (
    <section className={`relative ${height} overflow-hidden bg-brand-800`}>
      {image && (
        <img
          src={image}
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
          style={{ objectPosition }}
          fetchpriority="high"
        />
      )}
      {showTitle && <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />}
      {back && (
        <div className="absolute inset-x-0 top-0 z-10">
          <div className="container-page pt-3 sm:pt-5">
            <Link
              to="/"
              onClick={goBack}
              className="inline-flex items-center gap-1 h-8 pl-1.5 pr-3 rounded-full bg-black/35 backdrop-blur text-white text-sm font-medium hover:bg-black/50"
            >
              <ChevronLeft className="w-4 h-4" /> Back
            </Link>
          </div>
        </div>
      )}
      <div className="relative container-page h-full flex items-end justify-between gap-3 pb-4 sm:pb-6 text-white">
        <div className="min-w-0">
          <h1 className={showTitle ? "font-display text-3xl sm:text-5xl font-semibold leading-tight" : "sr-only"}>
            {title}
          </h1>
          {showTitle && subtitle && <p className="text-sm sm:text-base text-white/85 mt-0.5">{subtitle}</p>}
        </div>
        {addLink && (
          <Link
            to={addLink}
            className="btn h-10 w-10 px-0 sm:w-auto sm:px-4 bg-white text-brand-800 hover:bg-brand-50 shrink-0"
            aria-label="Add new item"
          >
            <Plus className="w-5 h-5" />
            <span className="hidden sm:inline">Add item</span>
          </Link>
        )}
      </div>
    </section>
  );
}
