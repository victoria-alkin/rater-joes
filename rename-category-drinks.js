// rename-category-drinks.js
// One-time script: rename the product category "Drinks" to "Beverages".
// Dry run by default; pass --apply to write.
//   node rename-category-drinks.js          (shows what would change)
//   node rename-category-drinks.js --apply  (updates Firestore)

const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

initializeApp({ credential: applicationDefault(), projectId: 'rater-joes' });
const db = getFirestore();

const FROM = 'Drinks';
const TO = 'Beverages';
const apply = process.argv.includes('--apply');

async function main() {
  const snap = await db.collection('products').where('category', '==', FROM).get();
  console.log(`${snap.size} products with category "${FROM}"`);
  if (!apply) {
    snap.docs.forEach((d) => console.log(` - ${d.id}  ${d.data().name}`));
    console.log('Dry run. Re-run with --apply to update.');
    return;
  }
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db.batch();
    snap.docs.slice(i, i + 400).forEach((d) => batch.update(d.ref, { category: TO }));
    await batch.commit();
  }
  console.log(`Updated ${snap.size} products to "${TO}".`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
