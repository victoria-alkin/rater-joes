// "In the chat": chat posts and comments that tag this product, shown on its
// product page with links to the conversation (/chat?post=ID opens that post
// with its comments and highlights it).
//
// Posts and comments store the ids of products tagged in them (productIds).
// Comments are found with a collection-group query, which needs the
// "comments" collection-group read rule and index; without them, only posts
// are shown.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { collection, collectionGroup, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { MessageCircle, ChevronRight, CornerDownRight } from "lucide-react";
import { db } from "./firebase";

const millis = (t) => (t?.toMillis ? t.toMillis() : t?.seconds ? t.seconds * 1000 : 0);

function shortDate(t) {
  const ms = millis(t);
  if (!ms) return "";
  const d = new Date(ms);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
}

/** Chat threads mentioning a product, newest activity first. null while loading. */
export function useChatMentions(productId) {
  const [threads, setThreads] = useState(null);

  useEffect(() => {
    if (!productId) return;
    let ignore = false;
    (async () => {
      const byPost = new Map(); // postId -> { post, comments: [] }
      const touch = (id) => {
        if (!byPost.has(id)) byPost.set(id, { id, post: null, comments: [] });
        return byPost.get(id);
      };
      try {
        const posts = await getDocs(query(collection(db, "chat_posts"), where("productIds", "array-contains", productId)));
        posts.forEach((d) => (touch(d.id).post = { id: d.id, ...d.data() }));
      } catch (err) {
        console.warn("Couldn't load chat posts for product:", err);
      }
      try {
        const comments = await getDocs(
          query(collectionGroup(db, "comments"), where("productIds", "array-contains", productId))
        );
        comments.forEach((d) => {
          const parent = d.ref.parent.parent; // chat_posts/{postId} (or a recipe)
          if (!parent || parent.parent.id !== "chat_posts") return;
          touch(parent.id).comments.push({ id: d.id, ...d.data() });
        });
        // Load posts we only know about through a comment
        await Promise.all(
          [...byPost.values()]
            .filter((t) => !t.post)
            .map(async (t) => {
              const s = await getDoc(doc(db, "chat_posts", t.id)).catch(() => null);
              if (s?.exists()) t.post = { id: s.id, ...s.data() };
            })
        );
      } catch (err) {
        // Rule/index for comment search not deployed yet: posts only
        console.warn("Couldn't search chat comments for product:", err?.code || err);
      }
      const list = [...byPost.values()]
        .filter((t) => t.post)
        .map((t) => {
          t.comments.sort((a, b) => millis(a.createdAt) - millis(b.createdAt));
          t.latest = Math.max(millis(t.post.createdAt), ...t.comments.map((c) => millis(c.createdAt)));
          return t;
        })
        .sort((a, b) => b.latest - a.latest);
      if (!ignore) setThreads(list);
    })();
    return () => {
      ignore = true;
    };
  }, [productId]);

  return threads;
}

/** Small link under the product title: "Mentioned in 2 chat posts". */
export function ChatMentionsLink({ threads }) {
  if (!threads?.length) return null;
  return (
    <a
      href="#chat"
      onClick={(e) => {
        e.preventDefault();
        document.getElementById("chat")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }}
      className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-800 hover:underline"
    >
      <MessageCircle className="w-4 h-4" />
      Talked about in {threads.length} chat {threads.length === 1 ? "post" : "posts"}
    </a>
  );
}

const name = (x) => x?.nickname || "Anonymous";
// Older posts/comments stored tags as "[Name]": show just the name
const plain = (text) => (text || "").replace(/\[([^\]]+)\]/g, "$1");

/** The "In the chat" section on the product page. */
export default function ProductChatSection({ threads, productName }) {
  const [showAll, setShowAll] = useState(false);
  if (!threads?.length) return null;
  const shown = showAll ? threads : threads.slice(0, 3);

  return (
    <section id="chat" className="mt-10 scroll-mt-20 max-w-3xl">
      <div className="flex items-center justify-between gap-2">
        <h2 className="section-title">
          In the chat{" "}
          <span className="text-ink-faint font-sans text-lg font-medium">{threads.length}</span>
        </h2>
        <Link to="/chat" className="text-sm font-semibold text-brand-800 hover:underline">
          Go to chat
        </Link>
      </div>
      <p className="text-sm text-ink-muted mt-1">Conversations that tag {productName}.</p>

      <ul className="mt-4 space-y-3">
        {shown.map(({ id, post, comments }) => {
          const photo = post.images?.[0] || post.image;
          const lastComment = comments[comments.length - 1];
          return (
            <li key={id}>
              <Link
                to={`/chat?post=${id}`}
                className="card p-4 flex gap-3 hover:border-brand-200 hover:shadow-md transition group"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-ink-faint">
                    <span className="font-semibold text-ink-muted">{name(post)}</span> · {shortDate(post.createdAt)}
                  </div>
                  {post.text && <p className="text-[15px] mt-0.5 line-clamp-2 break-words">{plain(post.text)}</p>}
                  {lastComment && (
                    <p className="mt-2 flex gap-1.5 text-sm text-ink-muted">
                      <CornerDownRight className="w-4 h-4 shrink-0 mt-0.5 text-ink-faint" />
                      <span className="min-w-0 line-clamp-2 break-words">
                        <span className="font-semibold">{name(lastComment)}:</span> {plain(lastComment.text)}
                        {comments.length > 1 && (
                          <span className="text-ink-faint"> (+{comments.length - 1} more)</span>
                        )}
                      </span>
                    </p>
                  )}
                  <span className="mt-2 inline-flex items-center gap-0.5 text-sm font-semibold text-brand-800 group-hover:underline">
                    View conversation <ChevronRight className="w-4 h-4" />
                  </span>
                </div>
                {photo && (
                  <img src={photo} alt="" loading="lazy" className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover shrink-0 bg-cream-100" />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      {threads.length > 3 && (
        <button onClick={() => setShowAll((s) => !s)} className="mt-3 text-sm font-semibold text-ink-muted hover:text-ink">
          {showAll ? "Show fewer" : `Show all ${threads.length}`}
        </button>
      )}
    </section>
  );
}
