// Product search in the top bar, on every page. Suggests products as you type;
// Enter (or "See all results") opens the full results on the home page (/?q=).
//
// Desktop: a compact box in the bar. Mobile: a magnifier that opens a
// full-width search over the bar.
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, ArrowLeft } from "lucide-react";
import { loadProducts, norm } from "./productIndex";

const MIN_CHARS = 2;
const MAX_RESULTS = 6;

function rank(products, q) {
  const qn = norm(q);
  if (qn.length < MIN_CHARS) return [];
  const qWords = qn.split(" ");
  const out = [];
  for (const p of products) {
    const name = p.words.join(" ");
    let score = -1;
    if (name.startsWith(qn)) score = 0;
    else if (p.words.some((w, i) => p.words.slice(i).join(" ").startsWith(qn))) score = 1;
    else if (qWords.every((qw) => p.words.some((w) => w.startsWith(qw)))) score = 2; // words in any order
    else if (name.includes(qn)) score = 3;
    if (score >= 0) out.push({ p, score });
  }
  out.sort((a, b) => a.score - b.score || a.p.name.length - b.p.name.length);
  return out.map((x) => x.p);
}

function SearchBox({ autoFocus, onDone, className = "", inputClassName = "" }) {
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const [products, setProducts] = useState(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const inputRef = useRef(null);

  // Load the product list the first time the box is used
  const ensureProducts = () => {
    if (!products) loadProducts().then(setProducts);
  };
  useEffect(() => {
    if (autoFocus) ensureProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFocus]);

  const all = useMemo(() => (products ? rank(products, value) : []), [products, value]);
  const results = all.slice(0, MAX_RESULTS);
  const showList = open && norm(value).length >= MIN_CHARS && products;

  useEffect(() => setActive(-1), [value]);

  const finish = () => {
    setOpen(false);
    setValue("");
    inputRef.current?.blur();
    onDone?.();
  };
  const goProduct = (p) => {
    navigate(`/products/${p.id}`);
    finish();
  };
  const goAll = () => {
    const q = value.trim();
    if (!q) return;
    navigate(`/?q=${encodeURIComponent(q)}`);
    finish();
  };

  const onKeyDown = (e) => {
    const n = results.length + 1; // + "See all results"
    if (e.key === "ArrowDown" && showList) {
      e.preventDefault();
      setActive((i) => (i + 1) % n);
    } else if (e.key === "ArrowUp" && showList) {
      e.preventDefault();
      setActive((i) => (i <= 0 ? n - 1 : i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (showList && active >= 0 && active < results.length) goProduct(results[active]);
      else goAll();
    } else if (e.key === "Escape") {
      if (value) setValue("");
      else finish();
    }
  };

  return (
    <div className={`relative ${className}`}>
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint pointer-events-none" />
      <input
        ref={inputRef}
        type="search"
        inputMode="search"
        enterKeyHint="search"
        placeholder="Search products"
        aria-label="Search products"
        role="combobox"
        aria-expanded={!!showList}
        aria-autocomplete="list"
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          ensureProducts();
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className={`w-full h-9 rounded-full bg-white text-ink text-sm pl-9 pr-3 placeholder:text-ink-faint border border-transparent focus:outline-none focus:ring-2 focus:ring-white/60 [&::-webkit-search-cancel-button]:hidden ${inputClassName}`}
      />
      {showList && (
        <div
          className="absolute left-0 right-0 top-full mt-1.5 z-50 card p-1 text-ink shadow-lift min-w-[18rem] animate-fade-in"
          role="listbox"
          onMouseDown={(e) => e.preventDefault()} // keep focus so clicks register
        >
          {results.length === 0 ? (
            <div className="px-3 py-2.5 text-sm text-ink-muted">No products match “{value.trim()}”.</div>
          ) : (
            results.map((p, i) => (
              <button
                key={p.id}
                type="button"
                role="option"
                aria-selected={i === active}
                onClick={() => goProduct(p)}
                onMouseEnter={() => setActive(i)}
                className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-left ${i === active ? "bg-cream-100" : ""}`}
              >
                {p.thumb ? (
                  <img src={p.thumb} alt="" className="w-9 h-9 rounded-lg object-cover bg-cream-100 shrink-0" loading="lazy" />
                ) : (
                  <span className="w-9 h-9 rounded-lg bg-cream-100 shrink-0" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium truncate">{p.name}</span>
                  <span className="block text-xs text-ink-faint truncate">{p.category}</span>
                </span>
              </button>
            ))
          )}
          <button
            type="button"
            onClick={goAll}
            onMouseEnter={() => setActive(results.length)}
            className={`w-full mt-0.5 px-3 py-2 rounded-lg text-left text-sm font-semibold text-brand-800 border-t border-cream-100 ${active === results.length ? "bg-cream-100" : ""}`}
          >
            See all results{all.length > MAX_RESULTS ? ` (${all.length})` : ""}
          </button>
        </div>
      )}
    </div>
  );
}

/** Desktop: inline box. */
export function NavSearchInline({ className = "" }) {
  return <SearchBox className={className} />;
}

/** Mobile: magnifier button that opens a search bar over the header. */
export function NavSearchMobile() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10"
        aria-label="Search products"
      >
        <Search className="w-5 h-5" />
      </button>
      {open && (
        <div className="absolute inset-x-0 bottom-0 h-14 bg-brand-800 z-10 flex items-center gap-2 px-3 animate-fade-in">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center hover:bg-white/10"
            aria-label="Close search"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <SearchBox autoFocus onDone={() => setOpen(false)} className="flex-1" inputClassName="h-10 text-base" />
        </div>
      )}
    </>
  );
}
