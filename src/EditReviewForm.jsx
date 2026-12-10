import { useState, useEffect, useRef } from "react";
import { notify, confirmDialog } from "./feedback";
import { X } from "lucide-react";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import shrinkImage from "./utils/shrinkImage";
import toBrowserImage, { IMAGE_ACCEPT } from "./utils/toBrowserImage";
import usePasteImages from "./usePasteImages";
import { collection, updateDoc, doc, getDoc, addDoc, deleteDoc, getDocs, serverTimestamp } from "firebase/firestore";
import { db, getStorage } from "./firebase";
import { useAuth } from "./AuthContext";
import { MentionInput, addTag, tagsInText } from "./ProductMentions";

export default function EditReviewForm({ review, onCancel, onSave }) {
  const { user } = useAuth();
  const [text, setText] = useState(review.text || "");
  const [tags, setTags] = useState(review.taggedProducts || []);
  const [rating, setRating] = useState(review.rating || 5);
  // Anonymous only if the writer chose it (older reviews have no setting)
  const [anonymous, setAnonymous] = useState(review.includeName === false);
  const includeName = !anonymous;
  const [imageInputs, setImageInputs] = useState([null]);
  const [existingImages, setExistingImages] = useState(review.images || []);
  const [loading, setLoading] = useState(false);
  const [inputKey, setInputKey] = useState(0);

  useEffect(() => {
    // Load existing images from the review's images subcollection
    const loadExistingImages = async () => {
      try {
        const imageDocs = await getDocs(collection(db, `reviews/${review.id}/images`));
        const allImages = imageDocs.docs.map((imgDoc) => imgDoc.data());
        const approvedImages = allImages.filter((img) => img.approved);
        setExistingImages(approvedImages);
      } catch (err) {
        console.error("Error loading existing images:", err);
      }
    };
    loadExistingImages();
  }, [review.id]);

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

  const handleRemoveExistingImage = async (imageUrl) => {
    if (!(await confirmDialog("Are you sure you want to remove this image?"))) return;
    
    try {
      // Find the image document in the subcollection
      const imageDocs = await getDocs(collection(db, `reviews/${review.id}/images`));
      const imageDoc = imageDocs.docs.find(doc => doc.data().url === imageUrl);
      
      if (imageDoc) {
        // Delete from storage
        const path = decodeURIComponent(imageUrl.split("/o/")[1].split("?")[0]);
        const storage = await getStorage();
        const storageRef = ref(storage, path);
        await deleteObject(storageRef);
        
        // Delete from Firestore
        await deleteDoc(imageDoc.ref);
      }
      
      setExistingImages(prev => prev.filter(img => img.url !== imageUrl));
    } catch (err) {
      console.error("Error removing image:", err);
      notify("Failed to remove image.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (!user) {
        notify("You must be logged in to edit a review.");
        return;
      }

      let nickname = null;
      if (includeName) {
        const userDoc = await getDoc(doc(db, "users", user.uid));
        if (userDoc.exists()) {
          nickname = userDoc.data().nickname || null;
        }
      }

      // Upload new images
      const newImageFiles = imageInputs.filter(Boolean);
      const newImagePromises = newImageFiles.map(async (file) => {
        const uniqueName = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
        const storage = await getStorage();
        const storageRef = ref(storage, `review-images/${uniqueName}-${file.name}`);
        await uploadBytes(storageRef, await shrinkImage(file));
        const url = await getDownloadURL(storageRef);

        return addDoc(collection(db, `reviews/${review.id}/images`), {
          url,
          approved: true,
          uploadedAt: serverTimestamp(),
        });
      });

      await Promise.all(newImagePromises);

      // Update the review document
      await updateDoc(doc(db, "reviews", review.id), {
        text: text.trim(),
        taggedProducts: tagsInText(text, tags),
        rating,
        includeName,
        nickname: includeName ? nickname : null,
        updatedAt: serverTimestamp(),
      });

      onSave?.();
    } catch (err) {
      console.error("Error updating review:", err);
      notify("Failed to update review. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-blue-500/20 border border-gray-300 p-6 rounded shadow mt-4">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-xl font-semibold">Edit Review</h3>
        <button
          onClick={onCancel}
          className="text-gray-600 hover:text-gray-800"
          aria-label="Cancel editing"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <form ref={pasteRef} onSubmit={handleSubmit} className="space-y-4">
        <MentionInput
          as="textarea"
          value={text}
          onChange={setText}
          tags={tags}
          onTag={(p) => setTags((prev) => addTag(prev, p))}
          placeholder="Write your review (optional)..."
          className="field"
        />

        <div>
          <label className="mr-2">Rating:</label>
          <select
            value={rating}
            onChange={(e) => setRating(Number(e.target.value))}
            className="field w-auto"
          >
            {[1, 2, 3, 4, 5].map((r) => (
              <option key={r} value={r}>
                {r} star{r > 1 ? "s" : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="postAnonymously"
            checked={anonymous}
            onChange={(e) => setAnonymous(e.target.checked)}
            className="w-4 h-4 accent-brand-800"
          />
          <label htmlFor="postAnonymously" className="text-sm">
            Post anonymously (hide my username)
          </label>
        </div>

        {/* Existing Images */}
        {existingImages.length > 0 && (
          <div>
            <label className="block text-sm font-medium mb-1">Current images:</label>
            <div className="flex gap-2 flex-wrap">
              {existingImages.map((img, index) => (
                <div key={index} className="relative">
                  <img
                    src={img.url}
                    alt={`Review image ${index + 1}`}
                    className="w-24 h-24 object-cover rounded border"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveExistingImage(img.url)}
                    className="absolute top-[-8px] right-[-8px] bg-red-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* New Images */}
        <div>
          <label className="block text-sm font-medium mb-1">Add new images:</label>
          {imageInputs.map((file, index) => {
            const isNextEmptyInput =
              index > 0 && imageInputs[index] === null && imageInputs[index - 1] !== null;

            return (
              <div key={`${index}-${inputKey}`} className="relative mt-2">
                {isNextEmptyInput && (
                  <p className="text-sm font-medium text-gray-700 mb-1">
                    Add another image?
                  </p>
                )}
                <input
                  key={`${index}-${inputKey}`}
                  type="file"
                  accept={IMAGE_ACCEPT}
                  onChange={async (e) => {
                    const file = await toBrowserImage(e.target.files[0]);
                    if (file) handleImageChange(index, file);
                  }}
                  className="field"
                />
                {file && (
                  <div className="relative inline-block mt-2">
                    <img
                      src={URL.createObjectURL(file)}
                      alt={`Preview ${index + 1}`}
                      className="w-24 h-24 object-cover rounded border"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(index)}
                      className="absolute top-[-8px] right-[-8px] bg-red-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={loading}
            className="btn-primary disabled:opacity-50"
          >
            {loading ? "Updating..." : "Update Review"}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
} 