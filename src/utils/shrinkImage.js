/**
 * Shrink a photo before uploading it: at most 1920px on the long side and
 * about 1 MB (same settings the Add Item form has always used). Phone photos
 * are often 3-5 MB, which makes uploads slow on mobile data and pages heavy.
 *
 * The compression library is loaded only when needed. If anything goes wrong
 * (e.g. a format the browser can't decode, like some HEIC files), the original
 * file is returned so the upload still works.
 */
const SKIP_UNDER_BYTES = 300 * 1024; // already small enough
const OPTIONS = { maxSizeMB: 1, maxWidthOrHeight: 1920, useWebWorker: true };

export default async function shrinkImage(file) {
  if (!file || !file.type?.startsWith("image/")) return file;
  if (file.type === "image/gif") return file; // keep animations
  if (file.size <= SKIP_UNDER_BYTES) return file;
  try {
    const { default: imageCompression } = await import("browser-image-compression");
    const compressed = await imageCompression(file, OPTIONS);
    return compressed.size < file.size ? compressed : file;
  } catch (err) {
    console.warn("Image shrink failed, uploading original:", err);
    return file;
  }
}
