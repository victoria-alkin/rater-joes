// "‹ Back" pill: returns to wherever the visitor came from on this site; from a
// shared link or a fresh tab (nothing to go back to) it goes to the home page.
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";

export default function BackLink({ label = "Back", className = "" }) {
  const navigate = useNavigate();
  return (
    <Link
      to="/"
      onClick={(e) => {
        if (window.history.state?.idx > 0) {
          e.preventDefault();
          navigate(-1);
        }
      }}
      className={`inline-flex items-center gap-1 h-8 pl-1.5 pr-3 rounded-full bg-white border border-cream-200 text-sm font-medium text-ink-muted hover:text-ink ${className}`}
    >
      <ChevronLeft className="w-4 h-4" /> {label}
    </Link>
  );
}

// Same thing as a small translucent button over a picture banner (as on
// Seasonal/New arrivals). Phones get just the arrow so it doesn't cover the art.
export function BannerBackLink() {
  const navigate = useNavigate();
  return (
    <div className="absolute inset-x-0 top-0 z-10 pointer-events-none">
      <div className="container-page pt-2 pl-2 sm:pt-5 sm:pl-4">
        <Link
          to="/"
          onClick={(e) => {
            if (window.history.state?.idx > 0) {
              e.preventDefault();
              navigate(-1);
            }
          }}
          aria-label="Back"
          className="pointer-events-auto inline-flex items-center justify-center gap-1 h-7 w-7 sm:h-8 sm:w-auto sm:pl-1.5 sm:pr-3 rounded-full bg-black/35 backdrop-blur text-white text-sm font-medium hover:bg-black/50"
        >
          <ChevronLeft className="w-4 h-4" /> <span className="hidden sm:inline">Back</span>
        </Link>
      </div>
    </div>
  );
}
