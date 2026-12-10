import { useState, useEffect, useMemo } from "react";
import { notify } from "./feedback";
import { CheckCircle2, ShoppingBasket, ChevronRight } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { collection, addDoc, serverTimestamp, getDocs, query, where } from "firebase/firestore";
import { db, getStorage } from "./firebase";
import { useAuth } from "./AuthContext";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import categories from "./categories";
import ExtraCategoriesPicker from "./ExtraCategoriesPicker";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { refreshProducts } from "./productIndex";
import { addMonths } from "date-fns";
import PhotoPicker from "./PhotoPicker";
import EmptyIcon from "./EmptyIcon";
import shrinkImage from "./utils/shrinkImage";
import { FormSection, Field, Toggle, ERROR_INPUT, checkRequired } from "./FormBits";

const SEASONS = ["Winter", "Spring", "Summer", "Fall"];

const normalize = (s) => (s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export default function AddItemForm() {
  const { user, authReady } = useAuth();
  const [searchParams] = useSearchParams();

  const prefillCategory = searchParams.get("category");
  const initialCategory = categories.includes(prefillCategory) ? prefillCategory : "";

  const [name, setName] = useState("");
  const [debouncedName, setDebouncedName] = useState("");
  const [category, setCategory] = useState(initialCategory);
  const [extraCategories, setExtraCategories] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [description, setDescription] = useState("");
  const [isSeasonal, setIsSeasonal] = useState(false);
  const [season, setSeason] = useState("Winter");
  const [isNew, setIsNew] = useState(false);

  const [existing, setExisting] = useState([]); // approved products, for the duplicate check
  const [dismissedMatches, setDismissedMatches] = useState(false);

  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  // Load existing product names once (not on every keystroke)
  useEffect(() => {
    if (!user) return;
    getDocs(query(collection(db, "products"), where("approved", "==", true)))
      .then((snap) => setExisting(snap.docs.map((d) => ({ id: d.id, ...d.data() }))))
      .catch((err) => console.error("Failed to load products for duplicate check:", err));
  }, [user]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedName(name), 250);
    return () => clearTimeout(t);
  }, [name]);

  useEffect(() => setDismissedMatches(false), [debouncedName]);

  // Products that look like the one being added (exact match first)
  const matches = useMemo(() => {
    const q = normalize(debouncedName);
    if (q.length < 3) return [];
    return existing
      .map((p) => {
        const n = normalize(p.name);
        const rank = n === q ? 0 : n.startsWith(q) || q.startsWith(n) ? 1 : n.includes(q) || q.includes(n) ? 2 : -1;
        return { p, rank };
      })
      .filter((x) => x.rank >= 0)
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 3)
      .map((x) => x.p);
  }, [debouncedName, existing]);

  const resetForm = () => {
    setSubmitted(false);
    setShowErrors(false);
    setName("");
    setCategory(initialCategory);
    setExtraCategories([]);
    setPhotos([]);
    setDescription("");
    setIsSeasonal(false);
    setSeason("Winter");
    setIsNew(false);
    setUploadProgress(0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setShowErrors(true);
    const ok = checkRequired(
      [
        { id: "product-name", label: "Product name", missing: !name.trim() },
        { id: "product-category", label: "Category", missing: !category },
      ],
      notify
    );
    if (!ok) return;
    setLoading(true);
    setUploadProgress(0);
    try {
      const storage = await getStorage();
      // Photos were already shrunk when picked, so this is normally instant
      const files = await Promise.all(photos.map((f) => shrinkImage(f)));
      const totalBytes = files.reduce((sum, f) => sum + f.size, 0) || 1;
      const sent = files.map(() => 0);

      // Upload all photos at once; Promise.all keeps them in the chosen order
      const imageUrls = await Promise.all(
        files.map(async (file, i) => {
          const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
          const imageRef = ref(storage, `product-images/${uniqueSuffix}-${file.name || "photo.jpg"}`);
          const task = uploadBytesResumable(imageRef, file);
          await new Promise((resolve, reject) => {
            task.on(
              "state_changed",
              (snap) => {
                sent[i] = snap.bytesTransferred;
                setUploadProgress(Math.min(1, sent.reduce((a, b) => a + b, 0) / totalBytes));
              },
              reject,
              resolve
            );
          });
          return getDownloadURL(task.snapshot.ref);
        })
      );

      const created = await addDoc(collection(db, "products"), {
        name: name.trim(),
        category,
        categories: [category, ...extraCategories.filter((c) => c !== category)],
        images: imageUrls,
        thumbnailUrls: imageUrls.map(() => null),
        description: description.trim(),
        seasonal: isSeasonal,
        season: isSeasonal ? season : null,
        newUntil: isNew ? addMonths(new Date(), 6).toISOString() : null,
        createdAt: serverTimestamp(),
        addedBy: user.email,
        addedByUid: user.uid,
        approved: true, // published straight away; admins check new additions on /admin/activity
      });

      setUploadProgress(1);
      refreshProducts();
      setSubmitted(created.id);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      console.error("Error submitting product:", err);
      notify("Sorry, the product couldn't be submitted. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Errors only show after a submit attempt, and clear as fields get filled
  const nameError = showErrors && !name.trim();
  const categoryError = showErrors && !category;

  let content;
  if (!authReady) {
    content = (
      <div className="py-24 flex justify-center" role="status" aria-label="Loading">
        <div className="w-8 h-8 rounded-full border-[3px] border-brand-100 border-t-brand-800 animate-spin" />
      </div>
    );
  } else if (!user) {
    content = (
      <div className="card p-8 text-center max-w-md mx-auto mt-6">
        <EmptyIcon icon={ShoppingBasket} />
        <h1 className="font-display text-2xl font-semibold mb-2">Add a product</h1>
        <p className="text-ink-muted mb-6">
          Log in or create a free account to add Trader Joe's products for the community to review.
        </p>
        <Link to="/login" className="btn-primary h-11 px-6">Log in to add a product</Link>
      </div>
    );
  } else if (submitted) {
    content = (
      <div className="card p-8 text-center max-w-md mx-auto mt-6">
        <span className="mx-auto mb-3 w-12 h-12 rounded-full bg-green-50 text-green-700 flex items-center justify-center">
          <CheckCircle2 className="w-7 h-7" />
        </span>
        <h1 className="font-display text-2xl font-semibold mb-2">Thanks for adding it!</h1>
        <p className="text-ink-muted mb-6">
          Your product is live on the site. You can edit or delete it from its page at any time.
        </p>
        <div className="flex flex-col sm:flex-row gap-2 justify-center">
          <Link to={`/products/${submitted}`} className="btn-primary h-11 px-6">View your product</Link>
          <button onClick={resetForm} className="btn-secondary h-11 px-6">Add another product</button>
        </div>
      </div>
    );
  } else {
    content = (
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="mb-2">
          <h1 className="page-title">Add a product</h1>
          <p className="text-ink-muted mt-1">
            Found something at Trader Joe's that isn't here yet? Add it and it goes live right away.
          </p>
        </div>

        <FormSection title="Basics">
          <Field label="Product name" htmlFor="product-name" error={nameError}>
            <input
              id="product-name"
              type="text"
              placeholder="e.g. Everything but the Bagel Seasoning"
              className={`input ${nameError ? ERROR_INPUT : ""}`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="off"
              aria-invalid={nameError || undefined}
            />
          </Field>

          {matches.length > 0 && !dismissedMatches && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
              <p className="text-sm font-semibold text-amber-900">Is it one of these? It may already be on Rater Joe's.</p>
              <ul className="mt-2 space-y-1.5">
                {matches.map((p) => (
                  <li key={p.id}>
                    <Link
                      to={`/products/${p.id}`}
                      className="flex items-center gap-2.5 rounded-lg bg-white border border-amber-100 p-2 hover:border-amber-300 transition"
                    >
                      {p.thumbnailUrls?.[0] || p.images?.[0] || p.image ? (
                        <img
                          src={p.thumbnailUrls?.[0] || p.images?.[0] || p.image}
                          alt=""
                          className="w-10 h-10 rounded-lg object-cover bg-cream-100 shrink-0"
                        />
                      ) : (
                        <span className="w-10 h-10 rounded-lg bg-cream-100 shrink-0" />
                      )}
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-medium truncate">{p.name}</span>
                        <span className="block text-xs text-ink-faint">{p.category}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-ink-faint shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => setDismissedMatches(true)}
                className="mt-2 text-sm font-semibold text-amber-900 hover:underline"
              >
                No, mine is different
              </button>
            </div>
          )}

          <Field label="Category" htmlFor="product-category" error={categoryError}>
            <select
              id="product-category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setExtraCategories((prev) => prev.filter((c) => c !== e.target.value));
              }}
              className={`input ${categoryError ? ERROR_INPUT : ""}`}
              aria-invalid={categoryError || undefined}
            >
              <option value="" disabled>Choose a category…</option>
              {categories.map((cat) => (
                <option key={cat}>{cat}</option>
              ))}
            </select>
          </Field>
          {category && (
            <ExtraCategoriesPicker primary={category} value={extraCategories} onChange={setExtraCategories} />
          )}
        </FormSection>

        <FormSection title="Photos" hint="A clear photo of the package helps people recognize it in the store.">
          <PhotoPicker files={photos} onChange={setPhotos} />
        </FormSection>

        <FormSection title="Description">
          <Field label="What is it?" optional htmlFor="product-description" help="A sentence or two about the product.">
            <textarea
              id="product-description"
              placeholder="e.g. A crunchy seasoning blend with sesame, garlic and sea salt."
              className="input h-auto py-3 min-h-[100px] resize-y"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
        </FormSection>

        <FormSection title="Labels">
          <Toggle
            id="is-new"
            checked={isNew}
            onChange={setIsNew}
            title="New at Trader Joe's"
            description="Shows a New badge for 6 months."
          />
          <div className="border-t border-cream-100" />
          <Toggle
            id="is-seasonal"
            checked={isSeasonal}
            onChange={setIsSeasonal}
            title="Seasonal or limited time"
            description="Appears on the Seasonal page."
          />
          {isSeasonal && (
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Season">
              {SEASONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={season === s}
                  onClick={() => setSeason(s)}
                  className={`chip ${season === s ? "chip-active" : ""}`}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </FormSection>

        {loading ? (
          <div className="card p-4" role="status">
            <div className="flex items-center justify-between text-sm font-medium mb-2">
              <span>Uploading…</span>
              <span className="text-ink-muted">{Math.round(uploadProgress * 100)}%</span>
            </div>
            <div className="h-2 rounded-full bg-cream-100 overflow-hidden">
              <div
                className="h-full bg-brand-800 transition-all duration-300"
                style={{ width: `${Math.round(uploadProgress * 100)}%` }}
              />
            </div>
          </div>
        ) : (
          <button type="submit" className="btn-primary w-full h-12 text-base">
            Add product
          </button>
        )}
      </form>
    );
  }

  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow w-full max-w-2xl mx-auto px-4 py-6 sm:py-10">{content}</main>
      <Footer />
    </div>
  );
}
