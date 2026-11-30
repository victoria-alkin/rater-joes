// backfill-chat-nicknames.js
// One-time script: copy each author's nickname onto existing chat posts,
// comments and likes, so the chat page can show names without reading
// other users' profiles (which the security rules don't allow).
//
// New posts/comments/likes already store `nickname` when they're created.
//
// Usage (needs admin credentials, same as backfill-reviews-userId.js):
//   node backfill-chat-nicknames.js            # dry run: prints what would change
//   node backfill-chat-nicknames.js --write    # actually updates Firestore

const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

initializeApp({ credential: applicationDefault() });
const db = getFirestore();
const WRITE = process.argv.includes('--write');

const nicknameCache = new Map();
async function nicknameFor(uid) {
  if (!uid) return null;
  if (!nicknameCache.has(uid)) {
    const snap = await db.collection('users').doc(uid).get();
    nicknameCache.set(uid, snap.exists ? snap.data().nickname || null : null);
  }
  return nicknameCache.get(uid);
}

let updated = 0;
let skipped = 0;

async function fill(docSnap, uid, label) {
  const data = docSnap.data();
  if (data.nickname) return; // already has one
  const nickname = await nicknameFor(uid);
  if (!nickname) {
    skipped++;
    return;
  }
  console.log(`${WRITE ? 'Updating' : 'Would update'} ${label} ${docSnap.ref.path} -> ${nickname}`);
  if (WRITE) await docSnap.ref.update({ nickname });
  updated++;
}

async function run() {
  const posts = await db.collection('chat_posts').get();
  for (const post of posts.docs) {
    await fill(post, post.data().userId, 'post');

    const likes = await post.ref.collection('likes').get();
    for (const like of likes.docs) await fill(like, like.id, 'like');

    const comments = await post.ref.collection('comments').get();
    for (const comment of comments.docs) {
      await fill(comment, comment.data().userId, 'comment');
      const cLikes = await comment.ref.collection('likes').get();
      for (const like of cLikes.docs) await fill(like, like.id, 'comment like');
    }
  }
  console.log(
    `\n${WRITE ? 'Done' : 'Dry run done'}: ${updated} ${WRITE ? 'updated' : 'to update'}, ` +
      `${skipped} skipped (author has no nickname).` +
      (WRITE ? '' : '\nRun again with --write to apply.')
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
