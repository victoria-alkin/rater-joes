import { useState, useEffect } from "react";
import { X, CheckCircle2 } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { db, getStorage } from "./firebase";
import { collection, getDocs, addDoc, serverTimestamp, query, where } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import shrinkImage from "./utils/shrinkImage";
import { useAuth } from "./AuthContext";
import RecipeCategoryPicker from "./RecipeCategoryPicker";
import PhotoPicker from "./PhotoPicker";
import { FormSection, Field, FieldError, Toggle, ERROR_INPUT, checkRequired } from "./FormBits";
import { notify } from "./feedback";

const STEPS_PLACEHOLDER = `Ingredients:
-Sweet potato
-Olive oil
-Salt

Steps:
-Preheat the oven to 400°F
-Cut the sweet potato into cubes
-Toss with oil and salt, bake 40 minutes`;

export default function SubmitRecipeForm() {
  const { user, userProfile } = useAuth();
  const [searchParams] = useSearchParams();
  const prefillProductId = searchParams.get("product");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [steps, setSteps] = useState("");
  const [categories, setCategories] = useState([]);
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [products, setProducts] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [includeName, setIncludeName] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submissionSuccess, setSubmissionSuccess] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => {
    const fetchProducts = async () => {
      const snapshot = await getDocs(query(collection(db, "products"), where("approved", "==", true)));
      const productList = snapshot.docs.map((d) => ({ id: d.id, name: d.data().name }));
      setProducts(productList);
      if (prefillProductId && productList.some((p) => p.id === prefillProductId)) {
        setSelectedProducts([prefillProductId]);
      }
    };
    fetchProducts().catch((err) => console.error("Failed to load products:", err));
  }, [prefillProductId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user || submitting) return;
    setShowErrors(true);
    const ok = checkRequired(
      [
        { id: "recipe-title", label: "Recipe name", missing: !title.trim() },
        { id: "recipe-steps", label: "Ingredients & steps", missing: !steps.trim() },
      ],
      notify
    );
    if (!ok) return;
    setSubmitting(true);
    try {
      const storage = await getStorage();
      // Upload in parallel but keep the order the photos were arranged in
      const imageUrls = await Promise.all(
        photos.map(async (file) => {
          const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
          const imageRef = ref(storage, `recipe-images/${uniqueSuffix}-${file.name || "photo.jpg"}`);
          await uploadBytes(imageRef, await shrinkImage(file));
          return getDownloadURL(imageRef);
        })
      );

      const created = await addDoc(collection(db, "recipes"), {
        title: title.trim(),
        description: description.trim(),
        steps,
        productIds: selectedProducts,
        categories,
        images: imageUrls,
        createdAt: serverTimestamp(),
        userId: user.uid,
        nickname: includeName ? userProfile?.nickname || null : null,
        approved: true, // published straight away; admins check new additions on /admin/activity
      });

      setSubmissionSuccess(created.id);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      console.error("Failed to submit recipe:", err);
      notify("Sorry, your recipe couldn't be submitted. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setSubmissionSuccess(false);
    setShowErrors(false);
    setTitle("");
    setDescription("");
    setSteps("");
    setCategories([]);
    setSelectedProducts([]);
    setPhotos([]);
    setIncludeName(true);
  };

  if (submissionSuccess) {
    return (
      <div className="card p-8 text-center max-w-md mx-auto mt-6">
        <span className="mx-auto mb-3 w-12 h-12 rounded-full bg-green-50 text-green-700 flex items-center justify-center">
          <CheckCircle2 className="w-7 h-7" />
        </span>
        <h1 className="font-display text-2xl font-semibold mb-2">Thanks for sharing!</h1>
        <p className="text-ink-muted mb-6">Your recipe is live. You can edit or delete it from its page at any time.</p>
        <div className="flex flex-col sm:flex-row gap-2 justify-center">
          <Link to={`/recipes/${submissionSuccess}`} className="btn-primary h-11 px-6">View your recipe</Link>
          <button onClick={handleResetForm} className="btn-secondary h-11 px-6">Share another recipe</button>
        </div>
      </div>
    );
  }

  // Errors only show after a submit attempt, and clear as fields get filled
  const titleError = showErrors && !title.trim();
  const stepsError = showErrors && !steps.trim();

  const q = searchQuery.trim().toLowerCase();
  const productMatches = q
    ? products.filter((p) => p.name?.toLowerCase().includes(q) && !selectedProducts.includes(p.id)).slice(0, 8)
    : [];

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="mb-2">
        <h1 className="page-title">Share a recipe</h1>
        <p className="text-ink-muted mt-1">
          Show the community how you use your Trader Joe's favorites. Recipes are reviewed before they appear.
        </p>
      </div>

      <FormSection title="The basics">
        <Field label="Recipe name" htmlFor="recipe-title" error={titleError}>
          <input
            id="recipe-title"
            type="text"
            placeholder="e.g. Oven-cooked Sweet Potato"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={`input ${titleError ? ERROR_INPUT : ""}`}
            aria-invalid={titleError || undefined}
          />
        </Field>
        <Field label="Short description" optional htmlFor="recipe-description">
          <textarea
            id="recipe-description"
            placeholder="What makes it good? When do you make it?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="input h-auto py-3 resize-y"
            rows={2}
          />
        </Field>
        <RecipeCategoryPicker value={categories} onChange={setCategories} />
      </FormSection>

      <FormSection
        title="Ingredients & steps"
        hint={'Start each line with "-" and use "Ingredients:" and "Steps:" as headings. They\'ll show as a list and numbered steps.'}
      >
        <textarea
          id="recipe-steps"
          aria-label="Ingredients and steps"
          placeholder={STEPS_PLACEHOLDER}
          value={steps}
          onChange={(e) => setSteps(e.target.value)}
          className={`input h-auto py-3 min-h-[220px] resize-y font-sans ${stepsError ? ERROR_INPUT : ""}`}
          rows={10}
          aria-invalid={stepsError || undefined}
        />
        {stepsError && <FieldError>Ingredients & steps are required.</FieldError>}
      </FormSection>

      <FormSection title="Trader Joe's products used" hint="Tag the products so people can find this recipe from their pages.">
        <div className="relative">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search products to tag…"
            className="input"
            aria-label="Search products to tag"
          />
          {q && (
            <div className="absolute z-20 mt-1 w-full card p-1 max-h-64 overflow-y-auto">
              {productMatches.length === 0 ? (
                <div className="px-3 py-2 text-sm text-ink-faint">No products found</div>
              ) : (
                productMatches.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedProducts((prev) => [...prev, p.id]);
                      setSearchQuery("");
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-cream-100"
                  >
                    {p.name}
                  </button>
                ))
              )}
            </div>
          )}
        </div>
        {selectedProducts.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {selectedProducts.map((id) => {
              const product = products.find((p) => p.id === id);
              return (
                <span
                  key={id}
                  className="inline-flex items-center gap-1 h-8 pl-3 pr-1 rounded-full bg-brand-50 text-brand-800 text-sm font-medium"
                >
                  {product?.name || "Product"}
                  <button
                    type="button"
                    onClick={() => setSelectedProducts((prev) => prev.filter((pid) => pid !== id))}
                    className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-brand-100"
                    aria-label={`Remove ${product?.name || "product"}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              );
            })}
          </div>
        )}
      </FormSection>

      <FormSection title="Photos" hint="Optional, but recipes with photos get a lot more attention.">
        <PhotoPicker files={photos} onChange={setPhotos} />
      </FormSection>

      <FormSection>
        <Toggle
          id="include-name"
          checked={includeName}
          onChange={setIncludeName}
          title="Show my username"
          description={
            userProfile?.nickname
              ? `Shown as "by ${userProfile.nickname}" on the recipe.`
              : "You don't have a username set, so the recipe won't show a name."
          }
        />
      </FormSection>

      <button
        type="submit"
        disabled={submitting}
        className="btn-primary w-full h-12 text-base"
      >
        {submitting ? "Sharing…" : "Share recipe"}
      </button>
    </form>
  );
}
