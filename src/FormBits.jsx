// Small shared pieces for the longer forms (Add Item, Submit Recipe).

export function FormSection({ title, hint, children }) {
  return (
    <section className="card p-4 sm:p-6">
      {title && <h2 className="font-display text-lg font-semibold">{title}</h2>}
      {hint && <p className="text-sm text-ink-muted mt-0.5">{hint}</p>}
      <div className={title || hint ? "mt-4 space-y-4" : "space-y-4"}>{children}</div>
    </section>
  );
}

export function Field({ label, optional, htmlFor, help, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-sm font-medium mb-1.5">
        {label} {optional && <span className="text-ink-faint font-normal">(optional)</span>}
      </label>
      {children}
      {help && <p className="text-xs text-ink-faint mt-1.5">{help}</p>}
    </div>
  );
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
