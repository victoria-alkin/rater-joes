/**
 * Shrink a photo before uploading it: at most 1920px on the long side, saved
 * as JPEG. Phone photos are often 3-5 MB, which makes uploads slow on mobile
 * data and pages heavy.
 *
 * One pass through a canvas, so it takes milliseconds rather than the seconds
 * the old iterative compressor needed. Photos are shrunk when they're picked
 * (see toBrowserImage), so by the time Submit is pressed this is a no-op.
 *
 * If anything goes wrong the original file is returned so the upload still works.
 */
const MAX_SIDE = 1920;
const QUALITY = 0.85;
const SKIP_UNDER_BYTES = 300 * 1024; // already small enough

const done = new WeakSet(); // files this module produced (or decided to keep)
const pending = new WeakMap(); // file -> Promise<File>, so repeat calls share work

async function decode(file) {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      /* fall through to <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function shrink(file) {
  const img = await decode(file);
  const w = img.width;
  const h = img.height;
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const cw = Math.round(w * scale);
  const ch = Math.round(h * scale);

  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; // transparent PNGs get a white background, not black
  ctx.fillRect(0, 0, cw, ch);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, cw, ch);
  img.close?.();

  const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", QUALITY));
  canvas.width = canvas.height = 0; // free memory right away (matters on iOS)
  if (!blob || blob.size >= file.size) return file;

  const name = (file.name || "photo").replace(/\.[^.]+$/, "") + ".jpg";
  return new File([blob], name, { type: "image/jpeg", lastModified: file.lastModified });
}

export default function shrinkImage(file) {
  if (!file || !file.type?.startsWith("image/")) return Promise.resolve(file);
  if (file.type === "image/gif") return Promise.resolve(file); // keep animations
  if (done.has(file) || file.size <= SKIP_UNDER_BYTES) return Promise.resolve(file);
  if (!pending.has(file)) {
    pending.set(
      file,
      shrink(file)
        .catch((err) => {
          console.warn("Image shrink failed, uploading original:", err);
          return file;
        })
        .then((out) => {
          done.add(out);
          return out;
        })
    );
  }
  return pending.get(file);
}
