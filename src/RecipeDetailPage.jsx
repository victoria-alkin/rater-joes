import { useEffect, useState, useMemo } from "react";
import { notify, confirmDialog } from "./feedback";
import {
  Heart,
  Link2,
  Share2,
  Pencil,
  Trash2,
  ChevronLeft,
  Check,
  Send,
  ChefHat,
  ShoppingBasket,
} from "lucide-react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useUpLink } from "./navHistory";
import {
  doc,
  getDoc,
  collection,
  getDocs,
  addDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  serverTimestamp,
  deleteDoc,
  documentId,
} from "firebase/firestore";
import { db } from "./firebase";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { useAuth } from "./AuthContext";
import { FacebookShareButton, TwitterShareButton, FacebookIcon, TwitterIcon, WhatsappIcon } from "react-share";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";
import { Swiper, SwiperSlide } from "swiper/react";
import { Pagination, Navigation } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import { Helmet } from "react-helmet-async";
import { saveRecipe, unsaveRecipe, getSavedRecipeIds } from "./utils/savedListUtils";
import LazyImage from "./LazyImage";
import EmptyIcon from "./EmptyIcon";
import { parseRecipeText } from "./recipeText";
import { MentionInput, ProductMentionText, addTag, tagsInText } from "./ProductMentions";
import { cardImageUrl } from "./utils/cardImage";

function UniversalWhatsappShareButton({ url }) {
  const handleClick = (e) => {
    e.preventDefault();
    const text = encodeURIComponent(url + " ");
    window.location.href = `whatsapp://send?text=${text}`;
    setTimeout(() => window.open(`https://wa.me/?text=${text}`, "_blank"), 1500);
  };
  return (
    <button onClick={handleClick} className="active:scale-95 transition" title="Share on WhatsApp">
      <WhatsappIcon size={36} round />
    </button>
  );
}

function formatDate(ts) {
  const d = ts?.toDate ? ts.toDate() : null;
  return d ? d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "";
}

function Avatar({ name, size = "w-8 h-8 text-xs" }) {
  return (
    <span
      className={`${size} shrink-0 rounded-full bg-brand-50 text-brand-800 font-semibold flex items-center justify-center`}
      aria-hidden="true"
    >
      {(name || "?").charAt(0).toUpperCase()}
    </span>
  );
}

export default function RecipeDetailPage() {
  const navigate = useNavigate();
  const upToRecipes = useUpLink("/recipes");
  const { id } = useParams();
  const { user, userProfile } = useAuth();
  const isAdmin = userProfile?.isAdmin ?? false;

  const [recipe, setRecipe] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [taggedProducts, setTaggedProducts] = useState([]);
  const [commentText, setCommentText] = useState("");
  const [commentTags, setCommentTags] = useState([]);
  const [posting, setPosting] = useState(false);
  const [comments, setComments] = useState([]);
  const [copied, setCopied] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [isSaved, setIsSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showLoginMessage, setShowLoginMessage] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Social share links go through the preview app so link previews show the recipe
  const shareUrl = `https://rater-joes-next.vercel.app/recipe/${id}`;
  const pageUrl = `${window.location.origin}/recipes/${id}`;

  useEffect(() => {
    let cancelled = false;
    setRecipe(null);
    setNotFound(false);
    (async () => {
      try {
        const snapshot = await getDoc(doc(db, "recipes", id));
        if (cancelled) return;
        if (!snapshot.exists()) {
          setNotFound(true);
          return;
        }
        const data = snapshot.data();
        setRecipe(data);

        // Load only the products this recipe tags (not the whole catalog)
        const ids = (data.productIds || []).filter(Boolean);
        const found = [];
        for (let i = 0; i < ids.length; i += 30) {
          const snap = await getDocs(
            query(collection(db, "products"), where(documentId(), "in", ids.slice(i, i + 30)))
          );
          snap.forEach((d) => found.push({ id: d.id, ...d.data() }));
        }
        if (!cancelled) {
          // keep the recipe's tag order
          setTaggedProducts(ids.map((pid) => found.find((p) => p.id === pid)).filter(Boolean));
        }
      } catch (err) {
        console.error("Failed to load recipe:", err);
        if (!cancelled) setNotFound(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const q = query(collection(db, "recipes", id, "comments"), orderBy("createdAt", "asc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setComments(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => unsubscribe();
  }, [id]);

  useEffect(() => {
    if (!user || !recipe) {
      setIsSaved(false);
      return;
    }
    let ignore = false;
    getSavedRecipeIds(user.uid).then((ids) => {
      if (!ignore) setIsSaved(ids.includes(id));
    });
    return () => {
      ignore = true;
    };
  }, [user, recipe, id]);

  const sections = useMemo(() => parseRecipeText(recipe?.steps), [recipe?.steps]);
  const sideBySide =
    sections.length === 2 && sections[0].kind !== "numbered" && sections[1].kind === "numbered";

  const handleSubmitComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || !user || posting) return;
    setPosting(true);
    try {
      await addDoc(collection(db, "recipes", id, "comments"), {
        text: commentText.trim(),
        taggedProducts: tagsInText(commentText, commentTags),
        createdAt: serverTimestamp(),
        userId: user.uid,
        nickname: userProfile?.nickname || null,
      });
      setCommentText("");
      setCommentTags([]);
    } catch (err) {
      console.error("Failed to post comment:", err);
      notify("Sorry, your comment couldn't be posted. Please try again.");
    } finally {
      setPosting(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!(await confirmDialog("Are you sure you want to delete this comment?"))) return;
    try {
      await deleteDoc(doc(db, "recipes", id, "comments", commentId));
    } catch (err) {
      console.error("Failed to delete comment:", err);
      notify("Failed to delete comment.");
    }
  };

  const handleToggleSave = async () => {
    if (!user) {
      setShowLoginMessage(true);
      return;
    }
    setSaving(true);
    try {
      if (isSaved) {
        await unsaveRecipe(user.uid, id);
        setIsSaved(false);
      } else {
        await saveRecipe(user.uid, id);
        setIsSaved(true);
      }
    } catch (e) {
      notify("Failed to update saved status.");
    } finally {
      setSaving(false);
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: recipe.title, url: shareUrl });
      } catch {
        // share sheet dismissed
      }
    } else {
      setShareOpen((o) => !o);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(pageUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDeleteRecipe = async () => {
    if (!(await confirmDialog("Are you sure you want to delete this recipe?"))) return;
    setDeleting(true);
    try {
      const { ref, deleteObject } = await import("firebase/storage");
      const { getStorage } = await import("./firebase");
      const storage = await getStorage();
      // 1. Delete all recipe images
      for (const url of recipe.images || []) {
        try {
          const oIndex = url.indexOf("/o/");
          if (oIndex === -1) continue; // not a Firebase Storage URL
          const pathPart = url.substring(oIndex + 3).split("?")[0];
          if (!pathPart) continue;
          await deleteObject(ref(storage, decodeURIComponent(pathPart)));
        } catch (imgErr) {
          // Only admins can delete stored photos; a leftover file is harmless
          console.warn("Couldn't delete image from storage:", url, imgErr);
        }
      }
      // 2. Delete all comments
      try {
        const commentSnap = await getDocs(collection(db, "recipes", id, "comments"));
        await Promise.all(commentSnap.docs.map((d) => deleteDoc(d.ref)));
      } catch (commentErr) {
        console.error("Failed to delete comments:", commentErr);
        notify("Failed to delete comments. Aborting deletion.");
        setDeleting(false);
        return;
      }
      // 3. Delete the recipe itself
      try {
        await deleteDoc(doc(db, "recipes", id));
      } catch (docErr) {
        if (docErr.code === "permission-denied") {
          notify("Permission denied. You do not have rights to delete this recipe.");
        } else if (docErr.code === "not-found") {
          notify("Recipe not found. It may have already been deleted.");
        } else {
          notify("Failed to delete recipe: " + docErr.message);
        }
        setDeleting(false);
        return;
      }
      notify("Recipe deleted.");
      navigate("/recipes");
    } catch (err) {
      console.error("Unexpected error during deletion:", err);
      notify("Unexpected error during deletion: " + (err.message || err));
      setDeleting(false);
    }
  };

  const helmet = (
    <Helmet>
      <title>{recipe?.title || "Recipe"}</title>
      <meta property="og:title" content={recipe?.title || ""} />
      <meta property="og:description" content={recipe?.description || ""} />
      <meta property="og:image" content={recipe?.images?.[0] || ""} />
      <meta property="og:url" content={typeof window !== "undefined" ? window.location.href : ""} />
      <meta property="og:type" content="website" />
    </Helmet>
  );

  if (notFound) {
    return (
      <div className="page">
        {helmet}
        <Navbar />
        <main className="flex-grow container-page max-w-md py-16 text-center">
          <EmptyIcon icon={ChefHat} />
          <h1 className="page-title mb-2">Recipe not found</h1>
          <p className="text-ink-muted mb-6">It may have been removed or is waiting for approval.</p>
          <Link to="/recipes" className="btn-primary h-11 px-6">Browse recipes</Link>
        </main>
        <Footer />
      </div>
    );
  }

  if (!recipe) {
    return (
      <div className="page">
        {helmet}
        <Navbar />
        <main className="flex-grow container-page max-w-3xl py-6 space-y-4">
          <div className="aspect-[4/3] sm:aspect-[16/9] rounded-2xl bg-cream-100 animate-pulse" />
          <div className="h-8 w-3/4 rounded bg-cream-200 animate-pulse" />
          <div className="h-4 w-1/3 rounded bg-cream-100 animate-pulse" />
          <div className="h-4 w-full rounded bg-cream-100 animate-pulse" />
        </main>
        <Footer />
      </div>
    );
  }

  const images = recipe.images || [];
  const canManage = !!user && (isAdmin || user.uid === recipe.userId);

  return (
    <div className="page">
      {helmet}
      <Navbar />

      <main className="flex-grow">
        <div className="container-page max-w-3xl pt-3 sm:pt-6 pb-6">
          <Link
            to="/recipes"
            onClick={upToRecipes}
            className="inline-flex items-center gap-1 h-8 pl-1.5 pr-3 mb-3 rounded-full bg-white border border-cream-200 text-sm font-medium text-ink-muted hover:text-ink"
          >
            <ChevronLeft className="w-4 h-4" /> Recipes
          </Link>

          {/* ───── Photos ───── */}
          {images.length > 0 && (
            <div className="-mx-4 sm:mx-0">
              <div className="relative sm:rounded-2xl overflow-hidden bg-cream-100 sm:shadow-card product-gallery">
                <Swiper
                  modules={[Navigation, Pagination]}
                  navigation={images.length > 1}
                  pagination={images.length > 1 ? { clickable: true } : false}
                  className="aspect-[4/3] sm:aspect-[16/9]"
                >
                  {images.map((url, index) => (
                    <SwiperSlide key={index}>
                      <LazyImage
                        src={url}
                        alt={`${recipe.title} ${index + 1}`}
                        className="w-full h-full object-cover cursor-zoom-in"
                        thumbnailSrc={recipe.thumbnailUrls?.[index] || null}
                        priority={index === 0}
                        onClick={() => {
                          setLightboxIndex(index);
                          setLightboxOpen(true);
                        }}
                      />
                    </SwiperSlide>
                  ))}
                </Swiper>
              </div>
              <Lightbox
                open={lightboxOpen}
                close={() => setLightboxOpen(false)}
                index={lightboxIndex}
                slides={images.map((src) => ({ src }))}
                plugins={[Zoom]}
                zoom={{ maxZoomPixelRatio: 4 }}
              />
            </div>
          )}

          {/* ───── Title & actions ───── */}
          <div className="mt-5">
            {recipe.categories?.length > 0 && (
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                {recipe.categories.map((cat) => (
                  <Link
                    key={cat}
                    to={`/recipes?category=${encodeURIComponent(cat)}`}
                    className="text-xs font-semibold uppercase tracking-wider text-brand-700 hover:underline"
                  >
                    {cat}
                  </Link>
                ))}
              </div>
            )}
            <h1 className="font-display text-[1.75rem] sm:text-4xl font-semibold leading-tight mt-1">
              {recipe.title}
            </h1>
            {recipe.nickname && (
              <p className="text-sm text-ink-muted mt-1">by {recipe.nickname}</p>
            )}

            <div className="flex gap-2 mt-4">
              <button
                onClick={handleToggleSave}
                disabled={saving}
                className={`btn flex-1 sm:flex-none h-11 border ${
                  isSaved
                    ? "bg-brand-50 border-brand-200 text-brand-800"
                    : "bg-white border-cream-200 text-ink hover:bg-cream-100"
                }`}
                aria-pressed={isSaved}
              >
                <Heart className={`w-[18px] h-[18px] ${isSaved ? "fill-brand-600 text-brand-600" : ""}`} />
                {isSaved ? "Saved" : "Save"}
              </button>
              <button onClick={handleShare} className="btn-secondary flex-1 sm:flex-none h-11">
                <Share2 className="w-[18px] h-[18px]" /> Share
              </button>
              {canManage && (
                <button
                  onClick={() => navigate(`/edit-recipe/${id}`)}
                  className="btn-secondary h-11 w-11 sm:w-auto px-0 sm:px-4"
                  aria-label="Edit recipe"
                >
                  <Pencil className="w-[18px] h-[18px]" />
                  <span className="hidden sm:inline">Edit</span>
                </button>
              )}
            </div>

            {shareOpen && (
              <div className="mt-3 flex items-center gap-2 animate-fade-in">
                <FacebookShareButton url={shareUrl} quote={recipe.title}>
                  <FacebookIcon size={36} round />
                </FacebookShareButton>
                <TwitterShareButton url={shareUrl} title={recipe.title}>
                  <TwitterIcon size={36} round />
                </TwitterShareButton>
                <UniversalWhatsappShareButton url={shareUrl} />
                <button
                  onClick={handleCopy}
                  className="w-9 h-9 rounded-full bg-white border border-cream-200 flex items-center justify-center"
                  title="Copy link"
                >
                  {copied ? <Check className="w-4 h-4 text-green-600" /> : <Link2 className="w-4 h-4" />}
                </button>
                {copied && <span className="text-green-700 text-xs">Copied!</span>}
              </div>
            )}

            {showLoginMessage && (
              <div className="mt-3 rounded-xl bg-brand-50 border border-brand-100 px-4 py-3 text-sm text-brand-900">
                Please <Link to="/login" className="font-semibold underline">log in</Link> to save recipes.
              </div>
            )}

            {recipe.description && (
              <p className="mt-5 text-[15px] sm:text-base leading-relaxed text-ink/90 whitespace-pre-line">
                {recipe.description}
              </p>
            )}
          </div>

          {/* ───── Products used ───── */}
          {taggedProducts.length > 0 && (
            <section className="mt-6">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-ink-muted mb-2">
                Trader Joe's products used
              </h2>
              <div className="flex flex-wrap gap-2">
                {taggedProducts.map((p) => {
                  const thumb = cardImageUrl(p);
                  return (
                    <Link
                      key={p.id}
                      to={`/products/${p.id}`}
                      state={{ fromRecipe: `/recipes/${id}` }}
                      className="inline-flex items-center gap-2 h-10 pl-1 pr-3.5 rounded-full bg-white border border-cream-200 text-sm font-medium hover:border-brand-200 hover:text-brand-800 transition"
                    >
                      {thumb ? (
                        <img src={thumb} alt="" className="w-8 h-8 rounded-full object-cover bg-cream-100" />
                      ) : (
                        <span className="w-8 h-8 rounded-full bg-cream-100 text-ink-faint flex items-center justify-center">
                          <ShoppingBasket className="w-4 h-4" />
                        </span>
                      )}
                      {p.name}
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {/* ───── Ingredients & steps ─────
              The usual "ingredients list + numbered steps" recipe sits side by
              side on wider screens, so both are visible while cooking. */}
          {sections.length > 0 && (
            <div
              className={`mt-6 ${
                sideBySide
                  ? "space-y-4 md:space-y-0 md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-4 md:items-start"
                  : "space-y-4"
              }`}
            >
              {sections.map((section, si) => (
                <section
                  key={si}
                  className={`card p-4 sm:p-6 ${sideBySide && si === 0 ? "md:sticky md:top-20" : ""}`}
                >
                  {section.title && <h2 className="section-title mb-3">{section.title}</h2>}
                  {section.paragraphs.map((para, pi) => (
                    <p key={pi} className="text-[15px] leading-relaxed text-ink/90 mb-2">{para}</p>
                  ))}
                  {section.items.length > 0 &&
                    (section.kind === "numbered" ? (
                      <ol className="space-y-3">
                        {section.items.map((item, ii) => (
                          <li key={ii} className="flex gap-3">
                            <span className="w-7 h-7 shrink-0 rounded-full bg-brand-800 text-white text-sm font-semibold flex items-center justify-center">
                              {ii + 1}
                            </span>
                            <span className="pt-0.5 text-[15px] leading-relaxed">{item}</span>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <ul className="divide-y divide-cream-100">
                        {section.items.map((item, ii) => (
                          <li key={ii} className="flex items-start gap-3 py-2 first:pt-0 last:pb-0">
                            <span className="w-1.5 h-1.5 mt-2.5 shrink-0 rounded-full bg-brand-500" />
                            <span className="text-[15px] leading-relaxed">{item}</span>
                          </li>
                        ))}
                      </ul>
                    ))}
                </section>
              ))}
            </div>
          )}

          {canManage && (
            <button
              onClick={handleDeleteRecipe}
              disabled={deleting}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-red-700 hover:underline disabled:opacity-60"
            >
              <Trash2 className="w-4 h-4" /> {deleting ? "Deleting…" : "Delete recipe"}
            </button>
          )}

          {/* ───── Comments ───── */}
          <section className="mt-10">
            <h2 className="section-title">
              Comments{" "}
              {comments.length > 0 && (
                <span className="text-ink-faint font-sans text-lg font-medium">{comments.length}</span>
              )}
            </h2>

            <div className="mt-4 space-y-3">
              {comments.length === 0 && (
                <p className="text-sm text-ink-muted">No comments yet. Be the first!</p>
              )}
              {comments.map((comment) => {
                const name = comment.nickname || "Anonymous";
                const canDelete = !!user && (user.uid === comment.userId || isAdmin);
                return (
                  <div key={comment.id} className="flex gap-2.5">
                    <Avatar name={name} />
                    <div className="min-w-0 flex-1">
                      <div className="inline-block max-w-full rounded-2xl bg-white border border-cream-200 px-3 py-2">
                        <div className="text-[13px] font-semibold">{name}</div>
                        <p className="text-[14px] leading-snug whitespace-pre-line break-words"><ProductMentionText text={comment.text} tags={comment.taggedProducts} /></p>
                      </div>
                      <div className="flex items-center gap-3 mt-1 pl-3 text-xs text-ink-faint">
                        <span>{formatDate(comment.createdAt)}</span>
                        {canDelete && (
                          <button
                            onClick={() => handleDeleteComment(comment.id)}
                            className="font-semibold hover:text-red-700"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {user ? (
              <form onSubmit={handleSubmitComment} className="mt-4 flex items-center gap-2">
                <Avatar name={userProfile?.nickname || user.email} />
                <div className="relative flex-1">
                  <MentionInput
                    as="textarea"
                    rows={1}
                    autoGrow
                    enterToSubmit
                    value={commentText}
                    onChange={setCommentText}
                    tags={commentTags}
                    onTag={(p) => setCommentTags((prev) => addTag(prev, p))}
                    placeholder="Write a comment…"
                    className="block w-full min-h-11 resize-none overflow-hidden rounded-[22px] bg-white border border-cream-200 pl-4 pr-12 py-[11px] text-[15px] leading-[1.4] placeholder:text-ink-faint focus:outline-none focus:border-brand-300 focus:ring-4 focus:ring-brand-100 transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={!commentText.trim() || posting}
                    className="absolute right-1 bottom-1 w-9 h-9 rounded-full flex items-center justify-center text-brand-800 hover:bg-cream-100 disabled:text-ink-faint/50"
                    aria-label="Post comment"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </form>
            ) : (
              <div className="card mt-4 p-4 flex items-center justify-between gap-3">
                <span className="text-sm text-ink-muted">Made this? Share how it went.</span>
                <Link to="/login" className="btn-primary h-9">Log in to comment</Link>
              </div>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
