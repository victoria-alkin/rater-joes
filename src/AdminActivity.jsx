// Admin: "New on the site". Products, recipes, reviews, chat posts and
// comments now go live straight away, so this page lists everything added
// since the admin last checked (or the last day / week), with a Remove button
// on each. "Mark all as checked" saves the time on the admin's user doc
// (activityCheckedAt), so the next visit starts from there.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  collection,
  collectionGroup,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  Package,
  Pencil,
  ChefHat,
  Star,
  MessageSquare,
  MessageCircle,
  Trash2,
  Undo2,
  ExternalLink,
  CheckCheck,
  Inbox,
  Clock,
  Check,
} from "lucide-react";
import { db } from "./firebase";
import { useAuth } from "./AuthContext";
import { notify, confirmDialog } from "./feedback";
import { deleteForever } from "./adminTrash";
import { loadProducts, refreshProducts } from "./productIndex";
import { productCategories } from "./categories";
import { Changes } from "./PendingProducts";
import EmptyIcon from "./EmptyIcon";
import Navbar from "./Navbar";
import Footer from "./Footer";

const DAY = 24 * 60 * 60 * 1000;
const SHOW = 8; // per section, before "Show all"

const SECTIONS = [
  { kind: "product", label: "Products", one: "product", icon: Package },
  { kind: "edit", label: "Edits by the person who added the product", one: "edit", many: "edits", icon: Pencil },
  { kind: "recipe", label: "Recipes", one: "recipe", icon: ChefHat },
  { kind: "review", label: "Reviews", one: "review", icon: Star },
  { kind: "post", label: "Chat posts", one: "chat post", icon: MessageSquare },
  { kind: "comment", label: "Comments", one: "comment", icon: MessageCircle },
];

const ms = (ts) => (ts?.toMillis ? ts.toMillis() : 0);

function when(ts) {
  const d = ts?.toDate ? ts.toDate() : null;
  if (!d) return "just now";
  return d.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

// Who added it. Public documents only hold a user id (never an email), so
// look the person up in their profile, which only admins can read.
function byName(d, people) {
  const p = people?.[d.userId || d.addedByUid || d.editedByUid];
  const name = d.nickname || p?.nickname;
  if (name && p?.email) return `${name} (${p.email})`;
  return name || p?.email || d.editedBy || "Anonymous";
}

/** Everything added at or after `since`, grouped by kind, newest first. */
async function loadActivity(since) {
  const after = Timestamp.fromMillis(since);
  const recent = (ref, field = "createdAt") => getDocs(query(ref, where(field, ">=", after)));
  const [products, edits, recipes, reviews, posts, comments, names, people] = await Promise.all([
    recent(collection(db, "products")),
    recent(collection(db, "product_edits")),
    recent(collection(db, "recipes")),
    recent(collection(db, "reviews")),
    recent(collection(db, "chat_posts")),
    recent(collectionGroup(db, "comments")).catch((err) => {
      console.warn("Couldn't load comments (index still building?):", err);
      return { docs: [], failed: true };
    }),
    loadProducts().then((list) => Object.fromEntries(list.map((p) => [p.id, p.name]))),
    getDocs(collection(db, "users"))
      .then((s) => Object.fromEntries(s.docs.map((d) => [d.id, { nickname: d.data().nickname, email: d.data().email }])))
      .catch(() => ({})),
  ]);
  const rows = (snap) => snap.docs.map((d) => ({ id: d.id, ref: d.ref, data: d.data() }));
  const newest = (list) => list.sort((a, b) => ms(b.data.createdAt) - ms(a.data.createdAt));

  // Review photos live in a subcollection
  const reviewRows = rows(reviews);
  await Promise.all(
    reviewRows.map(async (r) => {
      const imgs = await getDocs(collection(db, "reviews", r.id, "images")).catch(() => ({ docs: [] }));
      r.photos = imgs.docs.map((d) => ({ ref: d.ref, data: d.data() })).filter((p) => !p.data.rejected);
    })
  );

  return {
    product: newest(rows(products).filter((x) => x.data.approved === true && !x.data.rejected)),
    edit: newest(rows(edits).filter((x) => x.data.autoApplied && !x.data.reverted)),
    recipe: newest(rows(recipes).filter((x) => x.data.approved === true && !x.data.rejected)),
    review: newest(reviewRows),
    post: newest(rows(posts)),
    comment: newest(
      rows(comments).map((x) => {
        const [parent, parentId] = x.ref.path.split("/");
        return { ...x, parent, parentId };
      })
    ),
    names,
    people,
    commentsFailed: !!comments.failed,
  };
}

export default function AdminActivity() {
  const { user, userProfile, authReady } = useAuth();
  const navigate = useNavigate();
  const isAdmin = userProfile?.isAdmin === true;

  const [checkedAt, setCheckedAt] = useState(undefined); // undefined = loading, null = never
  const [range, setRange] = useState("since");
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(null);
  const [pendingSuggestions, setPendingSuggestions] = useState(0);
  const [expanded, setExpanded] = useState({});
  const [showChecked, setShowChecked] = useState({});

  useEffect(() => {
    if (!authReady) return;
    if (!user) navigate("/");
    else if (userProfile && !isAdmin) navigate("/");
  }, [authReady, user, userProfile, isAdmin, navigate]);

  useEffect(() => {
    if (!isAdmin) return;
    getDoc(doc(db, "users", user.uid))
      .then((s) => setCheckedAt(s.data()?.activityCheckedAt?.toMillis?.() ?? null))
      .catch(() => setCheckedAt(null));
    getDocs(query(collection(db, "product_edits"), where("approved", "==", false)))
      .then((s) => setPendingSuggestions(s.docs.filter((d) => !d.data().rejected).length))
      .catch(() => {});
  }, [isAdmin, user]);

  // Never checked before: start with the last week
  const since = useMemo(() => {
    if (range === "day") return Date.now() - DAY;
    if (range === "week") return Date.now() - 7 * DAY;
    return checkedAt ?? Date.now() - 7 * DAY;
  }, [range, checkedAt]);

  const reload = useCallback(() => {
    if (checkedAt === undefined) return;
    setData(null);
    loadActivity(since)
      .then(setData)
      .catch((err) => {
        console.error("Couldn't load new activity:", err);
        notify("Couldn't load new activity.", "error");
        setData({ product: [], edit: [], recipe: [], review: [], post: [], comment: [], names: {} });
      });
  }, [since, checkedAt]);

  useEffect(() => {
    if (isAdmin) reload();
  }, [isAdmin, reload]);

  // Tick off one item: saved on the item itself (adminChecked), so it stays
  // ticked for every admin and on every device
  const toggleChecked = async (kind, item) => {
    const next = !item.data.adminChecked;
    const patch = (on) =>
      setData((d) => ({
        ...d,
        [kind]: d[kind].map((x) => (x.id === item.id ? { ...x, data: { ...x.data, adminChecked: on } } : x)),
      }));
    patch(next);
    try {
      await updateDoc(item.ref, next ? { adminChecked: true } : { adminChecked: deleteField() });
    } catch (err) {
      console.error("Couldn't mark as checked:", err);
      patch(!next);
      notify("Sorry, that didn't work.", "error");
    }
  };

  const drop = (kind, id) => setData((d) => ({ ...d, [kind]: d[kind].filter((x) => x.id !== id) }));

  const run = async (item, kind, fn, done) => {
    setBusy(item.id);
    try {
      await fn();
      drop(kind, item.id);
      if (done) notify(done);
    } catch (err) {
      console.error("Admin action failed:", err);
      notify("Sorry, that didn't work.", "error");
    } finally {
      setBusy(null);
    }
  };

  // Products and recipes go to Recently deleted (restorable for 30 days)
  const softRemove = (ref) => updateDoc(ref, { approved: false, rejected: true, rejectedAt: serverTimestamp() });

  const actions = {
    product: async (item) => {
      if (!(await confirmDialog(`Remove "${item.data.name}" from the site?`, { detail: "It moves to Recently deleted, where you can restore it for 30 days.", confirmLabel: "Remove" }))) return;
      run(item, "product", async () => {
        await softRemove(item.ref);
        refreshProducts();
      }, "Removed. It's in Recently deleted for 30 days.");
    },
    recipe: async (item) => {
      if (!(await confirmDialog(`Remove the recipe "${item.data.title}"?`, { detail: "It moves to Recently deleted, where you can restore it for 30 days.", confirmLabel: "Remove" }))) return;
      run(item, "recipe", () => softRemove(item.ref), "Removed. It's in Recently deleted for 30 days.");
    },
    edit: async (item) => {
      const name = item.data.before?.name || item.data.name;
      if (!item.data.before) return notify("This edit has no saved earlier version to go back to.", "error");
      if (!(await confirmDialog(`Undo this edit to "${name}"?`, { detail: "The product goes back to how it was before this edit. Any later edits to it are undone too.", confirmLabel: "Undo edit" }))) return;
      run(item, "edit", async () => {
        await updateDoc(doc(db, "products", item.data.productId), { ...item.data.before, updatedAt: serverTimestamp() });
        await updateDoc(item.ref, { reverted: true, revertedAt: serverTimestamp() });
        refreshProducts();
      }, "Edit undone.");
    },
    review: async (item) => {
      if (!(await confirmDialog("Delete this review?", { detail: "This deletes the review and its photos. It can't be undone.", confirmLabel: "Delete" }))) return;
      run(item, "review", async () => {
        for (const p of item.photos || []) await deleteForever(p.ref, p.data);
        await deleteDoc(item.ref);
      }, "Review deleted.");
    },
    post: async (item) => {
      if (!(await confirmDialog("Delete this chat post?", { detail: "This deletes the post, its comments and photos. It can't be undone.", confirmLabel: "Delete" }))) return;
      run(item, "post", async () => {
        const comments = await getDocs(collection(db, "chat_posts", item.id, "comments"));
        for (const c of comments.docs) await deleteForever(c.ref, c.data());
        await deleteForever(item.ref, item.data);
        setData((d) => ({ ...d, comment: d.comment.filter((c) => c.parentId !== item.id) }));
      }, "Post deleted.");
    },
    comment: async (item) => {
      if (!(await confirmDialog("Delete this comment?", { detail: "It can't be undone.", confirmLabel: "Delete" }))) return;
      run(item, "comment", () => deleteForever(item.ref, item.data), "Comment deleted.");
    },
  };

  const markChecked = async () => {
    try {
      await setDoc(doc(db, "users", user.uid), { activityCheckedAt: serverTimestamp() }, { merge: true });
      setCheckedAt(Date.now());
      setRange("since");
      notify("All caught up. Next time you'll see only what's new after now.");
    } catch (err) {
      console.error(err);
      notify("Sorry, that didn't work.", "error");
    }
  };

  if (!user || !isAdmin) return null;

  // Items not ticked off yet, and the ones that are
  const todo = (kind) => data[kind].filter((x) => !x.data.adminChecked);
  const done = (kind) => data[kind].filter((x) => x.data.adminChecked);
  const total = data ? SECTIONS.reduce((n, s) => n + todo(s.kind).length, 0) : 0;
  const doneTotal = data ? SECTIONS.reduce((n, s) => n + done(s.kind).length, 0) : 0;
  const sinceLabel = checkedAt ? `Since you last checked (${when(Timestamp.fromMillis(checkedAt))})` : "Since you last checked";

  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow w-full max-w-3xl mx-auto px-4 py-6 sm:py-10">
        <h1 className="page-title">New on the site</h1>
        <p className="text-ink-muted mt-1">
          Everything people added goes live straight away. Look it over here and remove anything that doesn't belong.
        </p>

        <div className="flex flex-wrap gap-2 mt-4" role="radiogroup" aria-label="Show">
          {[
            ["since", checkedAt ? "Since last check" : "Since last check (past week)"],
            ["day", "Last 24 hours"],
            ["week", "Last 7 days"],
          ].map(([k, label]) => (
            <button key={k} role="radio" aria-checked={range === k} onClick={() => setRange(k)} className={`chip ${range === k ? "chip-active" : ""}`}>
              {label}
            </button>
          ))}
        </div>
        {range === "since" && checkedAt && <p className="text-xs text-ink-faint mt-2">{sinceLabel}</p>}

        {pendingSuggestions > 0 && (
          <Link
            to="/pending-products"
            className="mt-4 flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 text-sm hover:bg-amber-100"
          >
            <Clock className="w-4 h-4 shrink-0" />
            <span className="flex-1">
              {pendingSuggestions} suggested edit{pendingSuggestions === 1 ? "" : "s"} to other people's products{" "}
              {pendingSuggestions === 1 ? "is" : "are"} waiting for you.
            </span>
            <span className="font-semibold">Review</span>
          </Link>
        )}

        {!data ? (
          <div className="py-16 flex justify-center" role="status" aria-label="Loading">
            <div className="w-8 h-8 rounded-full border-[3px] border-brand-100 border-t-brand-800 animate-spin" />
          </div>
        ) : (
          <>
            {/* Summary */}
            <div className="card p-4 mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
              {total === 0 ? (
                <span className="text-ink-muted text-sm">
                  {doneTotal ? `Nothing left to check (${doneTotal} ticked off).` : "Nothing new."}
                </span>
              ) : (
                SECTIONS.filter((s) => todo(s.kind).length).map((s) => {
                  const n = todo(s.kind).length;
                  return (
                    <a key={s.kind} href={`#new-${s.kind}`} className="inline-flex items-center gap-1.5 text-sm hover:underline">
                      <s.icon className="w-4 h-4 text-brand-700" />
                      <span className="font-semibold">{n}</span> {n === 1 ? s.one : s.many || s.label.toLowerCase()}
                    </a>
                  );
                })
              )}
              <button onClick={markChecked} className="btn-primary btn-sm h-9 ml-auto">
                <CheckCheck className="w-4 h-4" /> Mark all as checked
              </button>
            </div>
            {data.commentsFailed && (
              <p className="text-sm text-amber-800 mt-3">Comments couldn't be loaded yet (their search index may still be building). Try again in a few minutes.</p>
            )}

            {total === 0 && !doneTotal && (
              <div className="card p-8 text-center mt-5">
                <EmptyIcon icon={Inbox} />
                <p className="text-ink-muted">All caught up. Nothing was added in this period.</p>
              </div>
            )}

            {SECTIONS.map((s) => {
              const open = todo(s.kind);
              const ticked = done(s.kind);
              if (!open.length && !ticked.length) return null;
              const list = [...open, ...(showChecked[s.kind] ? ticked : [])];
              const shown = expanded[s.kind] ? list : list.slice(0, SHOW);
              return (
                <section key={s.kind} id={`new-${s.kind}`} className="mt-8 scroll-mt-24">
                  <div className="flex items-baseline justify-between gap-3 mb-3">
                    <h2 className="section-title flex items-center gap-2">
                      <s.icon className="w-5 h-5 text-brand-700" /> {s.label}
                      <span className="text-ink-faint font-sans text-base font-medium">{open.length}</span>
                    </h2>
                    {ticked.length > 0 && (
                      <button
                        onClick={() => {
                          // Checked items go after the rest, so open the whole list to show them
                          if (!showChecked[s.kind]) setExpanded((e) => ({ ...e, [s.kind]: true }));
                          setShowChecked((v) => ({ ...v, [s.kind]: !v[s.kind] }));
                        }}
                        className="text-sm font-medium text-ink-muted hover:text-ink hover:underline shrink-0"
                      >
                        {showChecked[s.kind] ? "Hide checked" : `Show ${ticked.length} checked`}
                      </button>
                    )}
                  </div>
                  {list.length ? (
                    <div className="card divide-y divide-cream-100 overflow-hidden">
                      {shown.map((item) => (
                        <Item
                          key={item.id}
                          kind={s.kind}
                          item={item}
                          names={data.names}
                          people={data.people}
                          busy={busy === item.id}
                          onRemove={() => actions[s.kind](item)}
                          onCheck={() => toggleChecked(s.kind, item)}
                        />
                      ))}
                      {!expanded[s.kind] && list.length > SHOW && (
                        <button
                          onClick={() => setExpanded((e) => ({ ...e, [s.kind]: true }))}
                          className="w-full py-3 text-sm font-semibold text-brand-800 hover:bg-cream"
                        >
                          Show all {list.length}
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-ink-muted inline-flex items-center gap-1.5">
                      <Check className="w-4 h-4 text-green-700" /> All checked
                    </p>
                  )}
                </section>
              );
            })}
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}

function Thumbs({ urls }) {
  const list = (urls || []).filter(Boolean);
  if (!list.length) return null;
  return (
    <div className="flex gap-1.5 overflow-x-auto no-scrollbar mt-2">
      {list.map((u, i) => (
        <a key={i} href={u} target="_blank" rel="noreferrer" className="shrink-0">
          <img src={u} alt="" loading="lazy" className="w-14 h-14 object-cover rounded-lg border border-cream-200" />
        </a>
      ))}
    </div>
  );
}

function Item({ kind, item, names, people, busy, onRemove, onCheck }) {
  const d = item.data;
  let title = null;
  let body = null;
  let link = null;
  let photos = [];
  let removeLabel = "Delete";
  let RemoveIcon = Trash2;

  if (kind === "product") {
    title = d.name;
    body = (
      <>
        <div className="text-xs font-semibold uppercase tracking-wider text-brand-700">{productCategories(d).join(" · ")}</div>
        {d.description && <p className="text-sm text-ink-muted mt-0.5 line-clamp-2">{d.description}</p>}
      </>
    );
    photos = d.images?.length ? d.images : d.image ? [d.image] : [];
    link = `/products/${item.id}`;
    removeLabel = "Remove";
  } else if (kind === "edit") {
    title = d.before?.name || d.name;
    body = d.before ? <Changes current={d.before} edit={d} /> : null;
    link = `/products/${d.productId}`;
    removeLabel = "Undo edit";
    RemoveIcon = Undo2;
  } else if (kind === "recipe") {
    title = d.title;
    body = d.description && <p className="text-sm mt-1 line-clamp-3">{d.description}</p>;
    photos = d.images || [];
    link = `/recipes/${item.id}`;
    removeLabel = "Remove";
  } else if (kind === "review") {
    title = names[d.productId] ? `Review of ${names[d.productId]}` : "Review";
    body = (
      <>
        <div className="flex items-center gap-0.5 mt-1" aria-label={`${d.rating} stars`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} className={`w-4 h-4 ${n <= d.rating ? "fill-amber-400 text-amber-400" : "text-cream-300"}`} />
          ))}
        </div>
        {d.text && <p className="text-sm mt-1 line-clamp-4 whitespace-pre-line">{d.text}</p>}
      </>
    );
    photos = (item.photos || []).map((p) => p.data.url);
    link = `/products/${d.productId}#reviews`;
  } else if (kind === "post") {
    body = d.text && <p className="text-sm line-clamp-4 whitespace-pre-line">{d.text}</p>;
    photos = d.images || [];
    link = `/chat?post=${item.id}`;
  } else if (kind === "comment") {
    const onRecipe = item.parent === "recipes";
    title = onRecipe ? "On a recipe" : d.replyTo ? `Reply to ${d.replyToName || "a comment"} in chat` : "Comment in chat";
    body = d.text && <p className="text-sm mt-1 line-clamp-4 whitespace-pre-line">{d.text}</p>;
    photos = d.image ? [d.image] : [];
    link = onRecipe ? `/recipes/${item.parentId}` : `/chat?post=${item.parentId}`;
  }

  return (
    <article className={`px-4 py-3 ${d.adminChecked ? "bg-cream/60" : ""}`}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          {title && (
            <h3 className={`font-semibold leading-snug ${d.adminChecked ? "text-ink-muted" : ""}`}>{title}</h3>
          )}
          <p className="text-xs text-ink-faint mt-0.5">
            {byName(d, people)} · {when(d.createdAt)}
          </p>
          {body && <div className="mt-1">{body}</div>}
          <Thumbs urls={photos} />
        </div>
        <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1 shrink-0">
          <button
            onClick={onCheck}
            aria-pressed={!!d.adminChecked}
            className={`btn-sm h-8 px-2.5 rounded-full inline-flex items-center gap-1 text-sm font-semibold transition ${
              d.adminChecked
                ? "bg-green-50 text-green-800 hover:bg-green-100"
                : "text-green-800 hover:bg-green-50"
            }`}
            title={d.adminChecked ? "Checked. Tap to undo" : "Mark as checked"}
          >
            <Check className="w-4 h-4" /> {d.adminChecked ? "Checked" : "Check"}
          </button>
          <Link to={link} target="_blank" className="btn-ghost btn-sm h-8 px-2.5 text-brand-800" title="Open in a new tab">
            Open <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          <button onClick={onRemove} disabled={busy} className="btn-ghost btn-sm h-8 px-2.5 text-red-700 hover:bg-red-50">
            <RemoveIcon className="w-4 h-4" /> {busy ? "Working…" : removeLabel}
          </button>
        </div>
      </div>
    </article>
  );
}
