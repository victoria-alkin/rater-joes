// Small shared pieces for the longer forms (Add Item, Submit Recipe).
import { AlertCircle } from "lucide-react";

export function FormSection({ title, hint, children }) {
  return (
    <section className="card p-4 sm:p-6">
      {title && <h2 className="font-display text-lg font-semibold">{title}</h2>}
      {hint && <p className="text-sm text-ink-muted mt-0.5">{hint}</p>}
      <div className={title || hint ? "mt-4 space-y-4" : "space-y-4"}>{children}</div>
    </section>
  );
}

/** Extra classes for an input/select/textarea that's missing a required value. */
export const ERROR_INPUT = "!border-red-500 ring-2 ring-red-100";

/** Red message under a missing field. */
export function FieldError({ children = "This is required." }) {
  return (
    <p className="text-xs font-medium text-red-600 mt-1.5 flex items-center gap-1" role="alert">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
      {children}
    </p>
  );
}

/** `error`: true or a message. Shows "Required" by the label and a red note below. */
export function Field({ label, optional, htmlFor, help, error, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className={`block text-sm font-medium mb-1.5 ${error ? "text-red-700" : ""}`}>
        {label} {optional && <span className="text-ink-faint font-normal">(optional)</span>}
        {error && <span className="ml-1 text-xs font-semibold text-red-600">Required</span>}
      </label>
      {children}
      {error ? (
        <FieldError>{typeof error === "string" ? error : undefined}</FieldError>
      ) : (
        help && <p className="text-xs text-ink-faint mt-1.5">{help}</p>
      )}
    </div>
  );
}

/**
 * Call on submit with [{ id, label, missing }]. If anything is missing, scrolls
 * to and focuses the first one, shows a toast naming them all, and returns false.
 */
export function checkRequired(fields, notify) {
  const missing = fields.filter((f) => f.missing);
  if (!missing.length) return true;
  const el = document.getElementById(missing[0].id);
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.focus({ preventScroll: true });
  }
  notify?.(`Please fill in: ${missing.map((f) => f.label).join(", ")}`, "error");
  return false;
}

/** On/off switch with a title and short description. */
export function Toggle({ checked, onChange, title, description, id }) {
  return (
    <label htmlFor={id} className="flex items-start gap-3 cursor-pointer select-none">
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-medium">{title}</span>
        {description && <span className="block text-xs text-ink-muted mt-0.5">{description}</span>}
      </span>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden="true"
        className="relative shrink-0 mt-0.5 w-11 h-6 rounded-full bg-cream-200 transition peer-checked:bg-brand-800 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500/60 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5"
      />
    </label>
  );
}
