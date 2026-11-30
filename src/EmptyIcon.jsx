/** Quiet icon in a soft circle, used at the top of empty / not-found states. */
export default function EmptyIcon({ icon: Icon, className = "" }) {
  return (
    <span
      className={`mx-auto mb-3 w-12 h-12 rounded-full bg-cream-100 text-ink-faint flex items-center justify-center ${className}`}
      aria-hidden="true"
    >
      <Icon className="w-6 h-6" strokeWidth={1.75} />
    </span>
  );
}
