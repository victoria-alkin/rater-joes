// "Also show in" chips for product forms: extra categories besides the main one.
import { Check } from "lucide-react";
import categories from "./categories";

export default function ExtraCategoriesPicker({ primary, value, onChange }) {
  const options = categories.filter((c) => c !== primary);
  const toggle = (c) => onChange(value.includes(c) ? value.filter((x) => x !== c) : [...value, c]);
  return (
    <div>
      <div className="text-sm font-medium text-ink">
        Also show in <span className="font-normal text-ink-faint">(optional)</span>
      </div>
      <p className="text-xs text-ink-muted mt-0.5 mb-2">
        If it fits more than one aisle, pick the others too, e.g. hummus in both Deli and Sauces, Dips, and Spreads.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((c) => {
          const on = value.includes(c);
          return (
            <button
              key={c}
              type="button"
              onClick={() => toggle(c)}
              aria-pressed={on}
              className={`inline-flex items-center gap-1 h-8 px-3 rounded-full border text-sm transition ${
                on
                  ? "bg-brand-800 border-brand-800 text-white"
                  : "bg-white border-cream-200 text-ink hover:border-brand-200 hover:bg-brand-50"
              }`}
            >
              {on && <Check className="w-3.5 h-3.5" />}
              {c}
            </button>
          );
        })}
      </div>
    </div>
  );
}
