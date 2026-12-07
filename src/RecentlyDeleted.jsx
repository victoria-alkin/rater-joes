// Admin: things rejected from the pending queues in the last 30 days.
// Restore (back to pending), Approve, or Delete forever. See adminTrash.js.
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { RotateCcw, Check, Trash2, Package, Pencil, ChefHat, Image as ImageIcon } from "lucide-react";
import { db } from "./firebase";
import { useAuth } from "./AuthContext";
import { notify, confirmDialog } from "./feedback";
import Navbar from "./Navbar";
import Footer from "./Footer";
import EmptyIcon from "./EmptyIcon";
import {
  TRASH_DAYS,
  loadTrash,
  purgeExpired,
  restore,
  approveFromTrash,
  deleteForever,
  daysLeft,
  photoUrls,
} from "./adminTrash";
import * as trash from "./adminTrash";

const KINDS = {
  product: { label: "New product", icon: Package, pending: "/pending-products" },
  edit: { label: "Product edit", icon: Pencil, pending: "/pending-products" },
  recipe: { label: "Recipe", icon: ChefHat, pending: "/pending-recipes" },
  photo: { label: "Review photo", icon: ImageIcon, pending: "/pending-review-images" },
};

function titleOf(item) {
  const d = item.data;
  if (item.kind === "photo") return "Photo on a review";
  return d.name || d.title || "(untitled)";
}

function subtitleOf(item) {
  const d = item.data;
  if (item.kind === "product" || item.kind === "edit") return d.category || "";
  if (item.kind === "recipe") return d.description || "";
  return "";
}

export default function RecentlyDeleted() {
  const { user, authReady } = useAuth();
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState(null);
  const [items, setItems] = useState(null);
  const [busy, setBusy] = useState({});

  useEffect(() => {
    if (!authReady) return;
    if (!user) return setIsAdmin(false);
    getDoc(doc(db, "users", user.uid))
      .then((s) => setIsAdmin(s.exists() && s.data().isAdmin === true))
      .catch(() => setIsAdmin(false));
  }, [user, authReady]);

  useEffect(() => {
    if (isAdmin === false) navigate("/");
  }, [isAdmin, navigate]);

  useEffect(() => {
    if (!isAdmin) return;
    (async () => {
      try {
        const all = await loadTrash();
        const purged = await purgeExpired(all);
        setItems(purged ? await loadTrash() : all);
      } catch (err) {
        console.error("Failed to load recently deleted:", err);
        notify("Sorry, couldn't load recently deleted items.");
        setItems([]);
      }
    })();
  }, [isAdmin]);

  const act = async (item, fn, done) => {
    setBusy((b) => ({ ...b, [item.ref.path]: true }));
    try {
      await fn();
      setItems((list) => list.filter((x) => x.ref.path !== item.ref.path));
      notify(done);
    } catch (err) {
      console.error(err);
      notify("Sorry, that didn't work. Please try again.");
    } finally {
      setBusy((b) => ({ ...b, [item.ref.path]: false }));
    }
  };

  const onRestore = (item) =>
    act(item, () => restore(item.ref), `Restored to ${KINDS[item.kind].label === "Review photo" ? "pending review photos" : "pending"}.`);

  const onApprove = async (item) => {
    if (item.kind === "edit") {
      // Applying an edit changes the live product, so do it from the pending page
      await restore(item.ref);
      setItems((list) => list.filter((x) => x.ref.path !== item.ref.path));
      notify("Edit restored. Apply it from Pending Products.");
      navigate("/pending-products");
      return;
    }
    act(item, () => approveFromTrash(item.ref), "Approved and live on the site.");
  };

  const onDeleteForever = async (item) => {
    if (!(await confirmDialog("Delete this forever?", { detail: "It and its photos will be removed. This can't be undone." }))) return;
    act(item, () => deleteForever(item.ref, item.data), "Deleted forever.");
  };

  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow w-full max-w-3xl mx-auto px-4 py-8">
        <h1 className="page-title">Recently deleted</h1>
        <p className="text-ink-muted mt-1">
          Products, edits, recipes and review photos rejected in the last {TRASH_DAYS} days. Restore them to the
          pending queue, approve them, or delete them for good. After {TRASH_DAYS} days they're removed automatically.
        </p>

        {items !== null && trash.photosUnavailable && (
          <p className="mt-4 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-900">
            Rejected review photos can't be listed yet: the Firestore rule for reading review photos across all
            reviews hasn't been deployed. Products, edits and recipes are shown.
          </p>
        )}

        {items === null ? (
          <div className="py-16 flex justify-center" role="status" aria-label="Loading">
            <div className="w-8 h-8 rounded-full border-[3px] border-brand-100 border-t-brand-800 animate-spin" />
          </div>
        ) : items.length === 0 ? (
          <div className="card p-8 text-center mt-6">
            <EmptyIcon icon={Trash2} />
            <p className="text-ink-muted">Nothing here. Rejected items will show up here for {TRASH_DAYS} days.</p>
          </div>
        ) : (
          <ul className="mt-6 space-y-3">
            {items.map((item) => {
              const K = KINDS[item.kind];
              const Icon = K.icon;
              const photos = photoUrls(item.data);
              const left = daysLeft(item.data);
              const isBusy = busy[item.ref.path];
              return (
                <li key={item.ref.path} className="card p-4">
                  <div className="flex gap-3">
                    {photos[0] ? (
                      <img src={photos[0]} alt="" className="w-16 h-16 rounded-xl object-cover bg-cream-100 shrink-0" loading="lazy" />
                    ) : (
                      <span className="w-16 h-16 rounded-xl bg-cream-100 shrink-0 flex items-center justify-center text-ink-faint">
                        <Icon className="w-6 h-6" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 font-semibold text-ink-muted">
                          <Icon className="w-3.5 h-3.5" /> {K.label}
                        </span>
                        <span className={`font-semibold ${left <= 3 ? "text-red-700" : "text-ink-faint"}`}>
                          · {left === 0 ? "deleting soon" : `${left} day${left === 1 ? "" : "s"} left`}
                        </span>
                      </div>
                      <div className="font-semibold truncate mt-0.5">{titleOf(item)}</div>
                      {subtitleOf(item) && <div className="text-sm text-ink-muted truncate">{subtitleOf(item)}</div>}
                      {photos.length > 1 && <div className="text-xs text-ink-faint mt-0.5">{photos.length} photos</div>}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <button disabled={isBusy} onClick={() => onRestore(item)} className="btn-secondary h-9">
                      <RotateCcw className="w-4 h-4" /> Restore to pending
                    </button>
                    <button disabled={isBusy} onClick={() => onApprove(item)} className="btn-primary h-9">
                      <Check className="w-4 h-4" /> {item.kind === "edit" ? "Restore & apply…" : "Approve"}
                    </button>
                    <button
                      disabled={isBusy}
                      onClick={() => onDeleteForever(item)}
                      className="btn h-9 ml-auto text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" /> Delete forever
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-8 text-sm text-ink-muted flex flex-wrap gap-x-4 gap-y-1">
          <span>Pending queues:</span>
          <Link to="/pending-products" className="font-semibold text-brand-800 hover:underline">Products</Link>
          <Link to="/pending-recipes" className="font-semibold text-brand-800 hover:underline">Recipes</Link>
          <Link to="/pending-review-images" className="font-semibold text-brand-800 hover:underline">Review photos</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
