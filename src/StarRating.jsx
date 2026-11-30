import { Star } from "lucide-react";

/**
 * Read-only star display. Supports half-ish fill by clipping the last star.
 * size: tailwind size class for each star (e.g. "w-4 h-4")
 */
export default function StarRating({ value = 0, size = "w-4 h-4", className = "" }) {
  const v = Math.max(0, Math.min(5, Number(value) || 0));
  return (
    <span
      className={`inline-flex items-center gap-0.5 ${className}`}
      role="img"
      aria-label={`${v.toFixed(1)} out of 5 stars`}
    >
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, v - i));
        return (
          <span key={i} className={`relative inline-block ${size}`}>
            <Star className={`absolute inset-0 ${size} text-amber-300`} strokeWidth={1.5} />
            {fill > 0 && (
              <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Star className={`${size} fill-amber-400 text-amber-400`} strokeWidth={1.5} />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}
