// Small, card-sized copies of product and recipe photos.
// Cards and lists show photos at ~200px, but the originals are often 1-4 MB
// phone photos. Whenever a product's or recipe's first photo changes (new
// product, approved edit, admin change), a small WebP copy (~30 KB) is made
// and its URL saved as `cardImage: { src, url }`. The site only uses it while
// `src` still matches the current first photo, so a stale copy is never shown.
const admin = require("firebase-admin");
const crypto = require("crypto");
const sharp = require("sharp");

// Products: square cards. Recipes: wide cards.
const SIZES = { products: [480, 480], recipes: [640, 400] };

function storagePathFromUrl(url) {
  const m = /\/o\/([^?]+)/.exec(url || "");
  return m ? decodeURIComponent(m[1]) : null;
}

/** Make the card copy for one photo URL; returns its download URL (or null). */
async function makeCardImage(srcUrl, [w, h] = SIZES.products) {
  const path = storagePathFromUrl(srcUrl);
  if (!path) return null;
  const bucket = admin.storage().bucket();
  const [buf] = await bucket.file(path).download();
  const out = await sharp(buf)
    .rotate() // respect phone-camera orientation
    .resize(w, h, { fit: "cover" })
    .webp({ quality: 78 })
    .toBuffer();
  const base = path.split("/").pop().replace(/\.[^.]+$/, "");
  const dest = `cards/${base}_${w}x${h}.webp`;
  const token = crypto.randomUUID();
  await bucket.file(dest).save(out, {
    contentType: "image/webp",
    metadata: {
      cacheControl: "public, max-age=31536000, immutable",
      metadata: { firebaseStorageDownloadTokens: token },
    },
  });
  return `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(dest)}?alt=media&token=${token}`;
}

/** Bring a doc's cardImage up to date with its first photo. */
async function syncCardImage(ref, data) {
  const first = (Array.isArray(data?.images) && data.images[0]) || data?.image || null;
  if (!first) {
    if (data?.cardImage) await ref.update({ cardImage: admin.firestore.FieldValue.delete() });
    return false;
  }
  if (data.cardImage?.src === first) return false; // already current
  const url = await makeCardImage(first, SIZES[ref.parent.id] || SIZES.products);
  if (url) await ref.update({ cardImage: { src: first, url } });
  return !!url;
}

module.exports = { makeCardImage, syncCardImage };
