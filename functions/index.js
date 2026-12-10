const { setGlobalOptions } = require("firebase-functions");
const { onDocumentWritten, onDocumentCreated, onDocumentUpdated } = require("firebase-functions/v2/firestore");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");

admin.initializeApp();
setGlobalOptions({ maxInstances: 10 });

const db = admin.firestore();

const ADMIN_EMAILS = new Set(["alkin.victoria@gmail.com"]);

exports.aggregateProductRating = onDocumentWritten(
  "reviews/{reviewId}",
  async (event) => {
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();
    const productId = after?.productId ?? before?.productId;

    if (!productId) {
      logger.warn("Review write had no productId; skipping", {
        reviewId: event.params.reviewId,
      });
      return;
    }

    const reviewsSnap = await db
      .collection("reviews")
      .where("productId", "==", productId)
      .get();

    const reviewCount = reviewsSnap.size;
    const avgRating = reviewCount
      ? reviewsSnap.docs.reduce((sum, d) => sum + (d.data().rating || 0), 0) /
        reviewCount
      : 0;

    // update(), not set(merge): when a product is deleted its reviews are
    // deleted too, and set() would bring back an empty "ghost" product
    try {
      await db.doc(`products/${productId}`).update({ avgRating, reviewCount });
    } catch (err) {
      if (err.code === 5) return; // NOT_FOUND: product was deleted
      throw err;
    }

    logger.info("Updated product aggregates", {
      productId,
      avgRating,
      reviewCount,
    });
  }
);

exports.backfillProductRatings = onCall(async (request) => {
  const email = request.auth?.token?.email;
  if (!email || !ADMIN_EMAILS.has(email)) {
    throw new HttpsError("permission-denied", "Admin only");
  }

  const reviewsSnap = await db.collection("reviews").get();
  const totals = new Map();
  for (const doc of reviewsSnap.docs) {
    const { productId, rating } = doc.data();
    if (!productId) continue;
    const entry = totals.get(productId) || { sum: 0, count: 0 };
    entry.sum += rating || 0;
    entry.count += 1;
    totals.set(productId, entry);
  }

  const productsSnap = await db.collection("products").get();
  const writer = db.bulkWriter();
  for (const doc of productsSnap.docs) {
    const entry = totals.get(doc.id) || { sum: 0, count: 0 };
    writer.set(
      doc.ref,
      {
        avgRating: entry.count ? entry.sum / entry.count : 0,
        reviewCount: entry.count,
      },
      { merge: true }
    );
  }
  await writer.close();

  logger.info("Backfill complete", {
    products: productsSnap.size,
    reviews: reviewsSnap.size,
  });
  return { products: productsSnap.size, reviews: reviewsSnap.size };
});

// ───────────────────────── In-site notifications ─────────────────────────
// Created here (not in the browser) so nobody can fake one. Each is a doc in
// notifications/{id}: { userId (who it's for), type, actorId, actorName,
// text (short preview), title (what it's about), link, createdAt, read }.
// People are never notified about their own actions.

const snippet = (s, n = 120) => {
  const t = String(s || "").replace(/\[([^\]]+)\]/g, "$1").replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t;
};

async function notify(userId, data, id) {
  if (!userId || userId === data.actorId) return;
  const doc = {
    userId,
    read: false,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    actorId: null,
    actorName: null,
    text: "",
    title: "",
    ...data,
  };
  try {
    // A fixed id (e.g. for likes) means un-liking and liking again doesn't
    // notify twice
    if (id) await db.collection("notifications").doc(id).create(doc);
    else await db.collection("notifications").add(doc);
  } catch (err) {
    if (err.code !== 6 /* ALREADY_EXISTS */) logger.error("notify failed", err);
  }
}

// Comment on a chat post, or a reply to a comment
exports.notifyChatComment = onDocumentCreated("chat_posts/{postId}/comments/{commentId}", async (event) => {
  const c = event.data?.data();
  if (!c) return;
  const { postId, commentId } = event.params;
  const post = (await db.doc(`chat_posts/${postId}`).get()).data();
  if (!post) return;
  const base = {
    actorId: c.userId || null,
    actorName: c.nickname || "Someone",
    text: snippet(c.text) || (c.image ? "Sent a photo" : ""),
    title: snippet(post.text, 60),
    link: `/chat?post=${postId}`,
    postId,
    commentId,
  };
  let replyToUser = null;
  if (c.replyTo) {
    const parent = (await db.doc(`chat_posts/${postId}/comments/${c.replyTo}`).get()).data();
    replyToUser = parent?.userId || null;
    await notify(replyToUser, { ...base, type: "reply_comment" });
  }
  if (post.userId !== replyToUser) await notify(post.userId, { ...base, type: "comment_post" });
});

// Likes on a chat post
exports.notifyChatPostLike = onDocumentCreated("chat_posts/{postId}/likes/{likerId}", async (event) => {
  const like = event.data?.data() || {};
  const { postId, likerId } = event.params;
  const post = (await db.doc(`chat_posts/${postId}`).get()).data();
  if (!post) return;
  await notify(
    post.userId,
    {
      type: "like_post",
      actorId: likerId,
      actorName: like.nickname || "Someone",
      title: snippet(post.text, 60),
      link: `/chat?post=${postId}`,
      postId,
    },
    `like_post_${postId}_${likerId}`
  );
});

// Likes on a chat comment
exports.notifyChatCommentLike = onDocumentCreated(
  "chat_posts/{postId}/comments/{commentId}/likes/{likerId}",
  async (event) => {
    const like = event.data?.data() || {};
    const { postId, commentId, likerId } = event.params;
    const comment = (await db.doc(`chat_posts/${postId}/comments/${commentId}`).get()).data();
    if (!comment) return;
    await notify(
      comment.userId,
      {
        type: "like_comment",
        actorId: likerId,
        actorName: like.nickname || "Someone",
        title: snippet(comment.text, 60),
        link: `/chat?post=${postId}`,
        postId,
        commentId,
      },
      `like_comment_${commentId}_${likerId}`
    );
  }
);

// Comment on a recipe you shared
exports.notifyRecipeComment = onDocumentCreated("recipes/{recipeId}/comments/{commentId}", async (event) => {
  const c = event.data?.data();
  if (!c) return;
  const { recipeId } = event.params;
  const recipe = (await db.doc(`recipes/${recipeId}`).get()).data();
  if (!recipe) return;
  await notify(recipe.userId, {
    type: "comment_recipe",
    actorId: c.userId || null,
    actorName: c.nickname || "Someone",
    text: snippet(c.text),
    title: recipe.title || "your recipe",
    link: `/recipes/${recipeId}`,
    recipeId,
  });
});

// A recipe you submitted was approved
exports.notifyRecipeApproved = onDocumentUpdated("recipes/{recipeId}", async (event) => {
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  if (!after || before?.approved === true || after.approved !== true) return;
  const { recipeId } = event.params;
  await notify(
    after.userId,
    { type: "recipe_approved", title: after.title || "Your recipe", link: `/recipes/${recipeId}`, recipeId },
    `recipe_approved_${recipeId}`
  );
});

// A product you added was approved (e.g. restored from Recently deleted)
exports.notifyProductApproved = onDocumentUpdated("products/{productId}", async (event) => {
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  if (!after || before?.approved === true || after.approved !== true || !after.addedByUid) return;
  const { productId } = event.params;
  const uid = after.addedByUid;
  await notify(
    uid,
    { type: "product_approved", title: after.name || "Your product", link: `/products/${productId}`, productId },
    `product_approved_${productId}`
  );
});

// A product edit you suggested was approved
exports.notifyEditApproved = onDocumentUpdated("product_edits/{editId}", async (event) => {
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  if (!after || before?.approved === true || after.approved !== true || !after.productId) return;
  let uid = after.editedByUid || null;
  if (!uid && after.editedBy) {
    try {
      uid = (await admin.auth().getUserByEmail(after.editedBy)).uid; // older edits stored only the email
    } catch {
      return;
    }
  }
  if (!uid) return;
  const product = (await db.doc(`products/${after.productId}`).get()).data();
  await notify(
    uid,
    {
      type: "edit_approved",
      title: product?.name || after.name || "a product",
      link: `/products/${after.productId}`,
      productId: after.productId,
    },
    `edit_approved_${event.params.editId}`
  );
});

// ───────────────────────── Card-sized photos ─────────────────────────
const { syncCardImage } = require("./cardImages");

exports.productCardImage = onDocumentWritten(
  { document: "products/{productId}", memory: "512MiB" },
  async (event) => {
    const after = event.data?.after;
    if (!after?.exists) return;
    try {
      await syncCardImage(after.ref, after.data());
    } catch (err) {
      logger.error("productCardImage failed", { id: event.params.productId, err: err.message });
    }
  }
);

exports.recipeCardImage = onDocumentWritten(
  { document: "recipes/{recipeId}", memory: "512MiB" },
  async (event) => {
    const after = event.data?.after;
    if (!after?.exists) return;
    try {
      await syncCardImage(after.ref, after.data());
    } catch (err) {
      logger.error("recipeCardImage failed", { id: event.params.recipeId, err: err.message });
    }
  }
);
