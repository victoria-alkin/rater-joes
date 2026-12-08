import { useState } from "react";
import { useAuth } from "./AuthContext";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { setDoc, doc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "./firebase";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { Eye, EyeOff } from "lucide-react";
import { returnPath } from "./returnTo";

// Function to convert Firebase error codes to user-friendly messages
const getErrorMessage = (errorCode) => {
  switch (errorCode) {
    case 'auth/user-not-found':
      return 'No account found with this email address. Please check your email or sign up for a new account.';
    case 'auth/wrong-password':
      return 'Incorrect password. Please try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please log in instead.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please try again later.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection and try again.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    case 'auth/invalid-credential':
      return 'Invalid email or password. Please try again.';
    case 'auth/operation-not-allowed':
      return 'This operation is not allowed. Please contact support.';
    case 'auth/requires-recent-login':
      return 'For security reasons, please log in again.';
    default:
      return 'An error occurred. Please try again.';
  }
};

export default function AuthForm() {
  const { user, login, signup, logout, resetPassword, sendVerificationEmail } = useAuth();
  // /login?email=…&mode=reset (used by the links on /auth/action);
  // /login?mode=signup opens the sign-up form (home page "Sign up" links)
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState(() => {
    const m = searchParams.get("mode");
    return m === "reset" || m === "signup" ? m : "login";
  });
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  const [nickname, setNickname] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    try {
      if (mode === "login") {
        await login(email, password);
      } else if (mode === "signup") {
        await signup(email, password);

        // ✅ Save nickname to Firestore under /users/{uid}
        const currentUser = auth.currentUser;
        await setDoc(doc(db, "users", currentUser.uid), {
          email,
          nickname: nickname || null,
          createdAt: serverTimestamp(),
        });

        // Send verification email in the background
        sendVerificationEmail();
        setEmail("");
        setPassword("");
        setNickname("");
        navigate(returnPath("/"), { replace: true });
        return;
      } else if (mode === "reset") {
        await resetPassword(email);
        setSuccess("Password reset email sent! Check your inbox.");
        setEmail("");
        return;
      }

      setEmail("");
      setPassword("");
      setNickname("");
      navigate(returnPath("/"), { replace: true });
    } catch (err) {
      // Debug log to help diagnose error codes
      console.log('Firebase error:', err.code, err.message);
      let userFriendlyMessage = getErrorMessage(err.code);
      // Fallback if the error code is not recognized
      if (!userFriendlyMessage || userFriendlyMessage === 'An error occurred. Please try again.') {
        if (err.message && err.message.includes('email-already-in-use')) {
          userFriendlyMessage = 'An account with this email already exists. Please log in instead.';
        } else {
          userFriendlyMessage = 'An error occurred. Please try again.';
        }
      }
      setError(userFriendlyMessage);
    }
  };

  const handleModeChange = (newMode) => {
    setMode(newMode);
    setError(null);
    setSuccess(null);
    setIsVerifying(false);
    setShowPassword(false);
    setEmail("");
    setPassword("");
    setNickname("");
  };

  const handleResendVerification = async () => {
    try {
      await sendVerificationEmail();
      setSuccess("Verification email sent again! Check your inbox.");
    } catch (err) {
      const userFriendlyMessage = getErrorMessage(err.code);
      setError(userFriendlyMessage);
    }
  };

  return (
    <div className="page">
      <Navbar />

      <main className="flex-grow">
        <div className="card p-5 sm:p-7 max-w-sm mx-4 sm:mx-auto mt-8 sm:mt-14">
          {user && user.emailVerified ? (
            <div className="text-center">
              <p className="mb-4">Welcome, {user.email}</p>
              <button
                onClick={logout}
                className="btn-secondary text-brand-700"
              >
                Log out
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="font-display text-2xl font-semibold text-center">
                {mode === "login" ? "Welcome back" : mode === "signup" ? "Create your account" : "Reset your password"}
              </h2>
              <p className="-mt-2 text-sm text-ink-muted text-center">
                {mode === "login"
                  ? "Log in to review products, save favorites, and join the chat."
                  : mode === "signup"
                  ? "It's free. Rate products, share recipes, and save your favorites."
                  : "We'll email you a link to set a new password."}
              </p>

              {error && <p className="rounded-xl bg-red-50 border border-red-100 px-3 py-2 text-red-700 text-sm">{error}</p>}
              {success && <p className="rounded-xl bg-green-50 border border-green-100 px-3 py-2 text-green-800 text-sm">{success}</p>}

              <input
                type="email"
                placeholder="Email"
                className="field"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              {mode !== "reset" && (
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Password"
                    className="field pr-10"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-ink-faint hover:text-ink" aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
                  </button>
                </div>
              )}

              {mode === "signup" && (
                <input
                  type="text"
                  placeholder="Nickname / Username"
                  className="field"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  required
                />
              )}

              <button className="btn-primary w-full h-11">
                {mode === "login" ? "Log in" : mode === "signup" ? "Create account" : "Send reset email"}
              </button>

              {mode === "login" && (
                <p className="text-sm text-center">
                  <button
                    type="button"
                    className="font-semibold text-brand-800 hover:underline"
                    onClick={() => handleModeChange("reset")}
                  >
                    Forgot password?
                  </button>
                </p>
              )}

              <p className="text-sm text-center">
                {mode === "login" ? (
                  <>
                    New here?{" "}
                    <button
                      type="button"
                      className="font-semibold text-brand-800 hover:underline"
                      onClick={() => handleModeChange("signup")}
                    >
                      Sign up
                    </button>
                  </>
                ) : mode === "signup" ? (
                  <>
                    Already have an account?{" "}
                    <button
                      type="button"
                      className="font-semibold text-brand-800 hover:underline"
                      onClick={() => handleModeChange("login")}
                    >
                      Log in
                    </button>
                  </>
                ) : (
                  <>
                    Remember your password?{" "}
                    <button
                      type="button"
                      className="font-semibold text-brand-800 hover:underline"
                      onClick={() => handleModeChange("login")}
                    >
                      Log in
                    </button>
                  </>
                )}
              </p>

              {mode === "signup" && (
                <p className="text-sm text-center mt-2">
                  <button
                    type="button"
                    className="font-semibold text-brand-800 hover:underline"
                    onClick={() => handleModeChange("reset")}
                  >
                    Forgot password?
                  </button>
                </p>
              )}
            </form>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
