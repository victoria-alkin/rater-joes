import { useEffect, useState } from "react";
import { notify, confirmDialog } from "./feedback";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
  getDocs,
  getDoc,
  serverTimestamp
} from "firebase/firestore";
import { db } from "./firebase";
import { useAuth } from "./AuthContext";
import { useNavigate, Link } from "react-router-dom";
import { Check, Trash2, ExternalLink, ArrowRight, Inbox } from "lucide-react";
import EmptyIcon from "./EmptyIcon";
import { softReject, purgeExpiredOnce } from "./adminTrash";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { productCategories } from "./categories";

export default function PendingProducts() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [newProducts, setNewProducts] = useState([]);
  const [editProposals, setEditProposals] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckComplete, setAdminCheckComplete] = useState(false);

  useEffect(() => {
    if (adminCheckComplete && (!user || !isAdmin)) {
      navigate("/");
    }
  }, [user, isAdmin, adminCheckComplete, navigate]);

  useEffect(() => {
    const checkAdminStatus = async () => {
      if (!user) return;
      const userDoc = await getDoc(doc(db, "users", user.uid));
      setIsAdmin(userDoc.exists() && userDoc.data().isAdmin === true);
      setAdminCheckComplete(true);
    };
    checkAdminStatus();
  }, [user]);

  useEffect(() => {
    if (isAdmin) purgeExpiredOnce();
  }, [isAdmin]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    const q = query(collection(db, "products"), where("approved", "==", false));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data(), type: "new" })).filter((x) => !x.rejected);
      setNewProducts(list);
    });
    return () => unsubscribe();
  }, [user, isAdmin]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    const q = query(collection(db, "product_edits"), where("approved", "==", false));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs
        .map((doc) => ({ id: doc.id, ...doc.data(), type: "edit" }))
        .filter((x) => !x.rejected)
        // Oldest first, so several edits of one product read in the order they were made
        .sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
      setEditProposals(list);
    });
    return () => unsubscribe();
  }, [user, isAdmin]);

  // The current version of each product that has a pending edit, to show
  // what the edit changes
  const [currentById, setCurrentById] = useState({});
  useEffect(() => {
    const ids = [...new Set(editProposals.map((e) => e.productId))].filter((id) => id && !(id in currentById));
    if (!ids.length) return;
    Promise.all(ids.map((id) => getDoc(doc(db, "products", id)).then((d) => [id, d.exists() ? d.data() : null])))
      .then((entries) => setCurrentById((prev) => ({ ...prev, ...Object.fromEntries(entries) })))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editProposals]);

  // When one product has several edits, applying an older one after a newer
  // one replaces the newer changes (including photos). Dec 2026: the
  // Gingerbread House Kit lost its photos this way. Ask before doing that.
  const newerAppliedEdit = async (edit) => {
    const snap = await getDocs(query(collection(db, "product_edits"), where("productId", "==", edit.productId)));
    const mine = edit.createdAt?.seconds || 0;
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .find((e) => e.id !== edit.id && e.approved === true && !e.rejected && (e.createdAt?.seconds || 0) > mine);
  };

  const approveEdit = async (edit) => {
    const newer = await newerAppliedEdit(edit).catch(() => null);
    if (
      newer &&
      !(await confirmDialog("Apply this older edit?", {
        detail: `A newer edit of "${edit.name}" (submitted ${newer.createdAt?.toDate?.().toLocaleString() || "later"}) was already applied. Applying this older one will replace it, including its photos. You probably want "Discard" instead.`,
      }))
    )
      return;

    const refToProduct = doc(db, "products", edit.productId);
    const existingSnap = await getDoc(refToProduct);
  
    if (!existingSnap.exists()) {
      notify("The original product no longer exists.");
      return;
    }
  
    try {
      const existing = existingSnap.data();

      // Only use edit.images/thumbnailUrls if they are defined, otherwise preserve existing
      const images = Array.isArray(edit.images) ? edit.images : existing.images || [];
      const thumbnailUrls = Array.isArray(edit.thumbnailUrls) ? edit.thumbnailUrls : existing.thumbnailUrls || [];

      const updatePayload = {
        name: edit.name ?? existing.name ?? "",
        category: edit.category ?? existing.category ?? "",
        // Edits made before multi-category support have no list: keep the
        // product's current extra categories alongside the (new) main one
        categories: Array.isArray(edit.categories)
          ? edit.categories
          : productCategories({ ...existing, category: edit.category ?? existing.category }),
        image: edit.image ?? existing.image ?? "",
        images,
        description: edit.description ?? existing.description ?? "",
        seasonal: edit.seasonal ?? existing.seasonal ?? false,
        season: edit.season ?? existing.season ?? null,
        thumbnailUrls,
        newUntil: edit.newUntil ?? existing.newUntil ?? null,
        createdAt: existing.createdAt ?? null,
        addedBy: existing.addedBy ?? null,
        approved: true
      };
      await updateDoc(refToProduct, updatePayload);

      await updateDoc(doc(db, "product_edits", edit.id), { approved: true, appliedAt: serverTimestamp() });

      notify("Edit applied!");
      setEditProposals((prev) => prev.filter((e) => e.id !== edit.id));
    } catch (err) {
      console.error("❌ Failed to apply edit:", err);
      notify("Failed to apply edit.");
    }
  };  

  // Not deleted: moved to Recently deleted (/admin/deleted) for 30 days
  const rejectEdit = async (id) => {
    try {
      await softReject(doc(db, "product_edits", id));
      notify("Moved to Recently deleted. You can restore it for 30 days.");
    } catch (err) {
      console.error("Failed to discard edit:", err);
      notify("Failed to discard edit.");
    }
  };

  const approveProduct = async (id) => {
    try {
      await updateDoc(doc(db, "products", id), { approved: true });
      notify("Approved! It's now live.");
    } catch (err) {
      console.error("Failed to approve product:", err);
      notify("Sorry, that didn't work.", "error");
    }
  };

  const rejectProduct = async (id) => {
    try {
      await softReject(doc(db, "products", id));
      notify("Moved to Recently deleted. You can restore it for 30 days.");
    } catch (err) {
      console.error("Failed to delete product:", err);
      notify("Failed to delete product.");
    }
  };

  if (!user || !isAdmin) {
    return null; // redirected home above
  }

  const nothing = !newProducts.length && !editProposals.length;

  return (
    <div className="page">
      <Navbar />

      <main className="flex-grow w-full max-w-3xl mx-auto px-4 py-6 sm:py-10">
        <h1 className="page-title">Suggested edits</h1>
        <p className="text-ink-muted mt-1">
          Changes people suggested to products someone else added. Edits by the person who added a product go live
          straight away (see <Link to="/admin/activity" className="text-brand-800 font-semibold hover:underline">New on the site</Link>).
        </p>

        {nothing && (
          <div className="card p-8 text-center mt-6">
            <EmptyIcon icon={Inbox} />
            <p className="text-ink-muted">All caught up. Nothing is waiting for review.</p>
          </div>
        )}

        {newProducts.length > 0 && (
          <section className="mt-6">
            <h2 className="section-title mb-3">
              New products <span className="text-ink-faint font-sans text-base font-medium">{newProducts.length}</span>
            </h2>
            <div className="space-y-4">
              {newProducts.map((item) => (
                <article key={item.id} className="card p-4 sm:p-5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-brand-700">
                    {productCategories(item).join(" · ")}
                  </div>
                  <h3 className="font-display text-xl font-semibold mt-0.5">{item.name}</h3>
                  <Submitted by={item.addedBy} at={item.createdAt} />
                  <Labels item={item} />
                  {item.description && <p className="text-[15px] mt-2">{item.description}</p>}
                  <Photos urls={item.images?.length ? item.images : item.image ? [item.image] : []} name={item.name} />
                  <div className="flex gap-2 mt-4">
                    <button onClick={() => approveProduct(item.id)} className="btn-primary h-10 px-5">
                      <Check className="w-4 h-4" /> Approve
                    </button>
                    <button onClick={() => rejectProduct(item.id)} className="btn-secondary h-10 text-red-700">
                      <Trash2 className="w-4 h-4" /> Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {editProposals.length > 0 && (
          <section className="mt-8">
            <h2 className="section-title mb-3">
              Suggested edits <span className="text-ink-faint font-sans text-base font-medium">{editProposals.length}</span>
            </h2>
            <div className="space-y-4">
              {editProposals.map((item) => {
                const current = currentById[item.productId];
                const same = editProposals.filter((e) => e.productId === item.productId);
                const n = same.indexOf(item) + 1;
                return (
                  <article key={item.id} className="card p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-display text-xl font-semibold">{current?.name || item.name}</h3>
                        <Submitted by={item.editedBy} at={item.createdAt} />
                      </div>
                      <Link
                        to={`/products/${item.productId}`}
                        target="_blank"
                        className="btn-ghost btn-sm h-8 shrink-0 text-brand-800"
                      >
                        View product <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>

                    {same.length > 1 && (
                      <p className="text-sm rounded-lg bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2 mt-3">
                        This product has {same.length} pending edits; this is edit {n} of {same.length}
                        {n < same.length ? " (older)" : " (newest)"}. Approving one replaces the product's details
                        and photos, so approve only the version you want and discard the rest.
                      </p>
                    )}

                    {current === undefined ? (
                      <p className="text-sm text-ink-muted mt-3">Loading the current version…</p>
                    ) : current === null ? (
                      <p className="text-sm text-red-700 mt-3">The product this edit is for no longer exists.</p>
                    ) : (
                      <Changes current={current} edit={item} />
                    )}

                    <div className="flex gap-2 mt-4">
                      <button onClick={() => approveEdit(item)} className="btn-primary h-10 px-5">
                        <Check className="w-4 h-4" /> Apply edit
                      </button>
                      <button onClick={() => rejectEdit(item.id)} className="btn-secondary h-10 text-red-700">
                        <Trash2 className="w-4 h-4" /> Discard
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}

function Submitted({ by, at }) {
  const d = at?.toDate ? at.toDate() : null;
  if (!by && !d) return null;
  return (
    <p className="text-xs text-ink-faint mt-0.5">
      {by && <>From {by}</>}
      {by && d && " · "}
      {d && d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
    </p>
  );
}

const isNewNow = (p) => !!p?.newUntil && new Date(p.newUntil) > new Date();

function Labels({ item }) {
  const tags = [];
  if (isNewNow(item)) tags.push("New");
  if (item.seasonal && item.season) tags.push(`Seasonal: ${item.season}`);
  if (!tags.length) return null;
  return (
    <div className="flex gap-1.5 mt-2">
      {tags.map((t) => (
        <span key={t} className="px-2 py-0.5 rounded-full bg-cream-100 text-xs font-medium">
          {t}
        </span>
      ))}
    </div>
  );
}

function Photos({ urls, name, faded = false }) {
  if (!urls?.length) return <p className="text-sm text-ink-faint mt-2">No photos</p>;
  return (
    <div className="flex gap-2 overflow-x-auto no-scrollbar mt-3">
      {urls.map((url, i) => (
        <a key={i} href={url} target="_blank" rel="noreferrer" className="shrink-0">
          <img
            src={url}
            alt={`${name} ${i + 1}`}
            loading="lazy"
            className={`w-24 h-24 sm:w-28 sm:h-28 object-cover rounded-xl border border-cream-200 ${faded ? "opacity-60" : ""}`}
          />
        </a>
      ))}
    </div>
  );
}

// Side-by-side of only the fields the edit changes
export function Changes({ current, edit }) {
  const rows = [];
  const text = (v) => (v || "").trim();
  if (text(edit.name) !== text(current.name)) rows.push(["Name", current.name, edit.name]);
  const catsBefore = productCategories(current).join(" · ");
  const catsAfter = productCategories(edit).join(" · ");
  if (catsBefore !== catsAfter) rows.push(["Categories", catsBefore, catsAfter]);
  if (text(edit.description) !== text(current.description))
    rows.push(["Description", current.description || "(none)", edit.description || "(none)"]);
  const seasonOf = (p) => (p.seasonal && p.season ? p.season : "Not seasonal");
  if (seasonOf(edit) !== seasonOf(current)) rows.push(["Seasonal", seasonOf(current), seasonOf(edit)]);
  if (isNewNow(edit) !== isNewNow(current))
    rows.push(["New badge", isNewNow(current) ? "On" : "Off", isNewNow(edit) ? "On" : "Off"]);

  const before = current.images?.length ? current.images : current.image ? [current.image] : [];
  const after = Array.isArray(edit.images) ? edit.images : before;
  const added = after.filter((u) => !before.includes(u)).length;
  const removed = before.filter((u) => !after.includes(u)).length;
  const reordered = !added && !removed && after.join() !== before.join();
  const photoNote = [
    added && `${added} added`,
    removed && `${removed} removed`,
    reordered && "reordered",
  ].filter(Boolean).join(", ");

  if (!rows.length && !photoNote) {
    return <p className="text-sm text-ink-muted mt-3">No changes from the current version.</p>;
  }

  return (
    <div className="mt-3">
      <div className="text-xs font-semibold uppercase tracking-wider text-ink-faint mb-2">What changed</div>
      <dl className="rounded-xl border border-cream-200 divide-y divide-cream-100 text-sm">
        {rows.map(([label, a, b]) => (
          <div key={label} className="p-3 sm:grid sm:grid-cols-[7rem_1fr] sm:gap-3">
            <dt className="font-semibold">{label}</dt>
            <dd className="mt-1 sm:mt-0 flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="line-through text-ink-faint">{a}</span>
              <ArrowRight className="w-3.5 h-3.5 text-ink-faint self-center" />
              <span className="font-medium text-green-800">{b}</span>
            </dd>
          </div>
        ))}
        {photoNote && (
          <div className="p-3 sm:grid sm:grid-cols-[7rem_1fr] sm:gap-3">
            <dt className="font-semibold">Photos</dt>
            <dd className="mt-1 sm:mt-0">
              <span className="text-green-800 font-medium">{photoNote}</span>
              <div className="text-xs text-ink-faint mt-2">Now</div>
              <Photos urls={before} name={current.name} faded />
              <div className="text-xs text-ink-faint mt-2">After this edit</div>
              <Photos urls={after} name={edit.name} />
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}
