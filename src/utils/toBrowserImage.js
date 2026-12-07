/**
 * iPhone photos are often HEIC. Most browsers (Chrome, Firefox, Edge) can't
 * display or resize HEIC, and on Windows the file often has no MIME type at
 * all. Convert HEIC/HEIF to JPEG right when it's picked so previews, cropping,
 * shrinking and the uploaded file all just work. Other files pass through.
 *
 * The converter (~1 MB) is loaded only when a HEIC file is actually picked.
 * Returns null if the file isn't an image or conversion fails.
 */
import { notify } from "../feedback";
import shrinkImage from "./shrinkImage";

/** For <input type="file" accept={IMAGE_ACCEPT}> so HEIC shows up in file dialogs. */
export const IMAGE_ACCEPT = "image/*,.heic,.heif";

const HEIC_RE = /\.(heic|heif)$/i;

export function looksLikeHeic(file) {
  return /^image\/hei[cf]/i.test(file?.type || "") || HEIC_RE.test(file?.name || "");
}

// Also shrinks the photo right away, so previews/cropping are lighter and the
// Submit button only has to upload.
export default async function toBrowserImage(file) {
  if (!file) return null;
  if (!looksLikeHeic(file)) return file.type.startsWith("image/") ? shrinkImage(file) : null;
  let heicTo;
  try {
    ({ heicTo } = await import("heic-to"));
  } catch (err) {
    // The converter's code file was renamed by a newer deploy (it's large, so
    // it only loads when needed). Don't reload: that would lose the form.
    console.error("HEIC converter failed to load:", err);
    notify("The site was just updated. Please reload the page to add HEIC photos (your other photos work fine).", "error");
    return null;
  }
  try {
    const blob = await heicTo({ blob: file, type: "image/jpeg", quality: 0.9 });
    const name = HEIC_RE.test(file.name) ? file.name.replace(HEIC_RE, ".jpg") : `${file.name || "photo"}.jpg`;
    return shrinkImage(new File([blob], name, { type: "image/jpeg", lastModified: file.lastModified }));
  } catch (err) {
    console.error("HEIC conversion failed:", err);
    notify("Sorry, that photo couldn't be opened. Try saving it as a JPEG first.", "error");
    return null;
  }
}

/** Convert a list of picked files, dropping any that aren't usable images. */
export async function toBrowserImages(list) {
  const out = await Promise.all(Array.from(list || []).map(toBrowserImage));
  return out.filter(Boolean);
}
