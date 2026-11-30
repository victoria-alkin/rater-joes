// In-page toasts and confirm dialogs, replacing the browser's alert()/confirm().
//
//   import { notify, confirmDialog } from "./feedback";
//   notify("Recipe updated!");                       // success toast
//   notify("Failed to delete post.", "error");       // error toast
//   if (!(await confirmDialog("Delete this post?"))) return;
//
// <FeedbackHost /> is mounted once in main.jsx, outside the routes, so toasts
// survive page navigation.
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

let pushToast = null;
let openConfirm = null;

const ERROR_HINT =
  /fail|error|could not|couldn't|sorry|denied|not found|must be|not authorized|wrong|abort|no longer/i;

export function notify(message, type) {
  const t = type || (ERROR_HINT.test(message) ? "error" : "success");
  if (pushToast) pushToast(String(message), t);
  else console.log(message); // host not mounted (shouldn't happen)
}

/**
 * Ask the user to confirm. Resolves true/false.
 * "Are you sure you want to delete this post?" is shown as the title
 * "Delete this post?" with a short "can't be undone" note.
 */
export function confirmDialog(message, { confirmLabel, danger = true, detail } = {}) {
  let title = message;
  let label = confirmLabel;
  const m = message.match(/^Are you sure you want to (\w+) (.+?)\?$/i);
  if (m) {
    const verb = m[1].toLowerCase();
    title = `${verb.charAt(0).toUpperCase()}${verb.slice(1)} ${m[2]}?`;
    label = label || verb.charAt(0).toUpperCase() + verb.slice(1);
  } else if (/^delete /i.test(message)) {
    label = label || "Delete";
  }
  const body = detail ?? (/delete|remove/i.test(message) ? "This can't be undone." : "");
  if (!openConfirm) return Promise.resolve(window.confirm(message));
  return new Promise((resolve) =>
    openConfirm({ title, body, confirmLabel: label || "Confirm", danger, resolve })
  );
}

const toastStyles = {
  success: { icon: CheckCircle2, cls: "bg-white border-green-200", iconCls: "text-green-600" },
  error: { icon: AlertCircle, cls: "bg-white border-red-200", iconCls: "text-red-600" },
  info: { icon: Info, cls: "bg-white border-cream-200", iconCls: "text-brand-800" },
};

export function FeedbackHost() {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const confirmBtn = useRef(null);
  const idRef = useRef(0);

  useEffect(() => {
    pushToast = (message, type) => {
      const id = ++idRef.current;
      setToasts((t) => [...t.slice(-2), { id, message, type }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), type === "error" ? 6000 : 3500);
    };
    openConfirm = (d) => setDialog(d);
    return () => {
      pushToast = null;
      openConfirm = null;
    };
  }, []);

  const close = (answer) => {
    dialog?.resolve(answer);
    setDialog(null);
  };

  useEffect(() => {
    if (!dialog) return;
    confirmBtn.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") close(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialog]);

  return (
    <>
      {/* Toasts: just under the top bar */}
      <div
        className="fixed inset-x-0 z-[60] flex flex-col items-center gap-2 px-4 pointer-events-none"
        style={{ top: "calc(env(safe-area-inset-top) + 4.25rem)" }}
        aria-live="polite"
      >
        {toasts.map(({ id, message, type }) => {
          const s = toastStyles[type] || toastStyles.info;
          const Icon = s.icon;
          return (
            <div
              key={id}
              role={type === "error" ? "alert" : "status"}
              className={`pointer-events-auto w-full max-w-sm flex items-start gap-2.5 rounded-2xl border px-4 py-3 shadow-lift animate-fade-in ${s.cls}`}
            >
              <Icon className={`w-5 h-5 shrink-0 mt-px ${s.iconCls}`} />
              <span className="flex-1 text-sm text-ink">{message}</span>
              <button
                onClick={() => setToasts((t) => t.filter((x) => x.id !== id))}
                className="text-ink-faint hover:text-ink -mr-1"
                aria-label="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Confirm dialog: bottom sheet on phones, centered card on larger screens */}
      {dialog && (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
          <div className="absolute inset-0 bg-black/40 animate-fade-in" onClick={() => close(false)} />
          <div className="relative w-full sm:max-w-sm bg-cream sm:bg-white rounded-t-3xl sm:rounded-2xl shadow-lift p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 animate-slide-up sm:animate-fade-in">
            <h2 id="confirm-title" className="font-display text-xl font-semibold">{dialog.title}</h2>
            {dialog.body && <p className="text-sm text-ink-muted mt-1">{dialog.body}</p>}
            <div className="flex gap-2 mt-5">
              <button onClick={() => close(false)} className="btn-secondary flex-1 h-11">
                Cancel
              </button>
              <button
                ref={confirmBtn}
                onClick={() => close(true)}
                className={`btn flex-1 h-11 text-white ${dialog.danger ? "bg-red-700 hover:bg-red-800" : "bg-brand-800 hover:bg-brand-900"}`}
              >
                {dialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
