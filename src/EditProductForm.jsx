// Edit a product. The person who added it (or an admin) changes it straight
// away; the change is also logged in product_edits (autoApplied, with the
// previous version) so admins can see and undo it on /admin/activity.
// Anyone else's change is a suggestion: saved to product_edits for an admin
// to approve (PendingProducts).
import { useState } from "react";
import { addDoc, collection, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { addMonths } from "date-fns";
import { notify } from "./feedback";
import shrinkImage from "./utils/shrinkImage";
import { db, getStorage } from "./firebase";
import categories, { productCategories } from "./categories";
import ExtraCategoriesPicker from "./ExtraCategoriesPicker";
import PhotoPicker from "./PhotoPicker";
import { FormSection, Field, Toggle, ERROR_INPUT, checkRequired } from "./FormBits";
import { useAuth } from "./AuthContext";
import { refreshProducts } from "./productIndex";

const SEASONS = ["Winter", "Spring", "Summer", "Fall"];

function EditProductForm({ product, canApply = false, onCancel, onSave }) {
  const { user } = useAuth();

  const [name, setName] = useState(product.name || "");
  const [category, setCategory] = useState(product.category || "");
  const [extraCategories, setExtraCategories] = useState(() =>
    productCategories(product).filter((c) => c !== product.category)
  );
  // Saved photos are URL strings; newly added ones are Files
  const [photos, setPhotos] = useState(() => (product.images?.length ? product.images : product.image ? [product.image] : []));
  const [description, setDescription] = useState(product.description || "");
  const [isSeasonal, setIsSeasonal] = useState(!!product.seasonal);
  const [season, setSeason] = useState(product.season || "Winter");
  const [isNew, setIsNew] = useState(!!product.newUntil && new Date(product.newUntil) > new Date());
  const [loading, setLoading] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setShowErrors(true);
    const ok = checkRequired([{ id: "edit-name", label: "Product name", missing: !name.trim() }], notify);
    if (!ok) return;
    setLoading(true);
    try {
      // Upload the new photos (in parallel), keeping the arranged order
      const storage = await getStorage();
      const images = await Promise.all(
        photos.map(async (p) => {
          if (typeof p === "string") return p;
          const unique = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
          const imageRef = ref(storage, `product-images/${unique}-${p.name || "photo.jpg"}`);
          await uploadBytes(imageRef, await shrinkImage(p));
          return getDownloadURL(imageRef);
        })
      );

      const changes = {
        name: name.trim(),
        category,
        categories: [category, ...extraCategories.filter((c) => c !== category)],
        images,
        description: description.trim(),
        seasonal: isSeasonal,
        season: isSeasonal ? season : null,
        // Keep the original "new until" date if it's still running
        newUntil: isNew
          ? product.newUntil && new Date(product.newUntil) > new Date()
            ? product.newUntil
            : addMonths(new Date(), 6).toISOString()
          : null,
      };

      if (canApply) {
        // Old products may also have a single `image`; keep it matching the cover
        const extra = "image" in product ? { image: images[0] || "" } : {};
        await updateDoc(doc(db, "products", product.id), { ...changes, ...extra, updatedAt: serverTimestamp() });
        const before = Object.fromEntries(Object.keys(changes).map((k) => [k, product[k] ?? null]));
        if ("image" in product) before.image = product.image ?? "";
        // The log is for admins only; the edit itself is already saved
        await addDoc(collection(db, "product_edits"), {
          productId: product.id,
          ...changes,
          before,
          approved: true,
          autoApplied: true,
          appliedAt: serverTimestamp(),
          editedBy: user.email,
          editedByUid: user.uid,
          createdAt: serverTimestamp(),
        }).catch((err) => console.warn("Couldn't log the edit:", err));
        refreshProducts();
        onSave("applied");
      } else {
        await addDoc(collection(db, "product_edits"), {
          productId: product.id,
          ...changes,
          approved: false,
          editedBy: user.email,
          editedByUid: user.uid,
          createdAt: serverTimestamp(),
        });
        onSave("suggested");
      }
    } catch (err) {
      console.error("Error submitting edit:", err);
      notify("Sorry, your edit couldn't be sent. Please try again.", "error");
      setLoading(false);
    }
  };

  const nameError = showErrors && !name.trim();

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <FormSection title="Basics">
        <Field label="Product name" htmlFor="edit-name" error={nameError}>
          <input
            id="edit-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`input ${nameError ? ERROR_INPUT : ""}`}
            aria-invalid={nameError || undefined}
          />
        </Field>
        <Field label="Category" htmlFor="edit-category">
          <select
            id="edit-category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setExtraCategories((prev) => prev.filter((c) => c !== e.target.value));
            }}
            className="input"
          >
            {categories.map((cat) => (
              <option key={cat}>{cat}</option>
            ))}
          </select>
        </Field>
        <ExtraCategoriesPicker primary={category} value={extraCategories} onChange={setExtraCategories} />
      </FormSection>

      <FormSection title="Photos" hint="Add, remove, or reorder photos. The first one is the cover.">
        <PhotoPicker files={photos} onChange={setPhotos} />
      </FormSection>

      <FormSection title="Description">
        <Field label="What is it?" optional htmlFor="edit-description">
          <textarea
            id="edit-description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="input h-auto py-3 min-h-[100px] resize-y"
          />
        </Field>
      </FormSection>

      <FormSection title="Labels">
        <Toggle
          id="edit-is-new"
          checked={isNew}
          onChange={setIsNew}
          title="New at Trader Joe's"
          description="Shows a New badge for 6 months."
        />
        <div className="border-t border-cream-100" />
        <Toggle
          id="edit-is-seasonal"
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

      <div className="flex flex-col-reverse sm:flex-row gap-2">
        <button type="button" onClick={onCancel} disabled={loading} className="btn-secondary h-12 sm:px-6">
          Cancel
        </button>
        <button type="submit" disabled={loading} className="btn-primary h-12 w-full sm:w-auto sm:flex-1">
          {loading ? "Saving…" : canApply ? "Save changes" : "Send suggestion"}
        </button>
      </div>
    </form>
  );
}

export default EditProductForm;
