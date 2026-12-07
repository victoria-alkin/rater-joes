// Product tagging by typing: as someone types a product name in a comment,
// post or review, matching products pop up; picking one inserts "[Name]" into
// the text and records the tag. Stored like Chat's existing tags:
//   text: "Loved the [Mango 100% Juice Smoothie]!"
//   taggedProducts: [{ id, name }]
// <ProductMentionText> turns those [Name]s back into links when displaying.
//
//   const [tags, setTags] = useState([]);
//   <MentionInput value={text} onChange={setText} onTag={(p) => setTags((t) => addTag(t, p))} className="input" />
//   on save: taggedProducts: tagsInText(text, tags)
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { collection, getDocs, query, where } from "firebase/firestore";
import { Tag } from "lucide-react";
import { db } from "./firebase";

const MIN_CHARS = 3; // letters typed before suggestions appear
const MAX_WORDS = 4; // longest phrase (in words) checked against product names
const MAX_RESULTS = 6;

// A phrase starting with one of these is ordinary writing, not a product name
const STOPWORDS = new Set(
  "a an and are as at be but by for from had has have i if in is it its my of on or our so that the their them then they this to too was we were what when with you your very really just also not".split(
    " "
  )
);

const norm = (s) => (s || "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();

// ── Product list, loaded once and shared by every input on the page ──
let productsPromise = null;
function loadProducts() {
  if (!productsPromise) {
    productsPromise = getDocs(query(collection(db, "products"), where("approved", "==", true)))
      .then((snap) =>
        snap.docs
          .map((d) => ({ id: d.id, name: d.data().name }))
          .filter((p) => p.name)
          .map((p) => ({ ...p, words: norm(p.name).split(" ") }))
      )
      .catch((err) => {
        console.error("Failed to load products for tagging:", err);
        productsPromise = null;
        return [];
      });
  }
  return productsPromise;
}

function useProducts() {
  const [products, setProducts] = useState([]);
  useEffect(() => {
    let live = true;
    loadProducts().then((p) => live && setProducts(p));
    return () => {
      live = false;
    };
  }, []);
  return products;
}

/** Does `qWords` match consecutive words of the name? Last query word may be partial. */
function matchAt(words, qWords) {
  for (let s = 0; s + qWords.length <= words.length; s++) {
    let ok = true;
    for (let j = 0; j < qWords.length && ok; j++) {
      const w = words[s + j];
      ok = j === qWords.length - 1 ? w.startsWith(qWords[j]) : w === qWords[j] || w.startsWith(qWords[j]);
    }
    if (ok) return s;
  }
  return -1;
}

/**
 * Look at the text just before the caret and find product suggestions.
 * Tries the longest phrase first (up to MAX_WORDS words), so "bagel seas" beats "seas".
 * Returns { start, matches } where start is where the typed phrase begins.
 */
function findSuggestions(text, caret, products) {
  if (!products.length || caret == null) return null;
  const before = text.slice(0, caret);
  if (!before || /\s$/.test(before)) return null; // only while typing a word
  // Don't look back past a newline, an existing tag, or sentence punctuation
  const cut = Math.max(before.lastIndexOf("\n"), before.lastIndexOf("]"), before.search(/[.!?,;:()"][^.!?,;:()"]*$/));
  const segStart = cut + 1;
  const seg = before.slice(segStart);
  if (seg.includes("[")) return null; // inside a tag

  // Word start positions in the segment
  const starts = [];
  seg.replace(/\S+/g, (_, i) => starts.push(i));
  for (let k = Math.min(MAX_WORDS, starts.length); k >= 1; k--) {
    const phraseStart = starts[starts.length - k];
    const phrase = seg.slice(phraseStart);
    const qWords = norm(phrase).split(" ").filter(Boolean);
    if (!qWords.length || qWords.join("").length < MIN_CHARS) continue;
    if (STOPWORDS.has(qWords[0])) continue;
    const found = [];
    for (const p of products) {
      const at = matchAt(p.words, qWords);
      if (at >= 0) found.push({ p, at });
    }
    if (found.length) {
      found.sort((a, b) => a.at - b.at || a.p.name.length - b.p.name.length);
      return { start: segStart + phraseStart, matches: found.slice(0, MAX_RESULTS).map((f) => f.p) };
    }
  }
  return null;
}

// ── Helpers for callers ──
export function addTag(tags, product) {
  return tags.some((t) => t.id === product.id) ? tags : [...tags, { id: product.id, name: product.name }];
}

/** Tags whose [Name] is still in the text (so deleting the text removes the tag). */
export function tagsInText(text, tags) {
  return (tags || []).filter((t) => (text || "").includes(`[${t.name}]`));
}

/** Text input/textarea with product suggestions. Extra props go to the field. */
export function MentionInput({ as = "input", value, onChange, onTag, inputRef, wrapperClassName = "", ...rest }) {
  const products = useProducts();
  const ownRef = useRef(null);
  const ref = inputRef || ownRef;
  const [caret, setCaret] = useState(null);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(0);
  const [navigated, setNavigated] = useState(false); // used arrow keys, so Enter picks
  const [dismissedAt, setDismissedAt] = useState(null);

  const sugg = useMemo(() => findSuggestions(value || "", caret, products), [value, caret, products]);
  const open = focused && sugg && sugg.start !== dismissedAt;

  useEffect(() => {
    setActive(0);
    setNavigated(false);
  }, [sugg?.start, sugg?.matches?.[0]?.id]);

  const syncCaret = () => setCaret(ref.current?.selectionStart ?? null);

  const pick = (product) => {
    const text = value || "";
    const end = caret ?? text.length;
    const insert = `[${product.name}] `;
    const next = text.slice(0, sugg.start) + insert + text.slice(end).replace(/^ /, "");
    onChange(next);
    onTag?.(product);
    const pos = sugg.start + insert.length;
    requestAnimationFrame(() => {
      const el = ref.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(pos, pos);
      setCaret(pos);
    });
  };

  const onKeyDown = (e) => {
    if (open) {
      const n = sugg.matches.length;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive((i) => (navigated ? (i + 1) % n : 0));
        setNavigated(true);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive((i) => (i - 1 + n) % n);
        setNavigated(true);
        return;
      }
      if (e.key === "Tab" || (e.key === "Enter" && navigated)) {
        e.preventDefault();
        pick(sugg.matches[active]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setDismissedAt(sugg.start);
        return;
      }
    }
    rest.onKeyDown?.(e);
  };

  const Field = as;
  return (
    <div className={`relative ${wrapperClassName}`}>
      <Field
        {...rest}
        ref={ref}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setCaret(e.target.selectionStart);
          setDismissedAt(null);
        }}
        onKeyDown={onKeyDown}
        onKeyUp={(e) => {
          if (!["ArrowDown", "ArrowUp"].includes(e.key) || !open) syncCaret();
          rest.onKeyUp?.(e);
        }}
        onClick={(e) => {
          syncCaret();
          rest.onClick?.(e);
        }}
        onFocus={(e) => {
          setFocused(true);
          syncCaret();
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={!!open}
      />
      {open && (
        <div
          className="absolute left-0 right-0 top-full mt-1 z-30 card p-1 shadow-lg animate-fade-in"
          role="listbox"
          aria-label="Tag a product"
          // Keep focus in the field so the click doesn't blur and close the list
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-faint flex items-center gap-1">
            <Tag className="w-3 h-3" /> Tag a product
          </div>
          {sugg.matches.map((p, i) => (
            <button
              key={p.id}
              type="button"
              role="option"
              aria-selected={i === active}
              onClick={() => pick(p)}
              onMouseEnter={() => setActive(i)}
              className={`w-full text-left px-2.5 py-2 rounded-lg text-sm ${i === active ? "bg-brand-50 text-brand-800" : "hover:bg-cream-100"}`}
            >
              {p.name}
            </button>
          ))}
          <div className="hidden sm:block px-2.5 pt-1 pb-0.5 text-[11px] text-ink-faint">
            Tab to tag · Esc to dismiss
          </div>
        </div>
      )}
    </div>
  );
}

/** Show text with [Product Name] tags turned into links. */
export function ProductMentionText({ text, tags }) {
  return (text || "").split(/(\[[^\]]+\])/g).map((part, i) => {
    const m = part.match(/^\[(.+)\]$/);
    const product = m && (tags || []).find((p) => p.name === m[1]);
    if (product) {
      return (
        <Link key={i} to={`/products/${product.id}`} className="font-semibold text-brand-800 hover:underline">
          {product.name}
        </Link>
      );
    }
    return part;
  });
}
