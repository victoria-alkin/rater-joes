import { Link } from "react-router-dom";
import { Plus } from "lucide-react";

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
}) {
  return (
    <section className="relative h-40 sm:h-60 overflow-hidden bg-brand-800">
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
