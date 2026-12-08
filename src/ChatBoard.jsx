import { useState, useEffect, useRef } from "react";
import { notify, confirmDialog } from "./feedback";
import {
  X,
  Heart,
  MessageCircle,
  ImagePlus,
  Tag,
  Send,
  Trash2,
  ChevronDown,
  Search,
} from "lucide-react";
import {
  collection,
  addDoc,
  onSnapshot,
  serverTimestamp,
  query,
  orderBy,
  doc,
  deleteDoc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import shrinkImage from "./utils/shrinkImage";
import toBrowserImage, { IMAGE_ACCEPT } from "./utils/toBrowserImage";
import usePasteImages from "./usePasteImages";
import { db, getStorage } from "./firebase";
import { useAuth } from "./AuthContext";
import Navbar from "./Navbar";
import Footer from "./Footer";
import chatboardImg from "./assets/chatboard2.webp";
import { Link, useSearchParams } from "react-router-dom";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";
import EmptyIcon from "./EmptyIcon";
import { norm } from "./productIndex";
import { MentionInput, ProductMentionText, addTag, tagsInText, removeTagText } from "./ProductMentions";

// Comments start collapsed to the newest one plus a "View all N comments"
// link (no comment box either), so more posts fit on screen. Opening a post's
// comments shows them all plus the box to write one.
function openComments(setExpandedPosts, postId, focus) {
  setExpandedPosts((p) => ({ ...p, [postId]: true }));
  if (focus) setTimeout(() => document.getElementById(`comment-input-${postId}`)?.focus(), 50);
}

function formatTimestamp(timestamp) {
  if (!timestamp) return "";
  const date = timestamp.toDate();
  const now = new Date();
  const diffMs = now - date;

  const minutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(diffMs / 3600000);
  const days = Math.floor(diffMs / 86400000);

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m`;
  if (hours < 24) return `${hours}h`;
  if (days < 7) return `${days}d`;

  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function Avatar({ name, size = "w-10 h-10 text-sm" }) {
  return (
    <span
      className={`${size} shrink-0 rounded-full bg-brand-50 text-brand-800 font-semibold flex items-center justify-center`}
      aria-hidden="true"
    >
      {(name || "?").charAt(0).toUpperCase()}
    </span>
  );
}

function likedByText(names) {
  if (!names.length) return "";
  if (names.length === 1) return `Liked by ${names[0]}`;
  if (names.length === 2) return `Liked by ${names[0]} and ${names[1]}`;
  return `Liked by ${names[0]}, ${names[1]} and ${names.length - 2} other${names.length - 2 === 1 ? "" : "s"}`;
}

/** Search-as-you-type product picker used by the post and comment composers. */
function ProductTagPicker({ products, excludeIds, value, onChange, onPick, onClose, autoFocus }) {
  const q = value.trim().toLowerCase();
  const matches = q
    ? products
        .filter((p) => p.name?.toLowerCase().includes(q) && !excludeIds.includes(p.id))
        .slice(0, 8)
    : [];
  return (
    <div className="relative">
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onClose?.();
          }
        }}
        placeholder="Search products to tag…"
        className="input h-10 text-sm pr-10 [&::-webkit-search-cancel-button]:hidden"
        autoFocus={autoFocus}
      />
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="absolute right-1 top-1 w-8 h-8 rounded-full flex items-center justify-center text-ink-muted hover:bg-cream-100 hover:text-ink"
          aria-label="Close product search"
          title="Close"
        >
          <X className="w-4 h-4" />
        </button>
      )}
      {q && (
        <div className="absolute z-20 mt-1 w-full card p-1 max-h-60 overflow-y-auto">
          {matches.length === 0 ? (
            <div className="px-3 py-2 text-sm text-ink-faint">No products found</div>
          ) : (
            matches.map((product) => (
              <button
                key={product.id}
                type="button"
                className="w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-cream-100"
                onClick={() => onPick(product)}
              >
                {product.name}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function TagChips({ products, onRemove }) {
  if (!products.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {products.map((product) => (
        <span
          key={product.id}
          className="inline-flex items-center gap-1 h-7 pl-2.5 pr-1 rounded-full bg-brand-50 text-brand-800 text-xs font-medium"
        >
          {product.name}
          <button
            type="button"
            className="w-5 h-5 rounded-full flex items-center justify-center hover:bg-brand-100"
            onClick={() => onRemove(product.id)}
            aria-label={`Remove ${product.name}`}
          >
            <X className="w-3 h-3" />
          </button>
        </span>
      ))}
    </div>
  );
}

export default function ChatBoard() {
  const { user, userProfile } = useAuth();
  const isAdmin = userProfile?.isAdmin ?? false;
  const myName = userProfile?.nickname || null;

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [newPostText, setNewPostText] = useState("");
  const [newPostImages, setNewPostImages] = useState([null]);
  const [posting, setPosting] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [showPostTagger, setShowPostTagger] = useState(false);
  const [comments, setComments] = useState({});
  const [likes, setLikes] = useState({});
  const [commentLikes, setCommentLikes] = useState({});
  const [commentInputs, setCommentInputs] = useState({});
  const [commentImages, setCommentImages] = useState({});
  const [expandedPosts, setExpandedPosts] = useState({});
  const [commentTaggerOpen, setCommentTaggerOpen] = useState({});
  const [highlightedPostId, setHighlightedPostId] = useState(null);
  const [searchParams] = useSearchParams();
  // Search the chat (posts, comments, names and tagged products); ?q= prefills it
  const [search, setSearch] = useState(() => searchParams.get("q") || "");
  const postRefs = useRef({});
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxImages, setLightboxImages] = useState([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [likerNicknames, setLikerNicknames] = useState({});
  const [commentLikerNicknames, setCommentLikerNicknames] = useState({});
  const [products, setProducts] = useState([]);
  const [productSearch, setProductSearch] = useState("");
  const [taggedProducts, setTaggedProducts] = useState([]);
  const [commentTaggedProducts, setCommentTaggedProducts] = useState({});
  const [commentProductSearch, setCommentProductSearch] = useState({});

  // Display name for a post/comment/like. Names are stored on the document when
  // it is written (other users' profiles aren't readable under our rules).
  const nameFor = (item) =>
    item?.nickname || (user && item?.userId === user.uid ? myName : null) || "Anonymous";

  useEffect(() => {
    const param = searchParams.get("post");
    if (param) setHighlightedPostId(param);
  }, [searchParams]);

  useEffect(() => {
    const q = query(collection(db, "chat_posts"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setPosts(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
        setLoadError(false);
      },
      (err) => {
        console.error("Failed to load chat posts:", err);
        setLoading(false);
        setLoadError(true);
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (highlightedPostId && postRefs.current[highlightedPostId]) {
      // Make sure the linked post's comments are visible
      setExpandedPosts((prev) => ({ ...prev, [highlightedPostId]: true }));
      const timeout = setTimeout(() => {
        postRefs.current[highlightedPostId]?.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => setHighlightedPostId(null), 3000);
      }, 90);
      return () => clearTimeout(timeout);
    }
  }, [highlightedPostId, posts]);

  useEffect(() => {
    const unsubscribers = [];

    posts.forEach((post) => {
      const commentQuery = query(
        collection(db, "chat_posts", post.id, "comments"),
        orderBy("createdAt", "asc")
      );
      unsubscribers.push(
        onSnapshot(commentQuery, (snapshot) => {
          setComments((prev) => ({
            ...prev,
            [post.id]: snapshot.docs.map((d) => ({ id: d.id, ...d.data() })),
          }));
        })
      );

      unsubscribers.push(
        onSnapshot(collection(db, "chat_posts", post.id, "likes"), (snapshot) => {
          setLikes((prev) => ({ ...prev, [post.id]: snapshot.docs.map((d) => d.id) }));
          const names = {};
          snapshot.docs.forEach((d) => {
            if (d.data().nickname) names[d.id] = d.data().nickname;
          });
          setLikerNicknames((prev) => ({ ...prev, ...names }));
        })
      );
    });

    return () => unsubscribers.forEach((u) => u());
  }, [posts]);

  // Comment like listeners
  useEffect(() => {
    const unsubscribers = [];
    Object.entries(comments).forEach(([postId, commentList]) => {
      commentList.forEach((comment) => {
        const commentLikesRef = collection(db, "chat_posts", postId, "comments", comment.id, "likes");
        unsubscribers.push(
          onSnapshot(commentLikesRef, (snapshot) => {
            setCommentLikes((prev) => ({
              ...prev,
              [`${postId}-${comment.id}`]: snapshot.docs.map((d) => d.id),
            }));
            const names = {};
            snapshot.docs.forEach((d) => {
              if (d.data().nickname) names[d.id] = d.data().nickname;
            });
            setCommentLikerNicknames((prev) => ({ ...prev, ...names }));
          })
        );
      });
    });
    return () => unsubscribers.forEach((u) => u());
  }, [comments]);

  useEffect(() => {
    const fetchProducts = async () => {
      const snap = await getDocs(collection(db, "products"));
      setProducts(snap.docs.map((d) => ({ id: d.id, name: d.data().name })));
    };
    fetchProducts();
  }, []);

  const likerName = (uid, map) =>
    map[uid] || (user && uid === user.uid ? myName : null) || "Anonymous";

  // ── Post composer ──
  const addProductTag = (product) => {
    if (!taggedProducts.find((p) => p.id === product.id)) {
      setTaggedProducts([...taggedProducts, product]);
      setNewPostText((prev) => `${prev}${prev && !prev.endsWith(" ") ? " " : ""}${product.name} `);
    }
    setProductSearch("");
    setShowPostTagger(false);
  };

  const removeProductTag = (productId) => {
    const product = taggedProducts.find((p) => p.id === productId);
    if (product) {
      setTaggedProducts(taggedProducts.filter((p) => p.id !== productId));
      setNewPostText((prev) => removeTagText(prev, product.name));
    }
  };

  const handleNewPost = async (e) => {
    e.preventDefault();
    if (posting) return;
    if (!newPostText.trim() && newPostImages.every((img) => !img)) return;
    setPosting(true);

    try {
      const imageUrls = [];
      await Promise.all(
        newPostImages.filter(Boolean).map(async (file) => {
          const imageRef = ref(await getStorage(), `chat-images/${Date.now()}-${file.name}`);
          await uploadBytes(imageRef, await shrinkImage(file));
          imageUrls.push(await getDownloadURL(imageRef));
        })
      );

      const postTags = tagsInText(newPostText, taggedProducts);
      await addDoc(collection(db, "chat_posts"), {
        text: newPostText,
        images: imageUrls,
        productIds: postTags.map((p) => p.id),
        taggedProducts: postTags.map((p) => ({ id: p.id, name: p.name })),
        createdAt: serverTimestamp(),
        userEmail: user.email,
        userId: user.uid,
        nickname: myName,
      });

      setNewPostText("");
      setTaggedProducts([]);
      setNewPostImages([null]);
      setProductSearch("");
      setShowPostTagger(false);
      setComposerOpen(false);
    } catch (err) {
      console.error("Failed to post:", err);
      notify("Sorry, your post couldn't be published. Please try again.");
    } finally {
      setPosting(false);
    }
  };

  // Paste a screenshot or copied image into the post box
  const composerRef = useRef(null);
  usePasteImages(
    composerRef,
    (files) => {
      setComposerOpen(true);
      setNewPostImages((prev) => [...prev.filter(Boolean), ...files, null]);
    },
    !!user
  );

  const handlePostImageChange = (index, file) => {
    const updated = [...newPostImages];
    updated[index] = file;
    if (updated.every((f) => f !== null)) updated.push(null);
    setNewPostImages(updated);
  };

  const handleRemovePostImage = (index) => {
    const updated = [...newPostImages];
    updated.splice(index, 1);
    if (updated.length === 0 || updated.every((f) => f !== null)) updated.push(null);
    setNewPostImages(updated);
  };

  // ── Comments ──
  const handleNewComment = async (postId) => {
    const text = commentInputs[postId];
    const image = commentImages[postId];
    const tagged = tagsInText(text, commentTaggedProducts[postId]);
    if (!text?.trim() && !image) return;

    let imageUrl = "";
    if (image) {
      const imageRef = ref(await getStorage(), `chat-images/${Date.now()}-${image.name}`);
      await uploadBytes(imageRef, await shrinkImage(image));
      imageUrl = await getDownloadURL(imageRef);
    }

    await addDoc(collection(db, "chat_posts", postId, "comments"), {
      text,
      image: imageUrl,
      productIds: tagged.map((p) => p.id),
      taggedProducts: tagged.map((p) => ({ id: p.id, name: p.name })),
      createdAt: serverTimestamp(),
      userEmail: user.email,
      userId: user.uid,
      nickname: myName,
    });

    setCommentInputs((prev) => ({ ...prev, [postId]: "" }));
    setCommentImages((prev) => ({ ...prev, [postId]: null }));
    setCommentTaggedProducts((prev) => ({ ...prev, [postId]: [] }));
    setCommentProductSearch((prev) => ({ ...prev, [postId]: "" }));
    setCommentTaggerOpen((prev) => ({ ...prev, [postId]: false }));
    setExpandedPosts((prev) => ({ ...prev, [postId]: true }));
  };

  function addCommentProductTag(postId, product) {
    setCommentTaggedProducts((prev) => ({ ...prev, [postId]: addTag(prev[postId] || [], product) }));
    setCommentInputs((prev) => {
      const cur = prev[postId] || "";
      return { ...prev, [postId]: `${cur}${cur && !cur.endsWith(" ") ? " " : ""}${product.name} ` };
    });
    setCommentProductSearch((prev) => ({ ...prev, [postId]: "" }));
    setCommentTaggerOpen((prev) => ({ ...prev, [postId]: false }));
  }

  function removeCommentProductTag(postId, productId) {
    const product = (commentTaggedProducts[postId] || []).find((p) => p.id === productId);
    setCommentTaggedProducts((prev) => ({
      ...prev,
      [postId]: (prev[postId] || []).filter((p) => p.id !== productId),
    }));
    if (product) {
      setCommentInputs((prev) => ({
        ...prev,
        [postId]: removeTagText(prev[postId] || "", product.name),
      }));
    }
  }

  // ── Likes ──
  const toggleLike = async (postId) => {
    if (!user) return;
    const likeRef = doc(db, "chat_posts", postId, "likes", user.uid);
    if (likes[postId]?.includes(user.uid)) {
      await deleteDoc(likeRef);
    } else {
      await setDoc(likeRef, { likedAt: serverTimestamp(), nickname: myName });
    }
  };

  const toggleCommentLike = async (postId, commentId) => {
    if (!user) return;
    try {
      const likeRef = doc(db, "chat_posts", postId, "comments", commentId, "likes", user.uid);
      if (commentLikes[`${postId}-${commentId}`]?.includes(user.uid)) {
        await deleteDoc(likeRef);
      } else {
        await setDoc(likeRef, { likedAt: serverTimestamp(), nickname: myName });
      }
    } catch (error) {
      console.error("Error toggling comment like:", error);
    }
  };

  // ── Deleting ──
  const deletePost = async (postId, imageUrls = []) => {
    if (!(await confirmDialog("Are you sure you want to delete this post?"))) return;
    try {
      const commentsSnapshot = await getDocs(collection(db, "chat_posts", postId, "comments"));
      for (const docSnap of commentsSnapshot.docs) {
        const data = docSnap.data();
        if (data.image) {
          await deleteObject(ref(await getStorage(), data.image)).catch(() => {});
        }
        await deleteDoc(docSnap.ref);
      }
      if (Array.isArray(imageUrls)) {
        for (const url of imageUrls) {
          await deleteObject(ref(await getStorage(), url)).catch(() => {});
        }
      }
      await deleteDoc(doc(db, "chat_posts", postId));
    } catch (err) {
      console.error("Error deleting post:", err);
      notify("Failed to delete post.");
    }
  };

  const deleteComment = async (postId, commentId, imageUrl) => {
    if (!(await confirmDialog("Are you sure you want to delete this comment?"))) return;
    try {
      if (imageUrl) {
        await deleteObject(ref(await getStorage(), imageUrl)).catch(() => {});
      }
      await deleteDoc(doc(db, "chat_posts", postId, "comments", commentId));
    } catch (err) {
      console.error("Error deleting comment:", err);
      notify("Failed to delete comment.");
    }
  };

  const tagsFor = (item) =>
    item.taggedProducts && item.taggedProducts.length > 0
      ? item.taggedProducts
      : (item.productIds || [])
          .map((pid) => products.find((p) => p.id === pid))
          .filter(Boolean)
          .map((p) => ({ id: p.id, name: p.name }));

  // ── Search ──
  const terms = norm(search).split(" ").filter(Boolean);
  const searching = terms.length > 0;
  const hayOf = (item) => norm([item.text, nameFor(item), ...tagsFor(item).map((t) => t.name)].join(" "));
  const hasTerm = (hay) => terms.some((t) => hay.includes(t));
  // Every word must appear somewhere in the conversation (post or its comments)
  const results = searching
    ? posts
        .map((post) => {
          const postComments = comments[post.id] || [];
          const hays = postComments.map(hayOf);
          const all = [hayOf(post), ...hays].join(" ");
          if (!terms.every((t) => all.includes(t))) return null;
          return { post, matchedComments: postComments.filter((_, i) => hasTerm(hays[i])) };
        })
        .filter(Boolean)
    : posts.map((post) => ({ post, matchedComments: [] }));

  const openLightbox = (images, index) => {
    setLightboxImages(images.map((src) => ({ src })));
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  const pendingImages = newPostImages.filter(Boolean);
  const canPost = newPostText.trim() || pendingImages.length > 0;

  return (
    <div className="page">
      <Navbar />
      {/* Full-width banner, like the Recipes page. The artwork has a beige
          frame around it, so it's zoomed slightly to crop that off. */}
      <section className="relative h-28 sm:h-36 overflow-hidden bg-cream-100">
        <img
          src={chatboardImg}
          alt=""
          className="absolute inset-0 w-full h-full object-cover object-[center_29%] scale-[1.12] sm:scale-[1.1]"
          fetchpriority="high"
        />
        {/* The banner artwork already says "Chat Board" */}
        <h1 className="sr-only">Chat Board</h1>
      </section>
      <main className="flex-grow w-full max-w-2xl mx-auto px-4 pt-4 sm:pt-6 pb-6">
        <p className="text-center text-ink-muted text-sm sm:text-base mb-5">
          Share finds, ask questions and swap tips with other Trader Joe's fans.
        </p>

        {/* Composer */}
        {user ? (
          <form ref={composerRef} onSubmit={handleNewPost} className="card p-3 sm:p-4 mb-5">
            <div className="flex gap-3">
              <Avatar name={myName || user.email} />
              <div className="flex-1 min-w-0">
                <MentionInput
                  as="textarea"
                  value={newPostText}
                  onChange={setNewPostText}
                  tags={taggedProducts}
                  onTag={(p) => setTaggedProducts((prev) => addTag(prev, p))}
                  onFocus={() => setComposerOpen(true)}
                  placeholder="Share a find or ask a question…"
                  rows={composerOpen ? 3 : 1}
                  className="w-full resize-none bg-transparent border-0 p-0 pt-2 text-[15px] placeholder:text-ink-faint focus:outline-none focus:ring-0"
                  spellCheck
                />
              </div>
            </div>

            {composerOpen && (
              <div className="mt-3 space-y-3 animate-fade-in">
                <TagChips products={taggedProducts} onRemove={removeProductTag} />

                {showPostTagger && (
                  <ProductTagPicker
                    products={products}
                    excludeIds={taggedProducts.map((p) => p.id)}
                    value={productSearch}
                    onChange={setProductSearch}
                    onPick={addProductTag}
                    onClose={() => {
                      setShowPostTagger(false);
                      setProductSearch("");
                    }}
                    autoFocus
                  />
                )}

                {pendingImages.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {newPostImages.map(
                      (file, index) =>
                        file && (
                          <div key={index} className="relative">
                            <img
                              src={URL.createObjectURL(file)}
                              alt={`Photo ${index + 1}`}
                              className="w-20 h-20 object-cover rounded-xl border border-cream-200"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemovePostImage(index)}
                              className="absolute -top-2 -right-2 bg-ink text-white rounded-full w-6 h-6 flex items-center justify-center shadow"
                              aria-label="Remove photo"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )
                    )}
                  </div>
                )}

                <div className="flex items-center gap-1 pt-2 border-t border-cream-100">
                  <button
                    type="button"
                    onClick={() => setShowPostTagger((s) => !s)}
                    className={`btn-ghost btn-sm h-9 ${showPostTagger ? "bg-brand-50" : ""}`}
                  >
                    <Tag className="w-4 h-4" /> Tag product
                  </button>
                  <label className="btn-ghost btn-sm h-9 cursor-pointer" title="Add a photo, or paste one (Ctrl+V)">
                    <ImagePlus className="w-4 h-4" /> Photo
                    <input
                      type="file"
                      accept={IMAGE_ACCEPT}
                      className="sr-only"
                      onChange={async (e) => {
                        const picked = e.target.files[0];
                        e.target.value = "";
                        const file = await toBrowserImage(picked);
                        if (file) handlePostImageChange(newPostImages.length - 1, file);
                      }}
                    />
                  </label>
                  <button type="submit" disabled={!canPost || posting} className="btn-primary h-9 ml-auto px-5">
                    {posting ? "Posting…" : "Post"}
                  </button>
                </div>
              </div>
            )}
          </form>
        ) : (
          <div className="card p-4 mb-5 flex items-center justify-between gap-3">
            <span className="text-sm text-ink-muted">Join the conversation.</span>
            <Link to="/login" className="btn-primary h-9">Log in to post</Link>
          </div>
        )}

        {/* Search */}
        {!loading && !loadError && posts.length > 0 && (
          <div className="mb-4">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && setSearch("")}
                placeholder="Search the chat"
                aria-label="Search the chat"
                className="w-full h-10 rounded-full bg-white border border-cream-200 pl-10 pr-10 text-[15px] placeholder:text-ink-faint focus:outline-none focus:border-brand-200 focus:ring-4 focus:ring-brand-100 transition [&::-webkit-search-cancel-button]:hidden"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-ink-faint hover:text-ink hover:bg-cream-100"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            {searching && (
              <p className="text-sm text-ink-muted mt-2 px-1" role="status">
                {results.length === 0
                  ? "No conversations match your search."
                  : `${results.length} ${results.length === 1 ? "conversation matches" : "conversations match"}.`}
              </p>
            )}
          </div>
        )}

        {/* Feed */}
        {loading ? (
          <div className="space-y-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="card p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-cream-100 animate-pulse" />
                  <div className="h-3.5 w-32 rounded bg-cream-200 animate-pulse" />
                </div>
                <div className="h-3.5 w-full rounded bg-cream-100 animate-pulse" />
                <div className="h-3.5 w-2/3 rounded bg-cream-100 animate-pulse" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="card p-8 text-center">
            <EmptyIcon icon={MessageCircle} />
            <p className="text-ink-muted">Couldn't load posts right now. Please refresh to try again.</p>
          </div>
        ) : posts.length === 0 ? (
          <div className="card p-8 text-center">
            <EmptyIcon icon={MessageCircle} />
            <p className="text-ink-muted">No posts yet. Start the conversation!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {results.map(({ post, matchedComments }) => {
              const postComments = comments[post.id] || [];
              const expanded = !!expandedPosts[post.id];
              // While searching, collapsed posts show the comments that match
              const shownComments = expanded
                ? postComments
                : matchedComments.length
                ? matchedComments
                : postComments.slice(-1);
              const postLikes = likes[post.id] || [];
              const liked = !!user && postLikes.includes(user.uid);
              const likerNames = postLikes.map((uid) => likerName(uid, likerNicknames));
              // Early posts (Apr 2025) stored a single photo in "image"; later ones use "images"
              const images = post.images?.length ? post.images : post.image ? [post.image] : [];
              const canDelete = !!user && (isAdmin || user.uid === post.userId);

              return (
                <article
                  key={post.id}
                  ref={(el) => (postRefs.current[post.id] = el)}
                  className={`card p-4 transition ${
                    highlightedPostId === post.id ? "ring-2 ring-brand-500 animate-pulse-once" : ""
                  }`}
                >
                  {/* Author */}
                  <header className="flex items-center gap-3">
                    <Avatar name={nameFor(post)} />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-[15px] truncate">{nameFor(post)}</div>
                      <div className="text-xs text-ink-faint">{formatTimestamp(post.createdAt)}</div>
                    </div>
                    {canDelete && (
                      <button
                        onClick={() => deletePost(post.id, images)}
                        className="w-9 h-9 rounded-full flex items-center justify-center text-ink-faint hover:text-red-700 hover:bg-red-50"
                        aria-label="Delete post"
                        title="Delete post"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </header>

                  {/* Body */}
                  {post.text && (
                    <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-line break-words">
                      <ProductMentionText text={post.text} tags={tagsFor(post)} highlight={terms} />
                    </p>
                  )}

                  {images.length === 1 && (
                    <button
                      type="button"
                      onClick={() => openLightbox(images, 0)}
                      className="mt-3 block w-full overflow-hidden rounded-xl bg-cream-100"
                    >
                      <img src={images[0]} alt="Post photo" loading="lazy" className="w-full max-h-[420px] object-cover" />
                    </button>
                  )}
                  {images.length > 1 && (
                    <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl overflow-hidden">
                      {images.slice(0, 4).map((url, index) => (
                        <button
                          key={index}
                          type="button"
                          onClick={() => openLightbox(images, index)}
                          className="relative aspect-square bg-cream-100"
                        >
                          <img src={url} alt={`Post photo ${index + 1}`} loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
                          {index === 3 && images.length > 4 && (
                            <span className="absolute inset-0 bg-black/50 text-white text-lg font-semibold flex items-center justify-center">
                              +{images.length - 4}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-3 flex items-center gap-1 -ml-2">
                    <button
                      onClick={() => (user ? toggleLike(post.id) : null)}
                      disabled={!user}
                      title={likerNames.join(", ") || (user ? "Like" : "Log in to like")}
                      className={`btn btn-sm h-9 px-3 ${liked ? "text-brand-700" : "text-ink-muted"} hover:bg-cream-100 disabled:opacity-100 disabled:pointer-events-auto disabled:cursor-default`}
                      aria-pressed={liked}
                    >
                      <Heart className={`w-[18px] h-[18px] ${liked ? "fill-brand-600 text-brand-600" : ""}`} />
                      {postLikes.length > 0 && postLikes.length}
                      <span className="sr-only">likes</span>
                    </button>
                    <button
                      onClick={() =>
                        expanded
                          ? setExpandedPosts((p) => ({ ...p, [post.id]: false }))
                          : openComments(setExpandedPosts, post.id, !!user)
                      }
                      className={`btn btn-sm h-9 px-3 hover:bg-cream-100 ${expanded ? "text-brand-700" : "text-ink-muted"}`}
                      aria-expanded={expanded}
                    >
                      <MessageCircle className="w-[18px] h-[18px]" />
                      {postComments.length > 0 ? postComments.length : user ? <span className="text-sm">Comment</span> : null}
                      <span className="sr-only">comments</span>
                    </button>
                  </div>
                  {likerNames.length > 0 && (
                    <p className="text-xs text-ink-faint mt-0.5">{likedByText(likerNames)}</p>
                  )}

                  {/* Comments */}
                  {postComments.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-cream-100 space-y-3">
                      {!expanded && shownComments.length < postComments.length && (
                        <button
                          onClick={() => openComments(setExpandedPosts, post.id, false)}
                          className="text-sm font-semibold text-ink-muted hover:text-ink"
                        >
                          View all {postComments.length} comments
                        </button>
                      )}

                      {shownComments.map((comment) => {
                        const key = `${post.id}-${comment.id}`;
                        const cLikes = commentLikes[key] || [];
                        const cLiked = !!user && cLikes.includes(user.uid);
                        const cNames = cLikes.map((uid) => likerName(uid, commentLikerNicknames));
                        return (
                          <div key={comment.id} className="flex gap-2.5">
                            <Avatar name={nameFor(comment)} size="w-8 h-8 text-xs" />
                            <div className="min-w-0 flex-1">
                              <div className="inline-block max-w-full rounded-2xl bg-cream-100 px-3 py-2">
                                <div className="text-[13px] font-semibold">{nameFor(comment)}</div>
                                {comment.text && (
                                  <p className="text-[14px] leading-snug whitespace-pre-line break-words">
                                    <ProductMentionText text={comment.text} tags={tagsFor(comment)} highlight={terms} />
                                  </p>
                                )}
                              </div>
                              {comment.image && (
                                <button
                                  type="button"
                                  onClick={() => openLightbox([comment.image], 0)}
                                  className="block mt-1.5"
                                >
                                  <img src={comment.image} alt="Comment photo" loading="lazy" className="w-40 h-auto rounded-xl" />
                                </button>
                              )}
                              <div className="flex items-center gap-3 mt-1 pl-3 text-xs text-ink-faint">
                                <span>{formatTimestamp(comment.createdAt)}</span>
                                <button
                                  onClick={() => toggleCommentLike(post.id, comment.id)}
                                  disabled={!user}
                                  title={cNames.join(", ") || undefined}
                                  className={`inline-flex items-center gap-1 font-semibold disabled:cursor-default ${
                                    cLiked ? "text-brand-700" : "hover:text-ink"
                                  }`}
                                >
                                  <Heart className={`w-3.5 h-3.5 ${cLiked ? "fill-brand-600 text-brand-600" : ""}`} />
                                  {cLikes.length > 0 ? cLikes.length : "Like"}
                                </button>
                                {!!user && (isAdmin || user.uid === comment.userId) && (
                                  <button
                                    onClick={() => deleteComment(post.id, comment.id, comment.image)}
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

                      {expanded && postComments.length > 1 && (
                        <button
                          onClick={() => setExpandedPosts((p) => ({ ...p, [post.id]: false }))}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-ink-faint hover:text-ink"
                        >
                          <ChevronDown className="w-3.5 h-3.5 rotate-180" /> Show fewer
                        </button>
                      )}
                    </div>
                  )}

                  {/* Comment composer */}
                  {user && expanded ? (
                    <div className="mt-3 space-y-2">
                      <TagChips
                        products={commentTaggedProducts[post.id] || []}
                        onRemove={(pid) => removeCommentProductTag(post.id, pid)}
                      />
                      {commentTaggerOpen[post.id] && (
                        <ProductTagPicker
                          products={products}
                          excludeIds={(commentTaggedProducts[post.id] || []).map((p) => p.id)}
                          value={commentProductSearch[post.id] || ""}
                          onChange={(v) => setCommentProductSearch((prev) => ({ ...prev, [post.id]: v }))}
                          onPick={(product) => addCommentProductTag(post.id, product)}
                          onClose={() => {
                            setCommentTaggerOpen((prev) => ({ ...prev, [post.id]: false }));
                            setCommentProductSearch((prev) => ({ ...prev, [post.id]: "" }));
                          }}
                          autoFocus
                        />
                      )}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleNewComment(post.id);
                        }}
                        className="flex items-center gap-2"
                      >
                        <Avatar name={myName || user.email} size="w-8 h-8 text-xs" />
                        <div className="relative flex-1">
                          <MentionInput
                            id={`comment-input-${post.id}`}
                            type="text"
                            placeholder="Write a comment…"
                            value={commentInputs[post.id] || ""}
                            onChange={(v) => setCommentInputs((prev) => ({ ...prev, [post.id]: v }))}
                            tags={commentTaggedProducts[post.id] || []}
                            onTag={(p) =>
                              setCommentTaggedProducts((prev) => ({ ...prev, [post.id]: addTag(prev[post.id] || [], p) }))
                            }
                            className="w-full h-10 rounded-full bg-cream-100 border border-transparent pl-4 pr-20 text-[15px] placeholder:text-ink-faint focus:outline-none focus:bg-white focus:border-brand-200 focus:ring-4 focus:ring-brand-100 transition"
                          />
                          <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center">
                            <button
                              type="button"
                              onClick={() =>
                                setCommentTaggerOpen((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                              }
                              className="w-8 h-8 rounded-full flex items-center justify-center text-ink-faint hover:text-brand-800 hover:bg-white"
                              aria-label="Tag a product"
                              title="Tag a product"
                            >
                              <Tag className="w-4 h-4" />
                            </button>
                            <button
                              type="submit"
                              disabled={!(commentInputs[post.id] || "").trim()}
                              className="w-8 h-8 rounded-full flex items-center justify-center text-brand-800 hover:bg-white disabled:text-ink-faint/50"
                              aria-label="Send comment"
                            >
                              <Send className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </form>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </main>
      {lightboxOpen && (
        <Lightbox
          open={lightboxOpen}
          close={() => setLightboxOpen(false)}
          index={lightboxIndex}
          slides={lightboxImages}
          plugins={[Zoom]}
          zoom={{ maxZoomPixelRatio: 4 }}
        />
      )}
      <Footer />
    </div>
  );
}
