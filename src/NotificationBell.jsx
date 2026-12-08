// Bell in the top bar: replies, comments, likes and approvals for the signed-in
// person (notifications are created by Cloud Functions, see functions/index.js).
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { Bell, MessageCircle, Reply, Heart, CheckCircle2, ChefHat, X } from "lucide-react";
import { db } from "./firebase";
import { useAuth } from "./AuthContext";

const ICONS = {
  comment_post: MessageCircle,
  reply_comment: Reply,
  comment_recipe: ChefHat,
  like_post: Heart,
  like_comment: Heart,
  recipe_approved: CheckCircle2,
  product_approved: CheckCircle2,
  edit_approved: CheckCircle2,
};

function describe(n) {
  const who = n.actorName || "Someone";
  const what = n.title ? `“${n.title}”` : "";
  switch (n.type) {
    case "comment_post":
      return { who, rest: `commented on your post ${what}` };
    case "reply_comment":
      return { who, rest: "replied to your comment" };
    case "comment_recipe":
      return { who, rest: `commented on your recipe ${what}` };
    case "like_post":
      return { who, rest: `liked your post ${what}` };
    case "like_comment":
      return { who, rest: `liked your comment ${what}` };
    case "recipe_approved":
      return { who: null, rest: `Your recipe ${what} was approved and is now live` };
    case "product_approved":
      return { who: null, rest: `Your product ${what} was approved and is now live` };
    case "edit_approved":
      return { who: null, rest: `Your edit to ${what} was approved` };
    default:
      return { who: null, rest: "You have a new notification" };
  }
}

function timeAgo(ts) {
  const d = ts?.toDate ? ts.toDate() : null;
  if (!d) return "just now";
  const s = Math.max(0, (Date.now() - d.getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    if (!user) return setItems([]);
    const q = query(
      collection(db, "notifications"),
      where("userId", "==", user.uid),
      orderBy("createdAt", "desc"),
      limit(30)
    );
    return onSnapshot(
      q,
      (snap) => setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => {
        console.error("Notifications unavailable:", err);
        setItems([]);
      }
    );
  }, [user]);

  // Close on outside click / Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => boxRef.current && !boxRef.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;
  const unread = items.filter((n) => !n.read).length;

  const openItem = (n) => {
    setOpen(false);
    if (!n.read) updateDoc(doc(db, "notifications", n.id), { read: true }).catch(() => {});
    if (n.link) navigate(n.link);
  };

  const markAllRead = () => {
    const batch = writeBatch(db);
    items.filter((n) => !n.read).forEach((n) => batch.update(doc(db, "notifications", n.id), { read: true }));
    batch.commit().catch(() => {});
  };

  return (
    <div className="relative" ref={boxRef}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10 transition"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
      >
        <Bell className="w-5 h-5" />
        {unread > 0 && (
          <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-brand-900 text-[11px] font-bold leading-[18px] text-center ring-2 ring-brand-800">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          {/* Phones: dim the page behind a full-width panel */}
          <div className="sm:hidden fixed inset-0 top-[calc(3.5rem+env(safe-area-inset-top))] bg-black/30" onClick={() => setOpen(false)} />
          <div
            className="fixed sm:absolute left-2 right-2 sm:left-auto sm:right-0 top-[calc(3.75rem+env(safe-area-inset-top))] sm:top-auto sm:mt-2 sm:w-96 card text-ink overflow-hidden z-50"
            role="dialog"
            aria-label="Notifications"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-cream-200">
              <span className="font-display text-lg font-semibold">Notifications</span>
              <div className="flex items-center gap-1">
                {unread > 0 && (
                  <button onClick={markAllRead} className="text-sm font-semibold text-brand-800 hover:underline px-2">
                    Mark all as read
                  </button>
                )}
                <button
                  onClick={() => setOpen(false)}
                  className="sm:hidden w-8 h-8 rounded-full flex items-center justify-center text-ink-muted hover:bg-cream-100"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {items.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-ink-muted">
                <Bell className="w-8 h-8 mx-auto mb-2 text-ink-faint" strokeWidth={1.5} />
                No notifications yet. When someone replies to or likes your posts, comments, or recipes, you'll see it here.
              </div>
            ) : (
              <ul className="max-h-[min(70vh,28rem)] overflow-y-auto divide-y divide-cream-100">
                {items.map((n) => {
                  const Icon = ICONS[n.type] || Bell;
                  const { who, rest } = describe(n);
                  const like = n.type?.startsWith("like_");
                  const ok = n.type?.endsWith("_approved");
                  return (
                    <li key={n.id}>
                      <button
                        onClick={() => openItem(n)}
                        className={`w-full text-left flex gap-3 px-4 py-3 transition hover:bg-cream ${
                          n.read ? "" : "bg-brand-50/50"
                        }`}
                      >
                        <span
                          className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center ${
                            like ? "bg-rose-50 text-rose-600" : ok ? "bg-green-50 text-green-700" : "bg-brand-50 text-brand-800"
                          }`}
                        >
                          <Icon className={`w-[18px] h-[18px] ${like ? "fill-rose-500" : ""}`} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm leading-snug">
                            {who && <span className="font-semibold">{who} </span>}
                            {rest}
                          </span>
                          {n.text && (
                            <span className="block text-sm text-ink-muted mt-0.5 line-clamp-2">{n.text}</span>
                          )}
                          <span className="block text-xs text-ink-faint mt-1">{timeAgo(n.createdAt)}</span>
                        </span>
                        {!n.read && <span className="w-2.5 h-2.5 mt-1.5 shrink-0 rounded-full bg-brand-600" aria-label="Unread" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
