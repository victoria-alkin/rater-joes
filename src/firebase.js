import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { notify } from "./feedback";
import {
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
} from "firebase/auth";

// Your web app's Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyDFGUncdKL-5_DD3_11e05HKBqrQWMDzSU",
    authDomain: "rater-joes.firebaseapp.com",
    projectId: "rater-joes",
    storageBucket: "rater-joes.firebasestorage.app",
    messagingSenderId: "679567127281",
    appId: "1:679567127281:web:bac0ccb4b6656defdfaf50"
  };  

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
// Same storage as getAuth() (so existing sessions carry over), but without the
// popup/redirect sign-in code, which we don't use (email + password only).
// That keeps a large chunk of Firebase Auth out of every page load.
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
});

// Lazy load storage to reduce initial bundle size
let storageInstance = null;
export const getStorage = async ({ quiet = false } = {}) => {
  if (!storageInstance) {
    try {
      const { getStorage } = await import("firebase/storage");
      storageInstance = getStorage(app);
    } catch (err) {
      // Its code file was renamed by a newer deploy: this tab is out of date
      if (!quiet) notify("The site was just updated. Please reload the page, then try again.", "error");
      throw err;
    }
  }
  return storageInstance;
};

// Load storage's code soon after the page opens (when the browser is idle).
// Once loaded it stays in memory, so photo uploads keep working in a tab that
// stays open across a deploy (when the old code files no longer exist).
if (typeof window !== "undefined") {
  const warm = () => getStorage({ quiet: true }).catch(() => {});
  if ("requestIdleCallback" in window) requestIdleCallback(warm, { timeout: 8000 });
  else setTimeout(warm, 4000);
}
