import { createContext, useContext, useEffect, useState } from "react";
import { auth, db } from "./firebase";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
} from "firebase/auth";
import { getDoc, doc } from "firebase/firestore";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [authReady, setAuthReady] = useState(false); // true once Firebase reports the initial auth state

  useEffect(() => {
    return onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const snap = await getDoc(doc(db, "users", firebaseUser.uid));
          const data = snap.exists() ? snap.data() : {};
          setUserProfile({
            nickname: data.nickname || null,
            isAdmin: data.isAdmin === true,
          });
        } catch {
          setUserProfile({ nickname: null, isAdmin: false });
        }
      } else {
        setUserProfile(null);
      }
      setAuthReady(true);
    });
  }, []);

  const login = (email, password) => signInWithEmailAndPassword(auth, email, password);
  const signup = (email, password) => createUserWithEmailAndPassword(auth, email, password);
  const logout = () => signOut(auth);
  // After the email action, Firebase's page shows a "Continue" button back to
  // our sign-in page. (The domain must be in Firebase Auth's authorized domains.)
  const continueTo = (path) => ({ url: `https://rater-joes.com${path}` });
  const resetPassword = (email) =>
    sendPasswordResetEmail(auth, email, continueTo(`/login?email=${encodeURIComponent(email)}`));
  const sendVerificationEmail = () => sendEmailVerification(auth.currentUser, continueTo("/"));

  return (
    <AuthContext.Provider value={{ user, userProfile, authReady, login, signup, logout, resetPassword, sendVerificationEmail }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}