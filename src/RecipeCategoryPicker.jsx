import { Check } from "lucide-react";
import recipeCategories from "./recipeCategories";

/** Multi-select chips for tagging a recipe with categories. */
export default function RecipeCategoryPicker({ value = [], onChange }) {
  const toggle = (cat) =>
    onChange(value.includes(cat) ? value.filter((c) => c !== cat) : [...value, cat]);

  return (
    <fieldset>
      <legend className="block text-sm font-medium mb-1.5">
        Categories <span className="text-ink-faint font-normal">(pick any that fit)</span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {recipeCategories.map((cat) => {
          const on = value.includes(cat);
          return (
            <button
              key={cat}
              type="button"
              onClick={() => toggle(cat)}
              aria-pressed={on}
              className={`chip ${on ? "chip-active" : ""}`}
            >
              {on && <Check className="w-3.5 h-3.5" />}
              {cat}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
