import { useParams, Link, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { notify, confirmDialog } from "./feedback";
import { useState, useEffect } from "react";
import { db, getStorage } from "./firebase";
import categories, { productCategories } from "./categories";
import { previousPath } from "./navHistory";
import {
  collection,
  doc,
  getDoc,
  query,
  where,
  getDocs,
  deleteDoc,
} from "firebase/firestore";
import { ref as storageRef, deleteObject } from "firebase/storage";
import { useAuth } from "./AuthContext";
import ReviewForm from "./ReviewForm";
import Navbar from "./Navbar";
import Footer from "./Footer";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation, Pagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import LazyImage from "./LazyImage";
import {
  FacebookShareButton,
  TwitterShareButton,
  FacebookIcon,
  TwitterIcon,
  WhatsappIcon
} from "react-share";
import { useState as useCopyState } from "react";
import React from "react";
import { Helmet } from "react-helmet-async";
import { saveProduct, unsaveProduct, getSavedProductIds } from './utils/savedListUtils';
import EditReviewForm from "./EditReviewForm";
import StarRating from "./StarRating";
import { ProductMentionText } from "./ProductMentions";
import ProductChatSection, { useChatMentions, ChatMentionsLink } from "./ProductChat";
import { seasonStyles } from "./ProductCard";
import { ChevronLeft, Heart, Share2, Pencil, Trash2, BookOpen, Plus, Link2, Check, Clock, Star, Image as ImageIcon } from "lucide-react";
import MoreInCategory from "./MoreInCategory";
import { refreshProducts } from "./productIndex";
import { rememberPath } from "./returnTo";

function UniversalWhatsappShareButton({ url }) {
  const handleClick = (e) => {
    e.preventDefault();
    const text = encodeURIComponent(url + ' ');
    const appUrl = `whatsapp://send?text=${text}`;
    const webUrl = `https://wa.me/?text=${text}`;
    window.location.href = appUrl;
    setTimeout(() => {
      window.open(webUrl, "_blank");
    }, 1500);
  };
  return (
    <button onClick={handleClick} className="active:scale-95 transition" title="Share on WhatsApp">
      <WhatsappIcon size={36} round />
    </button>
  );
}

// Helper to slugify category names for URLs
function slugifyCategory(category) {
  return category
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

// Soft avatar colours so different reviewers are easy to tell apart
const AVATAR_COLORS = [
  "bg-brand-50 text-brand-800",
  "bg-amber-100 text-amber-900",
  "bg-emerald-100 text-emerald-900",
  "bg-sky-100 text-sky-900",
  "bg-violet-100 text-violet-900",
  "bg-orange-100 text-orange-900",
  "bg-teal-100 text-teal-900",
  "bg-rose-100 text-rose-900",
];
function avatarColor(name) {
  let h = 0;
  for (const ch of name || "") h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export default function ProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [reviewOpenSignal, setReviewOpenSignal] = useState(0);
  const { user, userProfile } = useAuth();
  const isAdmin = userProfile?.isAdmin ?? false;

  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [reviewsLoaded, setReviewsLoaded] = useState(false);
  const [sortOption, setSortOption] = useState("newest");
  const [showLoginMessage, setShowLoginMessage] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [reviewLightboxOpen, setReviewLightboxOpen] = useState(false);
  const [reviewLightboxImages, setReviewLightboxImages] = useState([]);
  const [reviewLightboxIndex, setReviewLightboxIndex] = useState(0);
  const [reviewVersion, setReviewVersion] = useState(0);
  const [copied, setCopied] = useCopyState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingReviewId, setEditingReviewId] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [starFilter, setStarFilter] = useState(null); // show only N-star reviews
  const chatThreads = useChatMentions(id);


  const fromCategory = location.state?.fromCategory;
  // Where Back goes: the category page they came from, if that's where it was
  const cameFrom = previousPath(location);
  const canGoBack = !!cameFrom && window.history.state?.idx > 0;
  const backCategory =
    fromCategory ||
    (cameFrom?.startsWith("/category/") &&
      categories.find((c) => slugifyCategory(c) === cameFrom.slice(10).split(/[?#]/)[0])) ||
    null;

  const fetchProduct = async () => {
    try {
      const docRef = doc(db, "products", id);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        setProduct({ id: docSnap.id, ...docSnap.data() });
      } else {
        // Product doesn't exist, redirect to not found page
        navigate(`/products/${id}/not-found`, { 
          state: { fromRecipe: location.state?.fromRecipe } 
        });
        return;
      }
    } catch (error) {
      console.error("Error fetching product:", error);
      navigate(`/products/${id}/not-found`, { 
        state: { fromRecipe: location.state?.fromRecipe } 
      });
      return;
    }
  };  

  const handleReviewSubmit = () => setReviewVersion((v) => v + 1);

  const handleDeleteReview = async (reviewId) => {
    const confirmed = (await confirmDialog("Are you sure you want to delete this review?"));
    if (!confirmed) return;

    try {
      const imagesSnap = await getDocs(collection(db, `reviews/${reviewId}/images`));
      for (const docSnap of imagesSnap.docs) {
        const { url } = docSnap.data();
        if (url) {
          try {
            const path = decodeURIComponent(url.split("/o/")[1].split("?")[0]);
            const imgRef = storageRef(await getStorage(), path);
            await deleteObject(imgRef);
          } catch (err) {
            console.warn("Failed to delete image from storage:", err);
          }
        }
        await deleteDoc(docSnap.ref);
      }

      await deleteDoc(doc(db, "reviews", reviewId));
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    } catch (err) {
      console.error("Failed to delete review:", err);
      notify("Could not delete review.");
    }
  };

  const handleDeleteProduct = async () => {
    // Owners can't remove other people's reviews, so they can only delete a
    // product nobody else has reviewed yet
    if (!isAdmin) {
      const others = reviews.filter((r) => r.userId !== user?.uid);
      if (others.length) {
        notify(
          `Other people have reviewed this product, so it can't be deleted. You can still edit it, or contact us if something's wrong.`,
          "error"
        );
        return;
      }
    }
    if (
      !(await confirmDialog(
        isAdmin ? "Delete this product, its reviews, and all photos?" : "Delete this product? This can't be undone."
      ))
    )
      return;
  
    try {
      // 1. Delete product images
      const allImages = [...(product.images || []), ...(product.image ? [product.image] : [])];
      for (const url of allImages) {
        if (!url) continue; // skip undefined/null
        try {
          // Defensive: only try to extract path if url is a string and contains '/o/'
          if (typeof url === 'string' && url.includes('/o/')) {
            const path = decodeURIComponent(url.split("/o/")[1].split("?")[0]);
            const imgRef = storageRef(await getStorage(), path);
            await deleteObject(imgRef).catch(() => {});
          }
        } catch (err) {
          console.warn("Failed to parse/delete image url:", url, err);
        }
      }
  
      // 2. Delete all reviews and their images
      const reviewSnap = await getDocs(query(collection(db, "reviews"), where("productId", "==", id)));
      for (const reviewDoc of reviewSnap.docs) {
        const reviewId = reviewDoc.id;
  
        // delete subcollection images
        const imageSnap = await getDocs(collection(db, `reviews/${reviewId}/images`));
        for (const imgDoc of imageSnap.docs) {
          const imgData = imgDoc.data();
          if (imgData.url) {
            const path = decodeURIComponent(imgData.url.split("/o/")[1].split("?")[0]);
            await deleteObject(storageRef(await getStorage(), path)).catch(() => {});
          }
          await deleteDoc(imgDoc.ref);
        }
  
        await deleteDoc(reviewDoc.ref);
      }
  
      // 3. Delete product doc
      await deleteDoc(doc(db, "products", id));
  
      // 4. Navigate away
      refreshProducts();
      notify("Product deleted.");
      navigate("/");
    } catch (err) {
      console.error("Error deleting product:", err);
      notify("Failed to delete product.");
    }
  };  

  useEffect(() => {
    fetchProduct();
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    const loadReviews = async () => {
      const q = query(collection(db, "reviews"), where("productId", "==", id));
      const snapshot = await getDocs(q);
      const reviewsWithImages = await Promise.all(
        snapshot.docs.map(async (docSnap) => {
          const review = { id: docSnap.id, ...docSnap.data() };
          const imageDocs = await getDocs(collection(db, `reviews/${docSnap.id}/images`));
          const allImages = imageDocs.docs.map((d) => d.data());
          const approvedImages = allImages.filter((img) => img.approved);
          review.images = approvedImages;
          review._hasPendingImages = allImages.some((img) => !img.approved && !img.rejected);
          return review;
        })
      );
      if (!cancelled) {
        setReviews(reviewsWithImages);
        setReviewsLoaded(true);
      }
    };
    loadReviews();
    return () => { cancelled = true; };
  }, [id, reviewVersion]);

  useEffect(() => {
    if (!user || !product) {
      setIsSaved(false);
      return;
    }
    let ignore = false;
    getSavedProductIds(user.uid).then(ids => {
      if (!ignore) setIsSaved(ids.includes(product.id));
    });
    return () => { ignore = true; };
  }, [user, product]);

  const handleToggleSave = async () => {
    if (!user) {
      setShowLoginMessage(true);
      return;
    }
    setSaving(true);
    try {
      if (isSaved) {
        await unsaveProduct(user.uid, product.id);
        setIsSaved(false);
      } else {
        await saveProduct(user.uid, product.id);
        setIsSaved(true);
      }
    } catch (e) {
      notify('Failed to update saved status.');
    } finally {
      setSaving(false);
    }
  };

  // "Be the first to review": open the form and bring it into view
  const openReviewForm = () => {
    setReviewOpenSignal((n) => n + 1);
    setTimeout(() => {
      // The form itself (below the rating summary on phones); else the section
      const el = document.getElementById("review-form") || document.getElementById("reviews");
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  // Arriving from a "Be the first to review" link (/products/:id?review=1)
  const wantsReview = searchParams.has("review");
  useEffect(() => {
    if (!wantsReview || !reviewsLoaded) return;
    openReviewForm();
    // Keep ?review while logged out, so logging in brings them back to the open form
    if (user) setSearchParams((p) => { p.delete("review"); return p; }, { replace: true, state: location.state });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsReview, reviewsLoaded, user]);

  // The person who added the product can edit it directly and delete it
  const isProductOwner =
    !!user && !!product && (product.addedByUid === user.uid || (!!product.addedBy && product.addedBy === user.email));

  if (!product) {
    return (
      <div className="page">
        <Navbar />
        <main className="flex-grow container-page py-6">
          <div className="grid md:grid-cols-2 gap-6 md:gap-10">
            <div className="aspect-square rounded-2xl bg-cream-100 animate-pulse" />
            <div className="space-y-3">
              <div className="h-8 w-3/4 rounded bg-cream-200 animate-pulse" />
              <div className="h-4 w-1/3 rounded bg-cream-100 animate-pulse" />
              <div className="h-4 w-full rounded bg-cream-100 animate-pulse mt-6" />
              <div className="h-4 w-5/6 rounded bg-cream-100 animate-pulse" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  const average =
    reviews.length > 0
      ? (
          reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        ).toFixed(1)
      : null;

  // One review per person: if the signed-in user already reviewed this
  // product, offer to edit that review instead of showing a new form.
  const myReview = user
    ? reviews.find((r) => r.userId === user.uid || (r.userEmail && r.userEmail === user.email))
    : null;

  const editMyReview = () => {
    if (!myReview) return;
    setEditingReviewId(myReview.id);
    setTimeout(() => {
      document.getElementById(`review-${myReview.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
  };

  // (Firestore Timestamps can't be subtracted directly, so compare milliseconds)
  const ms = (t) => (t?.toMillis ? t.toMillis() : 0);
  let sortedReviews = [...reviews];
  if (sortOption === "newest") {
    sortedReviews.sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
  } else if (sortOption === "oldest") {
    sortedReviews.sort((a, b) => ms(a.createdAt) - ms(b.createdAt));
  } else if (sortOption === "high-to-low") {
    sortedReviews.sort((a, b) => b.rating - a.rating);
  } else if (sortOption === "low-to-high") {
    sortedReviews.sort((a, b) => a.rating - b.rating);
  }

  const shownReviews = starFilter ? sortedReviews.filter((r) => Math.round(r.rating) === starFilter) : sortedReviews;
  const ratingCounts = reviews.reduce((acc, r) => {
    const k = Math.round(r.rating);
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});

  // The main "review" button: write, edit your own, or log in first
  const reviewCta = !user ? "Log in to review" : myReview ? "Edit your review" : "Write a review";
  const startReview = () => {
    if (!user) {
      // After logging in, come back here with the review form open
      rememberPath(`/products/${id}`, "?review=1");
      navigate("/login");
    } else if (myReview) {
      editMyReview();
    } else {
      openReviewForm();
    }
  };

  const shareUrl = `${window.location.origin}/products/${id}`;

  const handleReviewUpdate = () => {
    setEditingReviewId(null);
    fetchProduct();
    setReviewVersion((v) => v + 1);
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: product.name, url: shareUrl });
      } catch {
        // user cancelled the share sheet
      }
    } else {
      setShareOpen((o) => !o);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const isNew = product.newUntil && new Date() < new Date(product.newUntil);
  const season = product.seasonal && product.season ? seasonStyles[product.season] : null;
  const gallery =
    product.images && product.images.length > 0 ? product.images : product.image ? [product.image] : [];

  // Never show email addresses publicly
  const reviewerName = (r) => r.nickname || "Anonymous";
  const formatDate = (ts) => {
    const d = ts?.toDate ? ts.toDate() : null;
    return d ? d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "";
  };

  return (
    <div className="page">
      <Helmet>
        <title>{product?.name || 'Product'}</title>
        <meta property="og:title" content={product?.name || ''} />
        <meta property="og:description" content={product?.description || ''} />
        <meta property="og:image" content={product?.images?.[0] || product?.image || ''} />
        <meta property="og:url" content={typeof window !== 'undefined' ? window.location.href : ''} />
        <meta property="og:type" content="website" />
      </Helmet>
      <Navbar />

      <main className="flex-grow">
        <div className="container-page pt-3 sm:pt-6 pb-6 max-w-5xl">
          {/* Back: returns to the previous page on this site (labelled with the
              category when that's where they came from); from a shared link,
              goes to the product's main category */}
          {(backCategory || product?.category) && (
            <Link
              to={`/category/${slugifyCategory(backCategory || product.category)}`}
              onClick={(e) => {
                if (canGoBack) {
                  e.preventDefault();
                  navigate(-1);
                }
              }}
              className="inline-flex items-center gap-1 h-8 pl-1.5 pr-3 mb-3 rounded-full bg-white border border-cream-200 text-sm font-medium text-ink-muted hover:text-ink"
            >
              <ChevronLeft className="w-4 h-4" />
              {backCategory ? `Back to ${backCategory}` : canGoBack ? "Back" : `Back to ${product.category}`}
            </Link>
          )}

          {/* Desktop: the photo column is at most ~62% of the screen height wide, so
              on shorter screens the reviews start peeking in without scrolling */}
          <div className="grid grid-cols-1 md:grid-cols-[min(calc(50%-1.25rem),62vh)_minmax(0,1fr)] gap-5 md:gap-10 items-start">
            {/* ───── Gallery ───── */}
            <div className="-mx-4 sm:mx-0 md:sticky md:top-24">
              <div className="relative sm:rounded-2xl overflow-hidden bg-cream-100 sm:shadow-card product-gallery">
                {gallery.length > 0 ? (
                  <>
                    <Swiper
                      modules={[Navigation, Pagination]}
                      navigation={gallery.length > 1}
                      pagination={gallery.length > 1 ? { clickable: true } : false}
                      className="aspect-[4/3] sm:aspect-square"
                    >
                      {gallery.map((url, index) => (
                        <SwiperSlide key={index}>
                          <LazyImage
                            src={url}
                            alt={`${product.name} ${index + 1}`}
                            className="w-full h-full object-cover cursor-zoom-in"
                            thumbnailSrc={product.thumbnailUrls?.[index] || null}
                            priority={index === 0}
                            onClick={() => {
                              setLightboxIndex(index);
                              setLightboxOpen(true);
                            }}
                          />
                        </SwiperSlide>
                      ))}
                    </Swiper>
                    <Lightbox
                      open={lightboxOpen}
                      close={() => setLightboxOpen(false)}
                      index={lightboxIndex}
                      slides={gallery.map((url) => ({ src: url }))}
                      plugins={[Zoom]}
                      zoom={{ maxZoomPixelRatio: 4 }}
                    />
                  </>
                ) : (
                  <div className="aspect-[4/3] sm:aspect-square flex items-center justify-center text-ink-faint/40">
                    <ImageIcon className="w-12 h-12" strokeWidth={1.25} />
                  </div>
                )}

                {(isNew || season) && (
                  <div className="absolute top-3 left-3 z-10 flex gap-1.5 pointer-events-none">
                    {isNew && (
                      <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-brand-800 text-white shadow">
                        New
                      </span>
                    )}
                    {season && (
                      <span className={`px-2.5 py-1 text-xs font-semibold rounded-full shadow ${season.bg} ${season.text}`}>
                        Limited time: {product.season}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* ───── Info ───── */}
            <div>
              {product.category && (
                <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                  {productCategories(product).map((c) => (
                    <Link
                      key={c}
                      to={`/category/${slugifyCategory(c)}`}
                      className="text-xs font-semibold uppercase tracking-wider text-brand-700 hover:underline"
                    >
                      {c}
                    </Link>
                  ))}
                </div>
              )}
              <h1 className="font-display text-[1.75rem] sm:text-4xl font-semibold leading-tight mt-1">
                {product.name}
              </h1>

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                {average ? (
                  <a href="#reviews" className="inline-flex items-center gap-2">
                    <StarRating value={Number(average)} size="w-[18px] h-[18px]" />
                    <span className="font-semibold">{average}</span>
                    <span className="text-ink-muted underline-offset-2 hover:underline">
                      {reviews.length} review{reviews.length === 1 ? "" : "s"}
                    </span>
                  </a>
                ) : (
                  <span className="text-ink-muted">No ratings yet</span>
                )}
                <ChatMentionsLink threads={chatThreads} />
              </div>

              {/* Actions: reviewing comes first, so it's on screen right away */}
              <div className="flex gap-2 mt-4">
                <button onClick={startReview} className="btn-primary h-11 flex-1 sm:flex-none sm:px-6">
                  <Star className="w-[18px] h-[18px]" />
                  {reviewCta}
                </button>
                <button
                  onClick={handleToggleSave}
                  disabled={saving}
                  className={`btn h-11 w-11 lg:w-auto px-0 lg:px-4 border ${
                    isSaved
                      ? "bg-brand-50 border-brand-200 text-brand-800"
                      : "bg-white border-cream-200 text-ink hover:bg-cream-100"
                  }`}
                  aria-pressed={isSaved}
                  aria-label={isSaved ? "Saved to your list" : "Save to your list"}
                  title={isSaved ? "Saved to your list" : "Save to your list"}
                >
                  <Heart className={`w-[18px] h-[18px] ${isSaved ? "fill-brand-600 text-brand-600" : ""}`} />
                  <span className="hidden lg:inline">{isSaved ? "Saved" : "Save"}</span>
                </button>
                <button
                  onClick={handleShare}
                  className="btn-secondary h-11 w-11 lg:w-auto px-0 lg:px-4"
                  aria-label="Share"
                  title="Share"
                >
                  <Share2 className="w-[18px] h-[18px]" />
                  <span className="hidden lg:inline">Share</span>
                </button>
                <button
                  onClick={() => (user ? navigate(`/edit-product/${id}`) : setShowLoginMessage(true))}
                  className="btn-secondary h-11 w-11 lg:w-auto px-0 lg:px-4"
                  aria-label={isProductOwner || isAdmin ? "Edit product" : "Suggest an edit"}
                  title={isProductOwner || isAdmin ? "Edit product" : "Suggest an edit"}
                >
                  <Pencil className="w-[18px] h-[18px]" />
                  <span className="hidden lg:inline">Edit</span>
                </button>
              </div>

              {shareOpen && (
                <div className="mt-3 flex items-center gap-2 animate-fade-in">
                  <FacebookShareButton url={shareUrl} quote={product.name}>
                    <FacebookIcon size={36} round />
                  </FacebookShareButton>
                  <TwitterShareButton url={shareUrl} title={product.name}>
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
                  Please <Link to="/login" className="font-semibold underline">log in</Link> to save or edit products.
                </div>
              )}

              {product.description && (
                <p className="mt-5 text-[15px] sm:text-base leading-relaxed text-ink/90 whitespace-pre-line">
                  {product.description}
                </p>
              )}

              {/* Recipes */}
              <div className="mt-5 card p-4 flex items-center gap-3">
                <span className="w-10 h-10 shrink-0 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center">
                  <BookOpen className="w-5 h-5" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm">Recipes with this product</div>
                  <div className="flex gap-4 text-sm mt-0.5">
                    <Link
                      to={`/recipes?product=${encodeURIComponent(id)}`}
                      className="text-brand-800 font-medium hover:underline"
                    >
                      See recipes
                    </Link>
                    <Link
                      to={`/submit-recipe?product=${encodeURIComponent(id)}`}
                      className="text-brand-800 font-medium hover:underline inline-flex items-center gap-0.5"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add one
                    </Link>
                  </div>
                </div>
              </div>

              {(isAdmin || isProductOwner) && (
                <button
                  onClick={handleDeleteProduct}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-red-700 hover:underline"
                >
                  <Trash2 className="w-4 h-4" /> Delete product{isProductOwner ? "" : " (admin)"}
                </button>
              )}
            </div>
          </div>

          {/* ───── Reviews ───── */}
          <section id="reviews" className="mt-10 scroll-mt-20">
            <div className="grid grid-cols-1 lg:grid-cols-[17rem_minmax(0,1fr)] gap-5 lg:gap-10 items-start">
              {/* Summary: average and how the ratings break down */}
              <aside className="lg:sticky lg:top-24">
                <h2 className="section-title">Reviews</h2>
                <div className="card p-4 sm:p-5 mt-3">
                  {average ? (
                    <>
                      <div className="flex items-center gap-3">
                        <span className="font-display text-5xl font-semibold leading-none">{average}</span>
                        <div>
                          <StarRating value={Number(average)} size="w-[18px] h-[18px]" />
                          <div className="text-sm text-ink-muted mt-1">
                            {reviews.length} review{reviews.length === 1 ? "" : "s"}
                          </div>
                        </div>
                      </div>
                      <div className="mt-4 space-y-1.5">
                        {[5, 4, 3, 2, 1].map((stars) => {
                          const n = ratingCounts[stars] || 0;
                          const on = starFilter === stars;
                          return (
                            <button
                              key={stars}
                              onClick={() => setStarFilter(on ? null : stars)}
                              disabled={!n}
                              className={`w-full flex items-center gap-2 text-sm rounded-lg px-1.5 py-0.5 -mx-1.5 transition ${
                                on ? "bg-brand-50" : n ? "hover:bg-cream-100" : "cursor-default"
                              }`}
                              aria-pressed={on}
                              title={n ? `Show ${stars}-star reviews` : undefined}
                            >
                              <span className="w-7 shrink-0 text-left text-ink-muted">{stars}★</span>
                              <span className="flex-1 h-2 rounded-full bg-cream-100 overflow-hidden">
                                <span
                                  className="block h-full rounded-full bg-amber-400"
                                  style={{ width: `${reviews.length ? (n / reviews.length) * 100 : 0}%` }}
                                />
                              </span>
                              <span className="w-6 shrink-0 text-right text-ink-faint">{n}</span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <div className="text-sm text-ink-muted">
                      <div className="font-semibold text-ink text-base">No reviews yet</div>
                      Tried it? Be the first to say what you think.
                    </div>
                  )}
                  <button onClick={startReview} className="btn-primary w-full h-11 mt-4">
                    <Star className="w-[18px] h-[18px]" /> {reviewCta}
                  </button>
                </div>
              </aside>

              <div className="min-w-0">
                {/* Sort / filter */}
                {reviews.length > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 lg:mt-1">
                    <span className="text-sm text-ink-muted">
                      {starFilter ? (
                        <>
                          Showing {starFilter}-star reviews ·{" "}
                          <button onClick={() => setStarFilter(null)} className="font-semibold text-brand-800 hover:underline">
                            Show all
                          </button>
                        </>
                      ) : (
                        `${reviews.length} reviews`
                      )}
                    </span>
                    <select
                      value={sortOption}
                      onChange={(e) => setSortOption(e.target.value)}
                      className="h-9 rounded-full border border-cream-200 bg-white pl-3 pr-8 text-sm"
                      aria-label="Sort reviews"
                    >
                      <option value="newest">Newest</option>
                      <option value="oldest">Oldest</option>
                      <option value="high-to-low">Highest rated</option>
                      <option value="low-to-high">Lowest rated</option>
                    </select>
                  </div>
                )}

                {user ? (
                  !reviewsLoaded ? null : myReview ? (
                    editingReviewId !== myReview.id && (
                      <div className="card mt-3 p-4 flex items-center justify-between gap-3 bg-brand-50/40">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold">You rated this</div>
                          <StarRating value={myReview.rating} size="w-4 h-4" />
                        </div>
                        <button onClick={editMyReview} className="btn-secondary h-9">
                          <Pencil className="w-4 h-4" /> Edit your review
                        </button>
                      </div>
                    )
                  ) : (
                    <div id="review-form" className="scroll-mt-24">
                      <ReviewForm onSubmit={handleReviewSubmit} productId={id} openSignal={reviewOpenSignal} hideWhenClosed />
                    </div>
                  )
                ) : null}

                <div className="mt-3 space-y-3">
                  {shownReviews.length ? (
                    shownReviews.map((r) => {
                      const isOwner = user && (user.email === r.userEmail || user.uid === r.userId);
                      return (
                        <article key={r.id} id={`review-${r.id}`} className="card p-4 sm:p-5 scroll-mt-24">
                          {editingReviewId === r.id ? (
                            <EditReviewForm
                              review={r}
                              onCancel={() => setEditingReviewId(null)}
                              onSave={() => handleReviewUpdate(r.id)}
                            />
                          ) : (
                            <>
                              <div className="flex items-center gap-3">
                                <span className={`w-9 h-9 shrink-0 rounded-full font-semibold flex items-center justify-center ${avatarColor(reviewerName(r))}`}>
                                  {reviewerName(r).charAt(0).toUpperCase()}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="text-sm font-semibold truncate">
                                    {reviewerName(r)}
                                    {isOwner && <span className="ml-1.5 text-xs font-medium text-brand-700">(you)</span>}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <StarRating value={r.rating} size="w-3.5 h-3.5" />
                                    {formatDate(r.createdAt) && (
                                      <span className="text-xs text-ink-faint">{formatDate(r.createdAt)}</span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {r.text?.trim() && (
                                <p className="mt-3 text-[15px] leading-relaxed text-ink/90 whitespace-pre-line"><ProductMentionText text={r.text} tags={r.taggedProducts} /></p>
                              )}

                              {r.images?.length > 0 && (
                                <div className="flex gap-2 mt-3 overflow-x-auto no-scrollbar">
                                  {r.images.map((img, imgIdx) => (
                                    <img
                                      key={imgIdx}
                                      src={img.url}
                                      alt={`Review photo ${imgIdx + 1}`}
                                      loading="lazy"
                                      onClick={() => {
                                        setReviewLightboxImages(r.images.map((im) => im.url));
                                        setReviewLightboxIndex(imgIdx);
                                        setReviewLightboxOpen(true);
                                      }}
                                      className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 object-cover rounded-xl cursor-zoom-in border border-cream-200"
                                    />
                                  ))}
                                </div>
                              )}

                              {isOwner && r._hasPendingImages && (
                                <p className="mt-2 inline-flex items-center gap-1 text-xs text-amber-700">
                                  <Clock className="w-3.5 h-3.5" /> Photos pending review
                                </p>
                              )}

                              {(isAdmin || isOwner) && (
                                <div className="flex gap-4 mt-3 pt-3 border-t border-cream-100 text-xs font-medium">
                                  {isOwner && (
                                    <button
                                      onClick={() => setEditingReviewId(r.id)}
                                      className="inline-flex items-center gap-1 text-ink-muted hover:text-ink"
                                    >
                                      <Pencil className="w-3.5 h-3.5" /> Edit
                                    </button>
                                  )}
                                  <button
                                    onClick={() => handleDeleteReview(r.id)}
                                    className="inline-flex items-center gap-1 text-red-700 hover:underline"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" /> Delete
                                  </button>
                                </div>
                              )}
                            </>
                          )}
                        </article>
                      );
                    })
                  ) : reviewsLoaded && !reviews.length ? null : (
                    <div className="text-center py-8 text-ink-muted text-sm">No reviews match.</div>
                  )}
                </div>
              </div>
            </div>
          </section>

          <ProductChatSection threads={chatThreads} productName={product.name} />

          <MoreInCategory category={product.category} excludeId={id} />


          {reviewLightboxOpen && (
            <Lightbox
              open={reviewLightboxOpen}
              close={() => setReviewLightboxOpen(false)}
              index={reviewLightboxIndex}
              slides={reviewLightboxImages.map((src) => ({ src }))}
              plugins={[Zoom]}
              zoom={{ maxZoomPixelRatio: 4 }}
            />
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
