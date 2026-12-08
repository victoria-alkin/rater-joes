// Product tagging by typing: as someone types a product name in a comment,
// post or review, matching products pop up; picking one inserts the name into
// the text and records the tag:
//   text: "Loved the Mango 100% Juice Smoothie!"
//   taggedProducts: [{ id, name }]
// Tagged names show colored/bold while typing (an overlay on the field) and as
// links when displayed. Older posts stored "[Name]"; both forms are understood.
//
//   const [tags, setTags] = useState([]);
//   <MentionInput value={text} onChange={setText} tags={tags} onTag={(p) => setTags((t) => addTag(t, p))} className="input" />
//   on save: taggedProducts: tagsInText(text, tags)
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Tag } from "lucide-react";
import { loadProducts, norm } from "./productIndex";

const MIN_CHARS = 3; // letters typed before suggestions appear
const MAX_WORDS = 4; // longest phrase (in words) checked against product names
const MAX_RESULTS = 6;

// A phrase starting with one of these is ordinary writing, not a product name
const STOPWORDS = new Set(
  "a an and are as at be but by for from had has have i if in is it its my of on or our so that the their them then they this to too was we were what when with you your very really just also not".split(
    " "
  )
);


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
 * Where tagged product names appear in the text: [{ start, end, tag }], sorted,
 * non-overlapping. Matches "Name" and the older "[Name]" form; longest names first.
 */
export function tagRanges(text, tags) {
  const ranges = [];
  if (!text || !tags?.length) return ranges;
  const overlaps = (s, e) => ranges.some((r) => s < r.end && e > r.start);
  const sorted = [...tags].sort((a, b) => b.name.length - a.name.length);
  for (const tag of sorted) {
    for (const needle of [`[${tag.name}]`, tag.name]) {
      let i = text.indexOf(needle);
      while (i !== -1) {
        const end = i + needle.length;
        if (!overlaps(i, end)) ranges.push({ start: i, end, tag });
        i = text.indexOf(needle, end);
      }
    }
  }
  return ranges.sort((a, b) => a.start - b.start);
}

/**
 * Look at the text just before the caret and find product suggestions.
 * Tries the longest phrase first (up to MAX_WORDS words), so "bagel seas" beats "seas".
 * Returns { start, matches } where start is where the typed phrase begins.
 */
function findSuggestions(text, caret, products, ranges = []) {
  if (!products.length || caret == null) return null;
  if (ranges.some((r) => caret > r.start && caret <= r.end)) return null; // inside a tag
  const before = text.slice(0, caret);
  if (!before || /\s$/.test(before)) return null; // only while typing a word
  // Don't look back past a newline, an existing tag, or sentence punctuation
  const cut = Math.max(before.lastIndexOf("\n"), before.lastIndexOf("]"), before.search(/[.!?,;:()"][^.!?,;:()"]*$/));
  const lastTagEnd = Math.max(0, ...ranges.filter((r) => r.end <= caret).map((r) => r.end));
  const segStart = Math.max(cut + 1, lastTagEnd);
  const seg = before.slice(segStart);
  if (seg.includes("[")) return null; // inside an old-style tag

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

/** Remove a tagged name (either form) from the text, e.g. when its chip is removed. */
export function removeTagText(text, name) {
  for (const needle of [`[${name}] `, ` [${name}]`, `[${name}]`, `${name} `, ` ${name}`, name]) {
    const i = text.lastIndexOf(needle);
    if (i !== -1) return text.slice(0, i) + text.slice(i + needle.length);
  }
  return text;
}

/** Tags whose name is still in the text (so deleting the text removes the tag). */
export function tagsInText(text, tags) {
  return (tags || []).filter((t) => (text || "").includes(t.name));
}

// Styles copied from the field onto the overlay so the text lines up exactly
const MIRROR_PROPS = [
  "fontFamily", "fontSize", "fontWeight", "fontStyle", "fontVariant", "letterSpacing", "wordSpacing",
  "lineHeight", "textTransform", "textIndent", "textAlign", "tabSize",
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth", "boxSizing",
];

/**
 * Draws the field's text on top of it with tagged names highlighted. The field's
 * own text is made transparent (caret and selection still show), so what you see
 * is this overlay. Only used while the text contains a tag.
 */
function HighlightOverlay({ fieldRef, text, ranges, multiline }) {
  const ref = useRef(null);
  const [style, setStyle] = useState(null);

  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    const measure = () => {
      const cs = getComputedStyle(field);
      const st = {};
      for (const k of MIRROR_PROPS) st[k] = cs[k];
      // Room taken by a vertical scrollbar in the field
      const scrollbar = field.offsetWidth - field.clientWidth - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
      st.paddingRight = `${parseFloat(cs.paddingRight) + Math.max(0, scrollbar)}px`;
      st.top = field.offsetTop;
      st.left = field.offsetLeft;
      st.width = field.offsetWidth;
      st.height = field.offsetHeight;
      // The field's own text is transparent while highlighting; read its real color
      const prev = field.style.color;
      field.style.color = "";
      st.color = getComputedStyle(field).color;
      field.style.color = prev;
      // A one-line input centers its text vertically (and its caret with it), but
      // a div puts text at the top. Make the line exactly as tall as the input's
      // text area so the overlay text is centered the same way.
      if (!multiline) {
        const inner =
          field.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
        if (inner > 0) st.lineHeight = `${inner}px`;
      }
      st.borderStyle = "solid";
      st.borderColor = "transparent";
      setStyle(st);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(field);
    return () => ro.disconnect();
  }, [fieldRef, multiline]);

  // Keep scrolling in step with the field
  useEffect(() => {
    const field = fieldRef.current;
    const el = ref.current;
    if (!field || !el) return;
    const sync = () => {
      el.scrollTop = field.scrollTop;
      el.scrollLeft = field.scrollLeft;
    };
    sync();
    field.addEventListener("scroll", sync);
    document.addEventListener("selectionchange", sync);
    return () => {
      field.removeEventListener("scroll", sync);
      document.removeEventListener("selectionchange", sync);
    };
  });

  const parts = [];
  let at = 0;
  ranges.forEach((r, i) => {
    if (r.start > at) parts.push(text.slice(at, r.start));
    parts.push(
      <span
        key={i}
        className="rounded bg-brand-50 text-brand-800 [-webkit-text-stroke:0.4px_currentColor] [box-decoration-break:clone]"
      >
        {text.slice(r.start, r.end)}
      </span>
    );
    at = r.end;
  });
  parts.push(text.slice(at));
  // A trailing newline needs a character after it to take up a line
  if (multiline && text.endsWith("\n")) parts.push(" ");

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="absolute pointer-events-none overflow-hidden"
      style={{
        ...style,
        visibility: style ? "visible" : "hidden",
        whiteSpace: multiline ? "pre-wrap" : "pre",
        overflowWrap: "break-word",
        wordBreak: "break-word",
        background: "transparent",
      }}
    >
      {parts}
    </div>
  );
}

/** Text input/textarea with product suggestions. Extra props go to the field. */
// Extra options (textarea only):
//   autoGrow      wrap the text and grow with it (up to maxHeight, then scroll)
//   enterToSubmit Enter sends the form (Shift+Enter = new line), like a chat box.
// In any textarea, Ctrl/Cmd+Enter sends the form.
export function MentionInput({
  as = "input",
  value,
  onChange,
  onTag,
  tags = [],
  inputRef,
  wrapperClassName = "",
  autoGrow = false,
  maxHeight = 160,
  enterToSubmit = false,
  ...rest
}) {
  const products = useProducts();
  const ownRef = useRef(null);
  const ref = inputRef || ownRef;
  const [caret, setCaret] = useState(null);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(0);
  const [navigated, setNavigated] = useState(false); // used arrow keys, so Enter picks
  const [dismissedAt, setDismissedAt] = useState(null);

  // Grow/shrink with the text, including changes made in code (tagging, clearing after sending)
  useLayoutEffect(() => {
    const el = ref.current;
    if (!autoGrow || !el) return;
    el.style.height = "auto";
    const h = el.scrollHeight + 2; // + borders
    el.style.height = `${Math.min(h, maxHeight)}px`;
    el.style.overflowY = h > maxHeight ? "auto" : "hidden";
  }, [value, autoGrow, maxHeight, ref]);

  const ranges = useMemo(() => tagRanges(value || "", tags), [value, tags]);
  const sugg = useMemo(() => findSuggestions(value || "", caret, products, ranges), [value, caret, products, ranges]);
  const open = focused && sugg && sugg.start !== dismissedAt;

  useEffect(() => {
    setActive(0);
    setNavigated(false);
  }, [sugg?.start, sugg?.matches?.[0]?.id]);

  const syncCaret = () => setCaret(ref.current?.selectionStart ?? null);

  const pick = (product) => {
    const text = value || "";
    const end = caret ?? text.length;
    const insert = `${product.name} `;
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
    if (as === "textarea" && e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      if (e.ctrlKey || e.metaKey || enterToSubmit) {
        e.preventDefault();
        e.currentTarget.form?.requestSubmit();
        return;
      }
    }
    rest.onKeyDown?.(e);
  };

  const Field = as;
  const highlighting = ranges.length > 0;
  return (
    <div className={`relative ${wrapperClassName}`}>
      <Field
        {...rest}
        style={highlighting ? { ...rest.style, color: "transparent", caretColor: "#1f1a17" /* ink */ } : rest.style}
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
      {highlighting && <HighlightOverlay fieldRef={ref} text={value || ""} ranges={ranges} multiline={as === "textarea"} />}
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

/** Show text with tagged product names (or older "[Name]" tags) turned into links. */
export function ProductMentionText({ text, tags, highlight }) {
  const t = text || "";
  const ranges = tagRanges(t, tags);
  const mark = (str, key) => markTerms(str, highlight, key);
  if (!ranges.length) return mark(t, "t");
  const out = [];
  let at = 0;
  ranges.forEach((r, i) => {
    if (r.start > at) out.push(mark(t.slice(at, r.start), `s${i}`));
    out.push(
      <Link key={i} to={`/products/${r.tag.id}`} className="font-semibold text-brand-800 hover:underline">
        {mark(r.tag.name, `l${i}`)}
      </Link>
    );
    at = r.end;
  });
  out.push(mark(t.slice(at), "end"));
  return out;
}

/** Wrap search words found in `str` in <mark> (case-insensitive). */
export function markTerms(str, terms, keyPrefix = "m") {
  if (!str || !terms?.length) return str;
  // Terms come from norm(): only letters, digits and spaces, so no escaping needed
  const parts = str.split(new RegExp(`(${terms.join("|")})`, "ig"));
  if (parts.length === 1) return str;
  return parts.map((part, i) =>
    i % 2 ? (
      <mark key={`${keyPrefix}${i}`} className="bg-amber-100 text-inherit rounded px-0.5 -mx-0.5">
        {part}
      </mark>
    ) : (
      part
    )
  );
}
