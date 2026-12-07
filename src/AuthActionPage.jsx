// Handles the links in Firebase's account emails on our own domain, instead of
// Firebase's hosted page at rater-joes.firebaseapp.com/__/auth/action.
// Firebase is pointed here via the email templates' action URL
// (https://rater-joes.com/auth/action). Links look like:
//   /auth/action?mode=resetPassword&oobCode=...
//   /auth/action?mode=verifyEmail&oobCode=...
//   /auth/action?mode=recoverEmail&oobCode=...
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  verifyPasswordResetCode,
  confirmPasswordReset,
  applyActionCode,
  checkActionCode,
} from "firebase/auth";
import { CheckCircle2, AlertCircle, Eye, EyeOff, KeyRound } from "lucide-react";
import { auth } from "./firebase";
import Navbar from "./Navbar";
import Footer from "./Footer";

const MIN_PASSWORD = 6;

function errorText(code) {
  switch (code) {
    case "auth/expired-action-code":
      return "This link has expired. Links work for a limited time, so please request a new one.";
    case "auth/invalid-action-code":
      return "This link is invalid or has already been used. Please request a new one.";
    case "auth/user-disabled":
      return "This account has been disabled.";
    case "auth/user-not-found":
      return "We couldn't find this account. It may have been deleted.";
    case "auth/weak-password":
      return `Please choose a stronger password (at least ${MIN_PASSWORD} characters).`;
    case "auth/network-request-failed":
      return "Network error. Please check your connection and try again.";
    default:
      return "Something went wrong. Please try again.";
  }
}

function Shell({ children }) {
  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow">
        <div className="card p-6 sm:p-8 max-w-sm mx-4 sm:mx-auto mt-8 sm:mt-14">{children}</div>
      </main>
      <Footer />
    </div>
  );
}

function Status({ icon: Icon, tone, title, children }) {
  const tones = {
    ok: "bg-green-50 text-green-700",
    err: "bg-red-50 text-red-700",
    info: "bg-brand-50 text-brand-800",
  };
  return (
    <div className="text-center">
      <span className={`mx-auto mb-3 w-12 h-12 rounded-full flex items-center justify-center ${tones[tone]}`}>
        <Icon className="w-7 h-7" />
      </span>
      <h1 className="font-display text-2xl font-semibold mb-2">{title}</h1>
      {children}
    </div>
  );
}

function Spinner() {
  return (
    <div className="py-10 flex justify-center" role="status" aria-label="Loading">
      <div className="w-8 h-8 rounded-full border-[3px] border-brand-100 border-t-brand-800 animate-spin" />
    </div>
  );
}

const signInLink = (email) => `/login${email ? `?email=${encodeURIComponent(email)}` : ""}`;
const resetLink = (email) => `/login?mode=reset${email ? `&email=${encodeURIComponent(email)}` : ""}`;

// ── Reset password ──
function ResetPassword({ code }) {
  const [stage, setStage] = useState("checking"); // checking | form | done | error
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    verifyPasswordResetCode(auth, code)
      .then((e) => {
        setEmail(e);
        setStage("form");
      })
      .catch((err) => {
        setError(errorText(err.code));
        setStage("error");
      });
  }, [code]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < MIN_PASSWORD) return setError(`Your password needs at least ${MIN_PASSWORD} characters.`);
    if (password !== confirm) return setError("The two passwords don't match.");
    setSaving(true);
    try {
      await confirmPasswordReset(auth, code, password);
      setStage("done");
    } catch (err) {
      setError(errorText(err.code));
      if (["auth/expired-action-code", "auth/invalid-action-code"].includes(err.code)) setStage("error");
    } finally {
      setSaving(false);
    }
  };

  if (stage === "checking") return <Spinner />;

  if (stage === "error") {
    return (
      <Status icon={AlertCircle} tone="err" title="Link not working">
        <p className="text-ink-muted mb-6">{error}</p>
        <Link to={resetLink(email)} className="btn-primary w-full h-11">Send a new reset link</Link>
      </Status>
    );
  }

  if (stage === "done") {
    return (
      <Status icon={CheckCircle2} tone="ok" title="Password changed">
        <p className="text-ink-muted mb-6">You can now sign in with your new password.</p>
        <Link to={signInLink(email)} className="btn-primary w-full h-11">Sign in</Link>
      </Status>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="text-center">
        <span className="mx-auto mb-3 w-12 h-12 rounded-full flex items-center justify-center bg-brand-50 text-brand-800">
          <KeyRound className="w-6 h-6" />
        </span>
        <h1 className="font-display text-2xl font-semibold">Choose a new password</h1>
        <p className="text-sm text-ink-muted mt-1 break-all">for {email}</p>
      </div>

      {error && <p className="rounded-xl bg-red-50 border border-red-100 px-3 py-2 text-red-700 text-sm" role="alert">{error}</p>}

      {/* Hidden username field so password managers save the new password to the right account */}
      <input type="email" autoComplete="username" value={email} readOnly hidden />

      <div className="relative">
        <input
          type={show ? "text" : "password"}
          placeholder="New password"
          autoComplete="new-password"
          className="field pr-10"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
          aria-label="New password"
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-ink-faint hover:text-ink"
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
        </button>
      </div>
      <input
        type={show ? "text" : "password"}
        placeholder="Confirm new password"
        autoComplete="new-password"
        className="field"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        aria-label="Confirm new password"
      />
      <p className="text-xs text-ink-faint -mt-2">At least {MIN_PASSWORD} characters.</p>

      <button type="submit" disabled={saving} className="btn-primary w-full h-11">
        {saving ? "Saving…" : "Save new password"}
      </button>
    </form>
  );
}

// ── Verify email ──
function VerifyEmail({ code }) {
  const [stage, setStage] = useState("checking");
  const [error, setError] = useState("");

  useEffect(() => {
    applyActionCode(auth, code)
      .then(async () => {
        // If they're signed in on this device, refresh so the app sees the change
        await auth.currentUser?.reload().catch(() => {});
        setStage("done");
      })
      .catch((err) => {
        setError(errorText(err.code));
        setStage("error");
      });
  }, [code]);

  if (stage === "checking") return <Spinner />;
  if (stage === "error") {
    return (
      <Status icon={AlertCircle} tone="err" title="Couldn't verify email">
        <p className="text-ink-muted mb-6">{error} You can ask for a new verification email from the login page.</p>
        <Link to="/login" className="btn-primary w-full h-11">Go to sign in</Link>
      </Status>
    );
  }
  return (
    <Status icon={CheckCircle2} tone="ok" title="Email verified">
      <p className="text-ink-muted mb-6">Thanks! Your email address is confirmed.</p>
      {auth.currentUser ? (
        <Link to="/" className="btn-primary w-full h-11">Continue to Rater Joe's</Link>
      ) : (
        <Link to="/login" className="btn-primary w-full h-11">Sign in</Link>
      )}
    </Status>
  );
}

// ── Undo an email change ──
function RecoverEmail({ code }) {
  const [stage, setStage] = useState("checking");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    checkActionCode(auth, code)
      .then((info) => {
        setEmail(info.data.email || "");
        return applyActionCode(auth, code);
      })
      .then(() => setStage("done"))
      .catch((err) => {
        setError(errorText(err.code));
        setStage("error");
      });
  }, [code]);

  if (stage === "checking") return <Spinner />;
  if (stage === "error") {
    return (
      <Status icon={AlertCircle} tone="err" title="Couldn't restore email">
        <p className="text-ink-muted mb-6">{error}</p>
        <Link to="/contact" className="btn-primary w-full h-11">Contact us</Link>
      </Status>
    );
  }
  return (
    <Status icon={CheckCircle2} tone="ok" title="Email restored">
      <p className="text-ink-muted mb-6">
        Your sign-in email is back to <strong className="break-all">{email}</strong>. If you didn't request the
        change, we recommend resetting your password too.
      </p>
      <div className="space-y-2">
        <Link to={resetLink(email)} className="btn-primary w-full h-11">Reset password</Link>
        <Link to={signInLink(email)} className="btn-secondary w-full h-11">Sign in</Link>
      </div>
    </Status>
  );
}

export default function AuthActionPage() {
  const [params] = useSearchParams();
  const mode = params.get("mode");
  const code = params.get("oobCode");

  let content;
  if (!code) {
    content = (
      <Status icon={AlertCircle} tone="err" title="Link not working">
        <p className="text-ink-muted mb-6">This link is incomplete. Please open it straight from the email, or request a new one.</p>
        <Link to="/login" className="btn-primary w-full h-11">Go to sign in</Link>
      </Status>
    );
  } else if (mode === "resetPassword") content = <ResetPassword code={code} />;
  else if (mode === "verifyEmail") content = <VerifyEmail code={code} />;
  else if (mode === "recoverEmail") content = <RecoverEmail code={code} />;
  else {
    content = (
      <Status icon={AlertCircle} tone="err" title="Link not recognized">
        <p className="text-ink-muted mb-6">We couldn't tell what this link is for.</p>
        <Link to="/login" className="btn-primary w-full h-11">Go to sign in</Link>
      </Status>
    );
  }
  return <Shell>{content}</Shell>;
}
