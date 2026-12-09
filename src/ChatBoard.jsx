import { useState, useEffect, useMemo, useRef } from "react";
import { notify, confirmDialog } from "./feedback";
import {
  X,
  Heart,
  MessageCircle,
  ImagePlus,
  Tag,
  Send,
  Reply,
  Trash2,
  ChevronDown,
  ChevronRight,
  Search,
  Share2,
  ShoppingBasket,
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
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";
import EmptyIcon from "./EmptyIcon";
import { norm, loadProducts } from "./productIndex";
import { MentionInput, ProductMentionText, addTag, tagsInText, removeTagText } from "./ProductMentions";
import { BannerBackLink } from "./BackLink";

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

// Soft colours so different people are easy to tell apart at a glance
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

const millis = (t) => (t?.toMillis ? t.toMillis() : t?.seconds ? t.seconds * 1000 : Date.now());

function fullDate(timestamp) {
  if (!timestamp?.toDate) return "";
  return timestamp.toDate().toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

const SORTS = [
  { id: "new", label: "Newest" },
  { id: "active", label: "Active" },
  { id: "top", label: "Popular" },
];
const PAGE_SIZE = 15;

function Avatar({ name, size = "w-10 h-10 text-sm" }) {
  return (
    <span
      className={`${size} shrink-0 rounded-full ${avatarColor(name)} font-semibold flex items-center justify-center`}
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
  // Which comment the comment box is replying to, per post ({ id, name }); none = reply to the post
  const [replyTarget, setReplyTarget] = useState({});
  const [highlightedPostId, setHighlightedPostId] = useState(null);
  const [searchParams] = useSearchParams();
  // Search the chat (posts, comments, names and tagged products); ?q= prefills it
  const [search, setSearch] = useState(() => searchParams.get("q") || "");
  const [sort, setSort] = useState("new");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const navigate = useNavigate();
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
      const id = highlightedPostId;
      const scroll = (behavior) => postRefs.current[id]?.scrollIntoView({ behavior, block: "center" });
      // Photos above the post can finish loading after the first scroll and push
      // it down, so line it up again a moment later
      const timers = [
        setTimeout(() => scroll("smooth"), 90),
        setTimeout(() => scroll("smooth"), 1200),
        setTimeout(() => setHighlightedPostId(null), 4000),
      ];
      return () => timers.forEach(clearTimeout);
    }
  }, [highlightedPostId, posts, visibleCount]);

  // Live comments and likes for each post, and likes for each comment.
  // Listeners are added once per post/comment and removed when it's gone,
  // rather than all being rebuilt whenever anything changes (which re-read
  // every post's data on each new comment).
  const postListeners = useRef(new Map()); // postId -> [unsub, unsub]
  const commentLikeListeners = useRef(new Map()); // "postId/commentId" -> unsub
  useEffect(
    () => () => {
      postListeners.current.forEach((subs) => subs.forEach((u) => u()));
      postListeners.current.clear();
      commentLikeListeners.current.forEach((u) => u());
      commentLikeListeners.current.clear();
    },
    []
  );

  useEffect(() => {
    const live = new Set(posts.map((p) => p.id));
    for (const [id, subs] of postListeners.current) {
      if (!live.has(id)) {
        subs.forEach((u) => u());
        postListeners.current.delete(id);
      }
    }
    posts.forEach((post) => {
      if (postListeners.current.has(post.id)) return;
      const commentQuery = query(collection(db, "chat_posts", post.id, "comments"), orderBy("createdAt", "asc"));
      postListeners.current.set(post.id, [
        onSnapshot(commentQuery, (snapshot) => {
          setComments((prev) => ({
            ...prev,
            [post.id]: snapshot.docs.map((d) => ({ id: d.id, ...d.data() })),
          }));
        }),
        onSnapshot(collection(db, "chat_posts", post.id, "likes"), (snapshot) => {
          setLikes((prev) => ({ ...prev, [post.id]: snapshot.docs.map((d) => d.id) }));
          const names = {};
          snapshot.docs.forEach((d) => {
            if (d.data().nickname) names[d.id] = d.data().nickname;
          });
          setLikerNicknames((prev) => ({ ...prev, ...names }));
        }),
      ]);
    });
  }, [posts]);

  useEffect(() => {
    const live = new Set();
    Object.entries(comments).forEach(([postId, commentList]) => {
      commentList.forEach((comment) => {
        const key = `${postId}/${comment.id}`;
        live.add(key);
        if (commentLikeListeners.current.has(key)) return;
        commentLikeListeners.current.set(
          key,
          onSnapshot(collection(db, "chat_posts", postId, "comments", comment.id, "likes"), (snapshot) => {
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
    for (const [key, unsub] of commentLikeListeners.current) {
      if (!live.has(key)) {
        unsub();
        commentLikeListeners.current.delete(key);
      }
    }
  }, [comments]);

  // Approved products (with thumbnails), shared with the navbar search
  useEffect(() => {
    let ignore = false;
    loadProducts().then((list) => !ignore && setProducts(list));
    return () => {
      ignore = true;
    };
  }, []);
  const productById = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);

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

    const target = replyTarget[postId];
    await addDoc(collection(db, "chat_posts", postId, "comments"), {
      text,
      image: imageUrl,
      // Replies to a comment (not the post itself) point at it
      ...(target ? { replyTo: target.id, replyToName: target.name } : {}),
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
    setReplyTarget((prev) => ({ ...prev, [postId]: null }));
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

  // Sorting: newest posts, most recent activity (post or comment), or most liked/discussed
  const lastActivity = (post) =>
    Math.max(millis(post.createdAt), ...(comments[post.id] || []).map((c) => millis(c.createdAt)));
  const popularity = (post) => (likes[post.id]?.length || 0) + (comments[post.id]?.length || 0) * 1.5;
  const sorted =
    sort === "new"
      ? results
      : [...results].sort((a, b) =>
          sort === "active"
            ? lastActivity(b.post) - lastActivity(a.post)
            : popularity(b.post) - popularity(a.post) || millis(b.post.createdAt) - millis(a.post.createdAt)
        );
  // Show posts a page at a time (all matches while searching)
  const shown = searching ? sorted : sorted.slice(0, visibleCount);

  // A shared link to an older post (?post=ID) must render it, even past the first page
  useEffect(() => {
    if (!highlightedPostId) return;
    const i = sorted.findIndex((r) => r.post.id === highlightedPostId);
    if (i >= visibleCount) setVisibleCount(i + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightedPostId, posts, sort]);

  // Products mentioned most across posts and comments (desktop sidebar)
  const talkedAbout = useMemo(() => {
    const counts = new Map();
    const add = (item) =>
      tagsFor(item).forEach((t) => counts.set(t.id, { tag: t, n: (counts.get(t.id)?.n || 0) + 1 }));
    posts.forEach((post) => {
      add(post);
      (comments[post.id] || []).forEach(add);
    });
    return [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posts, comments, products]);

  const sharePost = async (post) => {
    const url = `${window.location.origin}/chat?post=${post.id}`;
    // Phones: the native share sheet. Computers: copy the link.
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: "Rater Joe's chat", text: (post.text || "").slice(0, 120), url });
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      notify("Link to this post copied.");
    } catch {
      window.prompt("Copy this link:", url);
    }
  };

  // Latest comments across the chat (desktop sidebar)
  const recentComments = posts
    .flatMap((post) => (comments[post.id] || []).map((comment) => ({ comment, post })))
    .sort((a, b) => millis(b.comment.createdAt) - millis(a.comment.createdAt))
    .slice(0, 5);

  const jumpToPost = (postId) => {
    setSearch(""); // make sure it isn't filtered out
    setHighlightedPostId(null);
    setTimeout(() => setHighlightedPostId(postId), 0);
  };

  const filterByProduct = (name) => {
    setSearch(name);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Close the post box when clicking elsewhere, if nothing has been written yet
  const composerEmpty = !newPostText.trim() && newPostImages.every((f) => !f) && taggedProducts.length === 0;
  useEffect(() => {
    if (!composerOpen || !composerEmpty) return;
    const onDown = (e) => {
      if (composerRef.current && !composerRef.current.contains(e.target)) {
        setComposerOpen(false);
        setShowPostTagger(false);
      }
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [composerOpen, composerEmpty]);

  const previewUrls = useMemo(
    () => newPostImages.map((f) => (f ? URL.createObjectURL(f) : null)),
    [newPostImages]
  );
  useEffect(() => () => previewUrls.forEach((u) => u && URL.revokeObjectURL(u)), [previewUrls]);

  // The comment box: replies to the post, or (after "Reply") to a comment
  const renderCommentBox = (post) => {
    const target = replyTarget[post.id];
    return (
                      <div className={target ? "space-y-2" : "mt-3 space-y-2"}>
                        {target && (
                          <div className="flex items-center gap-2 text-xs text-ink-muted pl-10">
                            <span>
                              Replying to <span className="font-semibold text-ink">{target.name}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setReplyTarget((prev) => ({ ...prev, [post.id]: null }))}
                              className="font-semibold text-ink-faint hover:text-ink"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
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
                          className="flex items-start gap-2"
                        >
                          <Avatar name={myName || user.email} size="w-8 h-8 text-xs mt-1" />
                          <div className="relative flex-1 min-w-0">
                            <MentionInput
                              as="textarea"
                              rows={1}
                              id={`comment-input-${post.id}`}
                              placeholder={target ? `Reply to ${target.name}…` : "Comment on this post…"}
                              autoGrow
                              enterToSubmit
                              onKeyDown={(e) => {
                                if (e.key === "Escape" && target) setReplyTarget((prev) => ({ ...prev, [post.id]: null }));
                              }}
                              value={commentInputs[post.id] || ""}
                              onChange={(v) => setCommentInputs((prev) => ({ ...prev, [post.id]: v }))}
                              tags={commentTaggedProducts[post.id] || []}
                              onTag={(p) =>
                                setCommentTaggedProducts((prev) => ({ ...prev, [post.id]: addTag(prev[post.id] || [], p) }))
                              }
                              className="block w-full min-h-10 resize-none overflow-hidden rounded-[20px] bg-cream-100 border border-transparent pl-4 pr-20 py-[9px] text-[15px] leading-[1.4] placeholder:text-ink-faint focus:outline-none focus:bg-white focus:border-brand-200 focus:ring-4 focus:ring-brand-100 transition-colors"
                            />
                            <div className="absolute right-1 bottom-1 flex items-center">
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
    );
  };

  // One comment (or reply) in a post's thread
  const renderComment = (post, comment, byId) => {
                          const key = `${post.id}-${comment.id}`;
                          const cLikes = commentLikes[key] || [];
                          const cLiked = !!user && cLikes.includes(user.uid);
                          const cNames = cLikes.map((uid) => likerName(uid, commentLikerNicknames));
    return (
                            <div className="flex gap-2.5">
                              <Avatar name={nameFor(comment)} size="w-8 h-8 text-xs" />
                              <div className="min-w-0 flex-1">
                                <div className="inline-block max-w-full rounded-2xl bg-cream-100 px-3 py-2">
                                  <div className="text-[13px] font-semibold">
                                    {nameFor(comment)}
                                    {/* Reply to a reply: say who it answers */}
                                    {comment.replyTo && byId[comment.replyTo]?.replyTo && comment.replyToName && (
                                      <span className="font-normal text-ink-faint"> › {comment.replyToName}</span>
                                    )}
                                  </div>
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
                                  <span title={fullDate(comment.createdAt)}>{formatTimestamp(comment.createdAt)}</span>
                                  <button
                                    onClick={() => (user ? toggleCommentLike(post.id, comment.id) : navigate("/login"))}
                                    title={cNames.join(", ") || (user ? "Like" : "Log in to like")}
                                    className={`inline-flex items-center gap-1 font-semibold ${
                                      cLiked ? "text-brand-700" : "hover:text-ink"
                                    }`}
                                  >
                                    <Heart className={`w-3.5 h-3.5 ${cLiked ? "fill-brand-600 text-brand-600" : ""}`} />
                                    {cLikes.length > 0 ? cLikes.length : "Like"}
                                  </button>
                                  {user && (
                                    <button
                                      onClick={() => {
                                        setReplyTarget((prev) => ({ ...prev, [post.id]: { id: comment.id, name: nameFor(comment) } }));
                                        openComments(setExpandedPosts, post.id, true);
                                      }}
                                      className="font-semibold hover:text-ink"
                                    >
                                      Reply
                                    </button>
                                  )}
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
  };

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
        <BannerBackLink />
      </section>

      <div className="flex-grow w-full max-w-5xl mx-auto px-4 pt-4 sm:pt-6 pb-8 lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-8 lg:items-start">
        <main className="w-full max-w-2xl mx-auto lg:mx-0 lg:max-w-none min-w-0">
          <p className="text-center lg:text-left text-ink-muted text-sm sm:text-base mb-4 sm:mb-5">
            Share finds, ask questions, and swap tips<span className="hidden sm:inline"> with other Trader Joe's fans</span>.
          </p>

          {/* Composer */}
          {user ? (
            <form
              ref={composerRef}
              onSubmit={handleNewPost}
              className={`card p-3 sm:p-4 mb-4 transition ${composerOpen ? "ring-4 ring-brand-100 border-brand-200" : ""}`}
            >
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
                    onKeyDown={(e) => {
                      // Ctrl/Cmd+Enter posts; Escape on an empty box closes it
                      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault();
                        if (canPost && !posting) handleNewPost(e);
                      } else if (e.key === "Escape" && composerEmpty) {
                        e.currentTarget.blur();
                        setComposerOpen(false);
                      }
                    }}
                    placeholder={composerOpen ? "What did you find? Type a product name to tag it…" : "Post a find or question…"}
                    rows={composerOpen ? 3 : 1}
                    className="w-full resize-none bg-transparent border-0 p-0 pt-2 text-[15px] placeholder:text-ink-faint focus:outline-none focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                    spellCheck
                  />
                </div>
                {!composerOpen && (
                  <button
                    type="button"
                    onClick={() => {
                      setComposerOpen(true);
                      composerRef.current?.querySelector("input[type=file]")?.click();
                    }}
                    className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-ink-muted hover:text-brand-800 hover:bg-cream-100"
                    aria-label="Add a photo"
                    title="Add a photo"
                  >
                    <ImagePlus className="w-5 h-5" />
                  </button>
                )}
              </div>

              {/* Kept mounted (hidden) so both photo buttons can open it */}
              <input
                type="file"
                accept={IMAGE_ACCEPT}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={async (e) => {
                  const picked = e.target.files[0];
                  e.target.value = "";
                  const file = await toBrowserImage(picked);
                  if (file) {
                    setComposerOpen(true);
                    setNewPostImages((prev) => [...prev.filter(Boolean), file, null]);
                  }
                }}
              />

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
                            <div key={previewUrls[index]} className="relative">
                              <img
                                src={previewUrls[index]}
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
                      <Tag className="w-4 h-4" /> <span className="hidden min-[360px]:inline">Tag product</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => composerRef.current?.querySelector("input[type=file]")?.click()}
                      className="btn-ghost btn-sm h-9"
                      title="Add a photo"
                    >
                      <ImagePlus className="w-4 h-4" /> Photo
                    </button>
                    <span className="hidden md:inline text-xs text-ink-faint ml-1">Ctrl+Enter to post</span>
                    <button type="submit" disabled={!canPost || posting} className="btn-primary h-9 ml-auto px-5">
                      {posting ? "Posting…" : "Post"}
                    </button>
                  </div>
                </div>
              )}
            </form>
          ) : (
            <div className="card p-4 mb-4 flex items-center justify-between gap-3">
              <span className="text-sm text-ink-muted">Join the conversation: post, comment, and like.</span>
              <Link to="/login" className="btn-primary h-9 shrink-0">Log in</Link>
            </div>
          )}

          {/* Search + sort */}
          {!loading && !loadError && posts.length > 0 && (
            <div className="mb-4">
              <div className="flex gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 text-ink-faint pointer-events-none" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => e.key === "Escape" && setSearch("")}
                    placeholder="Search"
                    aria-label="Search the chat"
                    className={`w-full h-10 rounded-full bg-white border border-cream-200 pl-9 sm:pl-10 ${search ? "pr-9 sm:pr-10" : "pr-2"} text-[15px] placeholder:text-ink-faint focus:outline-none focus:border-brand-200 focus:ring-4 focus:ring-brand-100 transition [&::-webkit-search-cancel-button]:hidden`}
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
                <div className="inline-flex p-1 rounded-full bg-cream-100 shrink-0" role="tablist" aria-label="Sort posts">
                  {SORTS.map((o) => (
                    <button
                      key={o.id}
                      role="tab"
                      aria-selected={sort === o.id}
                      onClick={() => {
                        setSort(o.id);
                        setVisibleCount(PAGE_SIZE);
                      }}
                      className={`h-8 px-2 min-[380px]:px-2.5 sm:px-3.5 rounded-full text-[13px] sm:text-sm font-semibold transition ${
                        sort === o.id ? "bg-white text-ink shadow-sm" : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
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
            <div className="space-y-3 sm:space-y-4">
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
            <div className="space-y-3 sm:space-y-4">
              {shown.map(({ post, matchedComments }) => {
                const postComments = comments[post.id] || [];
                const expanded = !!expandedPosts[post.id];
                // While searching, collapsed posts show the comments that match
                // Threads: top-level comments, each followed by its replies
                // (a reply to a reply joins the same thread)
                const byId = Object.fromEntries(postComments.map((c) => [c.id, c]));
                const rootOf = (c) => {
                  let x = c;
                  for (let n = 0; x.replyTo && byId[x.replyTo] && n < 20; n++) x = byId[x.replyTo];
                  return x.id;
                };
                const topLevel = postComments.filter((c) => !c.replyTo || !byId[c.replyTo]);
                const repliesOf = {};
                postComments.forEach((c) => {
                  if (c.replyTo && byId[c.replyTo]) (repliesOf[rootOf(c)] ||= []).push(c);
                });
                const target = replyTarget[post.id];
                const targetRoot = target && byId[target.id] ? rootOf(byId[target.id]) : null;
                // Collapsed: the newest thread's first comment (search: the matching comments)
                const shownComments = expanded
                  ? postComments
                  : matchedComments.length
                  ? matchedComments
                  : topLevel.slice(-1);
                const postLikes = likes[post.id] || [];
                const liked = !!user && postLikes.includes(user.uid);
                const likerNames = postLikes.map((uid) => likerName(uid, likerNicknames));
                // Early posts (Apr 2025) stored a single photo in "image"; later ones use "images"
                const images = post.images?.length ? post.images : post.image ? [post.image] : [];
                const canDelete = !!user && (isAdmin || user.uid === post.userId);
                const postTags = tagsFor(post);

                return (
                  <article
                    key={post.id}
                    ref={(el) => (postRefs.current[post.id] = el)}
                    className={`card p-4 scroll-mt-24 transition ${
                      highlightedPostId === post.id ? "ring-2 ring-brand-500 animate-pulse-once" : ""
                    }`}
                  >
                    {/* Author */}
                    <header className="flex items-center gap-2.5">
                      <Avatar name={nameFor(post)} />
                      <div className="min-w-0 flex-1 flex items-baseline gap-1.5">
                        <span className="font-semibold text-[15px] truncate">{nameFor(post)}</span>
                        <span className="text-xs text-ink-faint shrink-0" title={fullDate(post.createdAt)}>
                          · {formatTimestamp(post.createdAt)}
                        </span>
                      </div>
                      {canDelete && (
                        <button
                          onClick={() => deletePost(post.id, images)}
                          className="w-9 h-9 -mr-1 rounded-full flex items-center justify-center text-ink-faint hover:text-red-700 hover:bg-red-50"
                          aria-label="Delete post"
                          title="Delete post"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </header>

                    {/* Body */}
                    {post.text && (
                      <p className="mt-2.5 text-[15px] leading-relaxed whitespace-pre-line break-words">
                        <ProductMentionText text={post.text} tags={postTags} highlight={terms} />
                      </p>
                    )}

                    {images.length === 1 && (
                      <button
                        type="button"
                        onClick={() => openLightbox(images, 0)}
                        className="mt-3 block w-full overflow-hidden rounded-xl bg-cream-100"
                      >
                        <img src={images[0]} alt="Post photo" loading="lazy" className="w-full max-h-[360px] sm:max-h-[440px] object-cover" />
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

                    {/* Tagged products, as small cards linking to them */}
                    {postTags.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {postTags.map((t) => {
                          const thumb = productById[t.id]?.thumb;
                          return (
                            <Link
                              key={t.id}
                              to={`/products/${t.id}`}
                              className="inline-flex items-center gap-2 h-10 max-w-full pl-1 pr-2.5 rounded-full border border-cream-200 bg-cream hover:border-brand-200 hover:bg-white transition text-sm font-medium"
                            >
                              {thumb ? (
                                <img src={thumb} alt="" loading="lazy" className="w-8 h-8 rounded-full object-cover bg-cream-100 shrink-0" />
                              ) : (
                                <span className="w-8 h-8 rounded-full bg-cream-100 text-ink-faint flex items-center justify-center shrink-0">
                                  <ShoppingBasket className="w-4 h-4" />
                                </span>
                              )}
                              <span className="truncate">{t.name}</span>
                              <ChevronRight className="w-4 h-4 text-ink-faint shrink-0" />
                            </Link>
                          );
                        })}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="mt-2 flex items-center gap-0.5 -ml-2">
                      <button
                        onClick={() => (user ? toggleLike(post.id) : navigate("/login"))}
                        title={likerNames.join(", ") || (user ? "Like" : "Log in to like")}
                        className={`btn btn-sm h-9 px-2.5 ${liked ? "text-brand-700" : "text-ink-muted"} hover:bg-cream-100`}
                        aria-pressed={liked}
                      >
                        <Heart className={`w-[18px] h-[18px] transition-transform active:scale-125 ${liked ? "fill-brand-600 text-brand-600" : ""}`} />
                        {postLikes.length > 0 && postLikes.length}
                        <span className="sr-only">{postLikes.length === 1 ? "like" : "likes"}</span>
                      </button>
                      {/* Show/hide the comments */}
                      {postComments.length > 0 && (
                        <button
                          onClick={() =>
                            expanded
                              ? setExpandedPosts((p) => ({ ...p, [post.id]: false }))
                              : openComments(setExpandedPosts, post.id, false)
                          }
                          className={`btn btn-sm h-9 px-2.5 hover:bg-cream-100 ${expanded ? "text-brand-700" : "text-ink-muted"}`}
                          aria-expanded={expanded}
                          title={expanded ? "Hide comments" : "Show comments"}
                        >
                          <MessageCircle className="w-[18px] h-[18px]" />
                          {postComments.length}
                          <span className="sr-only">{postComments.length === 1 ? "comment" : "comments"}</span>
                        </button>
                      )}
                      {/* Reply to the post itself (Reply under a comment answers that comment) */}
                      <button
                        onClick={() => {
                          if (!user) return navigate("/login");
                          setReplyTarget((prev) => ({ ...prev, [post.id]: null }));
                          openComments(setExpandedPosts, post.id, true);
                        }}
                        className="btn btn-sm h-9 px-2.5 text-ink-muted hover:bg-cream-100"
                      >
                        <Reply className="w-[18px] h-[18px]" />
                        <span className="text-sm">Reply</span>
                      </button>
                      <button
                        onClick={() => sharePost(post)}
                        className="btn btn-sm h-9 px-2.5 text-ink-muted hover:bg-cream-100"
                        aria-label="Share this post"
                        title="Share this post"
                      >
                        <Share2 className="w-[17px] h-[17px]" />
                      </button>
                      {likerNames.length > 0 && (
                        <span className="ml-auto pl-2 min-w-0 truncate text-xs text-ink-faint" title={likerNames.join(", ")}>
                          {likedByText(likerNames)}
                        </span>
                      )}
                    </div>

                    {/* Comments */}
                    {postComments.length > 0 && (
                      <div className="mt-2 pt-3 border-t border-cream-100 space-y-3">
                        {!expanded && shownComments.length < postComments.length && (
                          <button
                            onClick={() => openComments(setExpandedPosts, post.id, false)}
                            className="text-sm font-semibold text-ink-muted hover:text-ink"
                          >
                            View all {postComments.length} comments
                          </button>
                        )}

                        {(expanded ? topLevel : shownComments).map((comment) => {
                          const replies = expanded ? repliesOf[comment.id] || [] : [];
                          const hiddenReplies = !expanded && !searching ? (repliesOf[comment.id] || []).length : 0;
                          return (
                            <div key={comment.id} className="space-y-2.5">
                              {renderComment(post, comment, byId)}
                              {(replies.length > 0 || targetRoot === comment.id) && (
                                <div className="ml-10 space-y-2.5">
                                  {replies.map((reply) => (
                                    <div key={reply.id}>{renderComment(post, reply, byId)}</div>
                                  ))}
                                  {/* Replying in this thread: the box sits right under it */}
                                  {targetRoot === comment.id && renderCommentBox(post)}
                                </div>
                              )}
                              {hiddenReplies > 0 && (
                                <button
                                  onClick={() => openComments(setExpandedPosts, post.id, false)}
                                  className="ml-10 text-xs font-semibold text-ink-muted hover:text-ink"
                                >
                                  View {hiddenReplies} {hiddenReplies === 1 ? "reply" : "replies"}
                                </button>
                              )}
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
                    {expanded && !user && (
                      <p className="mt-3 text-sm text-ink-muted">
                        <Link to="/login" className="font-semibold text-brand-800 hover:underline">Log in</Link> to comment.
                      </p>
                    )}
                    {user && expanded && !targetRoot ? renderCommentBox(post) : null}
                  </article>
                );
              })}

              {!searching && sorted.length > shown.length && (
                <button
                  onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  className="btn-secondary w-full h-11"
                >
                  Show more posts
                </button>
              )}
            </div>
          )}
        </main>

        {/* Desktop sidebar */}
        <aside className="hidden lg:block sticky top-20 space-y-4">
          {talkedAbout.length > 0 && (
            <div className="card p-4">
              <h2 className="font-display text-lg font-semibold">Most talked about</h2>
              <p className="text-xs text-ink-faint mt-0.5 mb-2">Click one to see its conversations.</p>
              <ul className="-mx-2">
                {talkedAbout.map(({ tag, n }) => {
                  const thumb = productById[tag.id]?.thumb;
                  return (
                    <li key={tag.id}>
                      <button
                        onClick={() => filterByProduct(tag.name)}
                        className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl text-left hover:bg-cream-100 transition"
                      >
                        {thumb ? (
                          <img src={thumb} alt="" loading="lazy" className="w-9 h-9 rounded-lg object-cover bg-cream-100 shrink-0" />
                        ) : (
                          <span className="w-9 h-9 rounded-lg bg-cream-100 text-ink-faint flex items-center justify-center shrink-0">
                            <ShoppingBasket className="w-4 h-4" />
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium truncate">{tag.name}</span>
                          <span className="block text-xs text-ink-faint">
                            {n} mention{n === 1 ? "" : "s"}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {recentComments.length > 0 && (
            <div className="card p-4">
              <h2 className="font-display text-lg font-semibold">Recent comments</h2>
              <p className="text-xs text-ink-faint mt-0.5 mb-2">Jump into the latest conversations.</p>
              <ul className="-mx-2">
                {recentComments.map(({ comment, post }) => (
                  <li key={comment.id}>
                    <button
                      onClick={() => jumpToPost(post.id)}
                      className="w-full flex gap-2.5 px-2 py-2 rounded-xl text-left hover:bg-cream-100 transition"
                    >
                      <Avatar name={nameFor(comment)} size="w-8 h-8 text-xs" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm leading-snug line-clamp-2 break-words">
                          <span className="font-semibold">{nameFor(comment)}</span>{" "}
                          {/* Older comments stored tags as "[Name]": show just the name */}
                          {(comment.text || "shared a photo").replace(/\[([^\]]+)\]/g, "$1")}
                        </span>
                        <span className="block text-xs text-ink-faint mt-0.5 truncate">
                          {formatTimestamp(comment.createdAt)} · on "{(post.text || "a photo post").slice(0, 60)}"
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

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
