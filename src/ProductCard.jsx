import { Link } from "react-router-dom";
import { Star, Image as ImageIcon } from "lucide-react";
import LazyImage from "./LazyImage";

export const seasonStyles = {
  Winter: { bg: "bg-sky-100", text: "text-sky-800" },
  Spring: { bg: "bg-green-100", text: "text-green-800" },
  Summer: { bg: "bg-yellow-100", text: "text-yellow-800" },
  Fall: { bg: "bg-orange-100", text: "text-orange-800" },
};

export default function ProductCard({
  name,
  image,
  images,
  thumbnailUrls,
  description,
  productId,
  avgRating,
  reviewCount,
  seasonal,
  season,
  newUntil,
  fromCategory,
  priority = false,
  className = "",
}) {
  const hasRating = typeof reviewCount === "number" && reviewCount > 0;
  const averageRating = hasRating ? Number(avgRating).toFixed(1) : null;

  const fullImage = images?.length ? images[0] : image;
  const displayThumbnail = thumbnailUrls?.length ? thumbnailUrls[0] : null;
  // Prefer the pre-generated thumbnail on cards. Fall back to the full image
  // only if a thumbnail wasn't generated (older products).
  const cardImage = displayThumbnail || fullImage;

  const style = seasonStyles[season] || {};
  const isNew = newUntil && new Date() < new Date(newUntil);

  const linkState = fromCategory ? { state: { fromCategory } } : {};

  // The title link is stretched over the whole card (after:inset-0), so the
  // card clicks anywhere while "Be the first to review" can be its own link.
  return (
    <div
      className={`group relative flex flex-col card overflow-hidden transition duration-200 active:scale-[0.98] sm:hover:-translate-y-0.5 sm:hover:shadow-lift ${className}`}
    >
      <div className="relative aspect-square w-full overflow-hidden bg-cream-100">
        {cardImage ? (
          <LazyImage
            src={cardImage}
            alt={name}
            className="w-full h-full object-cover transition-transform duration-300 sm:group-hover:scale-[1.03]"
            priority={priority}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-ink-faint/40">
            <ImageIcon className="w-8 h-8" strokeWidth={1.5} />
          </div>
        )}

        <div className="absolute top-2 left-2 right-2 flex flex-wrap gap-1 z-10 pointer-events-none">
          {isNew && (
            <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-brand-800 text-white shadow-sm">
              New
            </span>
          )}
          {seasonal && season && (
            <span
              className={`px-2 py-0.5 text-[11px] font-semibold rounded-full shadow-sm ${style.bg} ${style.text}`}
              title={`Limited time: ${season}`}
            >
              {season}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-col flex-1 p-3">
        <h3 className="text-[15px] font-semibold leading-snug line-clamp-2">
          <Link
            to={`/products/${productId}`}
            {...linkState}
            className="after:absolute after:inset-0 after:z-[5] after:content-[''] focus:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand-500 focus-visible:after:rounded-[inherit]"
          >
            {name}
          </Link>
        </h3>

        <div className="mt-1 flex flex-wrap items-center gap-x-1 text-[13px]">
          {averageRating ? (
            <>
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span className="font-semibold">{averageRating}</span>
              <span className="text-ink-faint">({reviewCount})</span>
            </>
          ) : (
            <>
              <span className="text-ink-faint">No ratings yet ·</span>
              <Link
                to={`/products/${productId}?review=1`}
                {...linkState}
                className="relative z-10 font-semibold text-brand-800 hover:underline"
              >
                Be the first to review
              </Link>
            </>
          )}
        </div>

        {description && (
          <p className="mt-1.5 text-[13px] leading-snug text-ink-muted line-clamp-2">{description}</p>
        )}
      </div>
    </div>
  );
}
