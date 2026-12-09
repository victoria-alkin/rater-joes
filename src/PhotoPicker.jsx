// Tappable photo tiles with previews, used by the Add Item, Edit Product and
// Submit Recipe forms. Holds a plain array (first = cover photo) of File
// objects for new photos and/or URL strings for photos already saved.
//
//   <PhotoPicker files={photos} onChange={setPhotos} />
import { useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus, X, Crop, ChevronLeft, ChevronRight, RotateCcw, RotateCw, ClipboardPaste } from "lucide-react";
import { notify } from "./feedback";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";
import Cropper from "react-cropper";
import "./assets/cropper.css";
import { toBrowserImages, IMAGE_ACCEPT } from "./utils/toBrowserImage";
import usePasteImages from "./usePasteImages";

export default function PhotoPicker({ files, onChange, max = 8, label = "Add photos" }) {
  const inputRef = useRef(null);
  const [lightboxIndex, setLightboxIndex] = useState(-1);
  const [cropIndex, setCropIndex] = useState(null);
  const [cropper, setCropper] = useState(null);

  // Preview URLs (saved photos use their own URL), released when the files change
  const urls = useMemo(() => files.map((f) => (typeof f === "string" ? f : URL.createObjectURL(f))), [files]);
  useEffect(
    () => () => urls.forEach((u, i) => typeof files[i] !== "string" && URL.revokeObjectURL(u)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [urls]
  );

  const [converting, setConverting] = useState(false);

  const addFiles = async (list) => {
    setConverting(true);
    try {
      const picked = await toBrowserImages(list);
      if (picked.length) onChange([...files, ...picked].slice(0, max));
    } finally {
      setConverting(false);
    }
  };

  // Paste photos anywhere in the form (Ctrl/Cmd+V)
  const rootRef = useRef(null);
  usePasteImages(rootRef, (picked) => onChange([...files, ...picked].slice(0, max)));

  // "Paste photo" button: reads a copied image from the clipboard. Phones have
  // no Ctrl+V, and their photo picker has no paste option. (iPhone shows its
  // own "Paste" bubble to confirm.)
  const canReadClipboard = typeof navigator !== "undefined" && !!navigator.clipboard?.read;
  const pasteFromClipboard = async () => {
    try {
      const items = await navigator.clipboard.read();
      const pasted = [];
      for (const item of items) {
        const type = item.types.find((t) => t.startsWith("image/"));
        if (!type) continue;
        const blob = await item.getType(type);
        const ext = (type.split("/")[1] || "png").replace("jpeg", "jpg");
        pasted.push(new File([blob], `pasted-${Date.now()}-${pasted.length}.${ext}`, { type }));
      }
      if (!pasted.length) {
        notify("There's no photo on your clipboard. Copy a photo first, then tap Paste photo.", "error");
        return;
      }
      await addFiles(pasted);
      notify(pasted.length === 1 ? "Photo added." : `${pasted.length} photos added.`);
    } catch (err) {
      if (err?.name === "NotAllowedError") {
        notify("Your browser didn't allow pasting. Try Ctrl+V (Cmd+V on a Mac), or add the photo from your files.", "error");
      } else {
        console.error("Paste failed:", err);
        notify("Sorry, that couldn't be pasted. Try adding the photo from your files.", "error");
      }
    }
  };

  const remove = (i) => onChange(files.filter((_, idx) => idx !== i));

  const move = (from, to) => {
    if (to < 0 || to >= files.length) return;
    const next = [...files];
    const [f] = next.splice(from, 1);
    next.splice(to, 0, f);
    onChange(next);
  };

  const saveCrop = () => {
    if (!cropper || cropIndex == null) return;
    const original = files[cropIndex];
    const saved = typeof original === "string"; // cropping a saved photo makes a new file
    const type = saved ? "image/jpeg" : original.type;
    const name = saved ? `photo-${Date.now()}.jpg` : original.name;
    let canvas;
    try {
      canvas = cropper.getCroppedCanvas();
    } catch {
      canvas = null;
    }
    if (!canvas) {
      notify("Sorry, that photo couldn't be cropped.", "error");
      setCropIndex(null);
      return;
    }
    canvas.toBlob((blob) => {
      if (blob) {
        const next = [...files];
        next[cropIndex] = new File([blob], name, { type: blob.type });
        onChange(next);
      } else {
        notify("Sorry, that photo couldn't be cropped.", "error");
      }
      setCropIndex(null);
      setCropper(null);
    }, type, 0.92);
  };

  const ctrl =
    "w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center backdrop-blur-sm hover:bg-black/75 active:scale-95 transition";

  return (
    <div ref={rootRef}>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {files.map((file, i) => (
          <div key={urls[i]} className="relative aspect-square rounded-xl overflow-hidden bg-cream-100 border border-cream-200">
            <button
              type="button"
              onClick={() => setLightboxIndex(i)}
              className="absolute inset-0 w-full h-full"
              aria-label={`Preview photo ${i + 1}`}
            >
              <img src={urls[i]} alt="" className="w-full h-full object-cover" />
            </button>
            {i === 0 && (
              <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-brand-800 text-white text-[10px] font-semibold pointer-events-none">
                Cover
              </span>
            )}
            <button type="button" onClick={() => remove(i)} className={`${ctrl} absolute top-1.5 right-1.5`} aria-label="Remove photo">
              <X className="w-4 h-4" />
            </button>
            <div className="absolute bottom-1.5 inset-x-1.5 flex justify-between">
              {/* Saved photos can't be cropped here (storage doesn't allow the
                  browser to read them back); new ones can */}
              {typeof file === "string" ? (
                <span />
              ) : (
                <button type="button" onClick={() => setCropIndex(i)} className={ctrl} aria-label="Crop or rotate photo">
                  <Crop className="w-3.5 h-3.5" />
                </button>
              )}
              {files.length > 1 && (
                <span className="flex gap-1">
                  {i > 0 && (
                    <button type="button" onClick={() => move(i, i - 1)} className={ctrl} aria-label="Move photo earlier">
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  )}
                  {i < files.length - 1 && (
                    <button type="button" onClick={() => move(i, i + 1)} className={ctrl} aria-label="Move photo later">
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </span>
              )}
            </div>
          </div>
        ))}

        {files.length < max && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={converting}
            className="aspect-square rounded-xl border-2 border-dashed border-cream-200 bg-white flex flex-col items-center justify-center gap-1.5 text-ink-muted hover:border-brand-300 hover:text-brand-800 active:scale-[0.98] transition disabled:opacity-60"
          >
            <ImagePlus className={`w-6 h-6 ${converting ? "animate-pulse" : ""}`} />
            <span className="text-xs font-semibold">
              {converting ? "Preparing…" : files.length ? "Add more" : label}
            </span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_ACCEPT}
        multiple
        className="sr-only"
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = "";
        }}
      />

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2">
        {canReadClipboard && files.length < max && (
          <button
            type="button"
            onClick={pasteFromClipboard}
            disabled={converting}
            className="btn-ghost btn-sm h-8 -ml-2 text-brand-800"
          >
            <ClipboardPaste className="w-4 h-4" /> Paste photo
          </button>
        )}
        {files.length > 0 && (
          <p className="text-xs text-ink-faint">The first photo is the cover. Tap a photo to preview it.</p>
        )}
      </div>

      <Lightbox
        open={lightboxIndex >= 0}
        close={() => setLightboxIndex(-1)}
        index={Math.max(0, lightboxIndex)}
        slides={urls.map((src) => ({ src }))}
        plugins={[Zoom]}
        zoom={{ maxZoomPixelRatio: 4 }}
      />

      {cropIndex != null && files[cropIndex] && (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label="Crop photo">
          <div className="absolute inset-0 bg-black/70" onClick={() => setCropIndex(null)} />
          <div className="relative w-full sm:max-w-2xl bg-cream rounded-t-3xl sm:rounded-2xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4 animate-slide-up sm:animate-fade-in">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-semibold">Crop & rotate</h2>
              <button type="button" onClick={() => setCropIndex(null)} className="w-9 h-9 rounded-full bg-white border border-cream-200 flex items-center justify-center" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="h-[55vh] rounded-xl overflow-hidden bg-ink">
              <Cropper
                src={urls[cropIndex]}
                style={{ height: "100%", width: "100%" }}
                initialAspectRatio={NaN}
                guides
                viewMode={1}
                dragMode="move"
                background={false}
                responsive
                autoCropArea={0.9}
                checkOrientation={false}
                onInitialized={setCropper}
              />
            </div>
            <div className="flex items-center gap-2 mt-3">
              <button type="button" onClick={() => cropper?.rotate(-90)} className="btn-secondary h-11 w-11 px-0" aria-label="Rotate left">
                <RotateCcw className="w-5 h-5" />
              </button>
              <button type="button" onClick={() => cropper?.rotate(90)} className="btn-secondary h-11 w-11 px-0" aria-label="Rotate right">
                <RotateCw className="w-5 h-5" />
              </button>
              <button type="button" onClick={() => setCropIndex(null)} className="btn-secondary h-11 ml-auto">
                Cancel
              </button>
              <button type="button" onClick={saveCrop} className="btn-primary h-11 px-6">
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
