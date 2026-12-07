// "Recently deleted" for admin moderation. Rejecting a pending product, edit,
// recipe or review photo no longer deletes it: it's marked
//   rejected: true, rejectedAt: <timestamp>
// and kept (with its photos) for TRASH_DAYS, so a mis-click can be undone from
// /admin/deleted. Rejected items are never public: everything public requires
// approved == true. After TRASH_DAYS they're deleted for good by purgeExpired(),
// which runs when an admin opens a moderation page.
import {
  collection,
  collectionGroup,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { ref as storageRef, deleteObject } from "firebase/storage";
import { db, getStorage } from "./firebase";

export const TRASH_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

/** Move to Recently deleted. */
export function softReject(ref) {
  return updateDoc(ref, { rejected: true, rejectedAt: serverTimestamp() });
}

/** Back to the pending queue. */
export function restore(ref) {
  return updateDoc(ref, { rejected: deleteField(), rejectedAt: deleteField() });
}

/** Approve straight from Recently deleted. */
export function approveFromTrash(ref) {
  return updateDoc(ref, { approved: true, rejected: deleteField(), rejectedAt: deleteField() });
}

/** Every photo URL an item holds (product/edit/recipe images, review photo url). */
export function photoUrls(data) {
  return [...(data?.images || []), ...(data?.image ? [data.image] : []), ...(data?.url ? [data.url] : [])];
}

/** Delete the document and its photos in Storage. Can't be undone. */
export async function deleteForever(ref, data) {
  const storage = await getStorage();
  for (const url of photoUrls(data)) {
    try {
      const path = decodeURIComponent(url.split("/o/")[1].split("?")[0]);
      await deleteObject(storageRef(storage, path));
    } catch (err) {
      console.warn("Couldn't delete photo from storage:", err);
    }
  }
  await deleteDoc(ref);
}

export function daysLeft(data) {
  const at = data?.rejectedAt?.toDate?.();
  if (!at) return TRASH_DAYS; // just rejected; server timestamp not back yet
  return Math.max(0, Math.ceil((at.getTime() + TRASH_DAYS * DAY - Date.now()) / DAY));
}

const expired = (data) => {
  const at = data?.rejectedAt?.toDate?.();
  return !!at && Date.now() - at.getTime() > TRASH_DAYS * DAY;
};

/**
 * Everything in Recently deleted, newest first:
 * [{ kind: "product" | "edit" | "recipe" | "photo", id, ref, data }]
 */
export let photosUnavailable = false;

export async function loadTrash() {
  photosUnavailable = false;
  const out = [];
  const add = (kind, d) => out.push({ kind, id: d.id, ref: d.ref, data: d.data() });
  const [products, edits, recipes, photos] = await Promise.all([
    getDocs(query(collection(db, "products"), where("rejected", "==", true))),
    getDocs(query(collection(db, "product_edits"), where("rejected", "==", true))),
    getDocs(query(collection(db, "recipes"), where("rejected", "==", true))),
    // Review photos live in reviews/{id}/images; filter here rather than needing
    // a collection-group index (same approach as Pending Review Images)
    getDocs(collectionGroup(db, "images")).catch((err) => {
      // Needs the collection-group read rule in firestore.rules to be deployed
      console.warn("Couldn't load review photos for Recently deleted:", err);
      photosUnavailable = true;
      return { forEach() {} };
    }),
  ]);
  products.forEach((d) => add("product", d));
  edits.forEach((d) => add("edit", d));
  recipes.forEach((d) => add("recipe", d));
  photos.forEach((d) => {
    if (d.data().rejected === true && d.ref.path.startsWith("reviews/")) add("photo", d);
  });
  const t = (x) => x.data.rejectedAt?.toMillis?.() ?? Date.now();
  return out.sort((a, b) => t(b) - t(a));
}

/** Permanently delete anything rejected more than TRASH_DAYS ago. Returns how many. */
export async function purgeExpired(items) {
  const list = items || (await loadTrash());
  const old = list.filter((x) => expired(x.data));
  for (const x of old) {
    try {
      await deleteForever(x.ref, x.data);
    } catch (err) {
      console.warn("Couldn't purge", x.ref.path, err);
    }
  }
  return old.length;
}

// Run the purge at most once per browser session
let purged = false;
export function purgeExpiredOnce() {
  if (purged) return;
  purged = true;
  purgeExpired().catch((err) => console.warn("Purge failed:", err));
}

