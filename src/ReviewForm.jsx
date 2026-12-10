import { useState, useEffect, useRef } from "react";
import { notify } from "./feedback";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import shrinkImage from "./utils/shrinkImage";
import { MentionInput, addTag, tagsInText } from "./ProductMentions";
import toBrowserImage, { IMAGE_ACCEPT } from "./utils/toBrowserImage";
import usePasteImages from "./usePasteImages";
import { collection, addDoc, serverTimestamp, doc, getDoc } from "firebase/firestore";
import { db, getStorage } from "./firebase";
import { useParams } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { Star, ImagePlus, X, PenLine, ChevronDown } from "lucide-react";

// openSignal: bump this number to open the form from outside (e.g. "Be the first to review")
// hideWhenClosed: show nothing until opened (the product page has its own
// "Write a review" buttons, so the collapsed bar would be a duplicate)
export default function ReviewForm({ onSubmit, openSignal = 0, hideWhenClosed = false }) {
  const [text, setText] = useState("");
  const [tags, setTags] = useState([]);
  const [rating, setRating] = useState(5);
  // Reviews show the writer's username unless they choose to post anonymously
  const [anonymous, setAnonymous] = useState(false);
  const [imageInputs, setImageInputs] = useState([null]);
  const [inputKey, setInputKey] = useState(0);

  const { id: productId } = useParams();
  const { user, userProfile } = useAuth();

  const [isOpen, setIsOpen] = useState(openSignal > 0);
  useEffect(() => {
    if (openSignal > 0) setIsOpen(true);
  }, [openSignal]);
  const [submitting, setSubmitting] = useState(false);
  const [hoverRating, setHoverRating] = useState(0);

  // Paste a screenshot or copied image (Ctrl/Cmd+V) while in this form
  const pasteRef = useRef(null);
  usePasteImages(pasteRef, (files) => setImageInputs((prev) => [...prev.filter(Boolean), ...files, null]));

  const handleImageChange = (index, file) => {
    const updated = [...imageInputs];
    updated[index] = file;
    setImageInputs(updated);

    if (updated.every((f) => f !== null)) {
      setImageInputs([...updated, null]);
    }
  };

  const handleRemoveImage = (index) => {
    const updated = [...imageInputs];
    updated.splice(index, 1);

    if (updated.length === 0 || updated.every((f) => f !== null)) {
      updated.push(null);
    }

    setImageInputs(updated);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);

    try {
      if (!user) {
        notify("You must be logged in to submit a review.");
        return;
      }

      const includeName = !anonymous;
      // The profile may still be loading: read the nickname directly then
      let nickname = null;
      if (includeName) {
        nickname = userProfile?.nickname ?? null;
        if (!nickname) {
          const snap = await getDoc(doc(db, "users", user.uid)).catch(() => null);
          nickname = snap?.data()?.nickname || null;
        }
      }

      const reviewRef = await addDoc(collection(db, "reviews"), {
        productId,
        text: text.trim(),
        taggedProducts: tagsInText(text, tags),
        rating,
        includeName,
        nickname: includeName ? nickname : null,
        createdAt: serverTimestamp(),
        userId: user.uid,
      });

      const imageFiles = imageInputs.filter(Boolean);

      await Promise.all(
        imageFiles.map(async (file) => {
          const uniqueName = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
          const storage = await getStorage();
          const storageRef = ref(storage, `review-images/${uniqueName}-${file.name}`);
          await uploadBytes(storageRef, await shrinkImage(file));
          const url = await getDownloadURL(storageRef);

          await addDoc(collection(db, `reviews/${reviewRef.id}/images`), {
            url,
            approved: true,
            uploadedAt: serverTimestamp(),
          });
        })
      );

      onSubmit?.();
      setText("");
      setTags([]);
      setRating(5);
      setAnonymous(false);
      setImageInputs([null]);
      setInputKey((prev) => prev + 1);
      setIsOpen(false); // Close the form after successful submission
    } catch (err) {
      console.error("Error submitting review:", err);
      notify("Failed to submit review. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const ratingLabels = ["", "Not for me", "It's okay", "Pretty good", "Really good", "Love it!"];
  const shownRating = hoverRating || rating;

  if (hideWhenClosed && !isOpen) return null;

  return (
    <div className="card mt-3 overflow-hidden">
      <button
        type="button"
        className="w-full flex items-center gap-3 px-4 sm:px-5 h-14 text-left"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
      >
        <span className="w-9 h-9 rounded-full bg-brand-50 text-brand-800 flex items-center justify-center">
          <PenLine className="w-[18px] h-[18px]" />
        </span>
        <span className="flex-1 font-semibold">Write a review</span>
        <ChevronDown className={`w-5 h-5 text-ink-faint transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <form ref={pasteRef} onSubmit={handleSubmit} className="px-4 sm:px-5 pb-5 space-y-5 border-t border-cream-100 pt-4 animate-fade-in">
          {/* Star picker */}
          <div>
            <div className="text-sm font-medium mb-1.5">Your rating</div>
            <div className="flex items-center gap-3">
              <div className="flex" onMouseLeave={() => setHoverRating(0)}>
                {[1, 2, 3, 4, 5].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRating(r)}
                    onMouseEnter={() => setHoverRating(r)}
                    className="p-1 -m-0.5 active:scale-90 transition"
                    aria-label={`${r} star${r > 1 ? "s" : ""}`}
                    aria-pressed={rating === r}
                  >
                    <Star
                      className={`w-8 h-8 transition ${
                        r <= shownRating ? "fill-amber-400 text-amber-400" : "text-cream-200"
                      }`}
                      strokeWidth={1.5}
                    />
                  </button>
                ))}
              </div>
              <span className="text-sm text-ink-muted">{ratingLabels[shownRating]}</span>
            </div>
          </div>

          <div>
            <label htmlFor="review-text" className="block text-sm font-medium mb-1.5">
              Your review <span className="text-ink-faint font-normal">(optional)</span>
            </label>
            <MentionInput
              as="textarea"
              id="review-text"
              value={text}
              onChange={setText}
              tags={tags}
              onTag={(p) => setTags((prev) => addTag(prev, p))}
              placeholder="What did you think? Would you buy it again?"
              rows={4}
              className="input h-auto py-3 resize-y min-h-[110px]"
            />
          </div>

          <div>
            <div className="text-sm font-medium mb-1.5">Photos <span className="text-ink-faint font-normal">(optional)</span></div>
            <div className="flex flex-wrap gap-2">
              {imageInputs.map((file, index) =>
                file ? (
                  <div key={`${index}-${inputKey}`} className="relative">
                    <img
                      src={URL.createObjectURL(file)}
                      alt={`Preview ${index + 1}`}
                      className="w-20 h-20 object-cover rounded-xl border border-cream-200"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(index)}
                      className="absolute -top-2 -right-2 bg-ink text-white rounded-full w-6 h-6 flex items-center justify-center shadow"
                      aria-label="Remove photo"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label
                    key={`${index}-${inputKey}`}
                    className="w-20 h-20 rounded-xl border-2 border-dashed border-cream-200 flex flex-col items-center justify-center gap-1 text-ink-muted text-[11px] font-medium cursor-pointer hover:border-brand-300 hover:text-brand-800 transition"
                  >
                    <ImagePlus className="w-5 h-5" />
                    Add
                    <input
                      type="file"
                      accept={IMAGE_ACCEPT}
                      onChange={async (e) => {
                        const file = await toBrowserImage(e.target.files[0]);
                        if (file) handleImageChange(index, file);
                      }}
                      className="sr-only"
                    />
                  </label>
                )
              )}
            </div>
                      </div>

          <label className="flex items-center gap-2.5 text-sm cursor-pointer select-none">
            <input
              type="checkbox"
              checked={anonymous}
              onChange={(e) => setAnonymous(e.target.checked)}
              className="w-5 h-5 rounded accent-brand-800"
            />
            Post anonymously (hide my username)
          </label>

          <button type="submit" disabled={submitting} className="btn-primary w-full sm:w-auto h-11 px-6">
            {submitting ? "Posting…" : "Post review"}
          </button>
        </form>
      )}
    </div>
  );
}
