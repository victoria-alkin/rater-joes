// Admin: messages sent through the Contact form (Firestore contact_messages).
// Every message is saved here as well as emailed, so none are lost if the
// email service stops working.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, deleteDoc, doc, getDoc, onSnapshot, orderBy, query, updateDoc } from "firebase/firestore";
import { Mail, MailOpen, Reply, Trash2, AlertTriangle } from "lucide-react";
import { db } from "./firebase";
import { useAuth } from "./AuthContext";
import { notify, confirmDialog } from "./feedback";
import Navbar from "./Navbar";
import Footer from "./Footer";
import EmptyIcon from "./EmptyIcon";

function when(ts) {
  const d = ts?.toDate ? ts.toDate() : null;
  return d ? d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "";
}

export default function AdminMessages() {
  const { user, authReady } = useAuth();
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState(null);
  const [messages, setMessages] = useState(null);
  const [filter, setFilter] = useState("all"); // all | unread

  useEffect(() => {
    if (!authReady) return;
    if (!user) return setIsAdmin(false);
    getDoc(doc(db, "users", user.uid))
      .then((s) => setIsAdmin(s.exists() && s.data().isAdmin === true))
      .catch(() => setIsAdmin(false));
  }, [user, authReady]);

  useEffect(() => {
    if (isAdmin === false) navigate("/");
  }, [isAdmin, navigate]);

  useEffect(() => {
    if (!isAdmin) return;
    const q = query(collection(db, "contact_messages"), orderBy("createdAt", "desc"));
    return onSnapshot(
      q,
      (snap) => setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => {
        console.error("Failed to load messages:", err);
        notify("Couldn't load messages.", "error");
        setMessages([]);
      }
    );
  }, [isAdmin]);

  const setRead = (m, read) =>
    updateDoc(doc(db, "contact_messages", m.id), { read }).catch(() => notify("Sorry, that didn't work.", "error"));

  const remove = async (m) => {
    if (!(await confirmDialog("Delete this message?", { detail: "This can't be undone." }))) return;
    try {
      await deleteDoc(doc(db, "contact_messages", m.id));
      notify("Message deleted.");
    } catch {
      notify("Sorry, that didn't work.", "error");
    }
  };

  const unread = (messages || []).filter((m) => !m.read).length;
  const shown = (messages || []).filter((m) => filter === "all" || !m.read);

  return (
    <div className="page">
      <Navbar />
      <main className="flex-grow w-full max-w-3xl mx-auto px-4 py-8">
        <h1 className="page-title">Messages</h1>
        <p className="text-ink-muted mt-1">Everything sent through the Contact form, newest first.</p>

        {messages !== null && messages.length > 0 && (
          <div className="inline-flex p-1 rounded-full bg-cream-100 mt-5" role="tablist">
            {[
              { id: "all", label: `All ${messages.length}` },
              { id: "unread", label: `Unread ${unread}` },
            ].map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={filter === t.id}
                onClick={() => setFilter(t.id)}
                className={`h-8 px-3.5 rounded-full text-sm font-semibold transition ${
                  filter === t.id ? "bg-white text-ink shadow-sm" : "text-ink-muted hover:text-ink"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {messages === null ? (
          <div className="py-16 flex justify-center" role="status" aria-label="Loading">
            <div className="w-8 h-8 rounded-full border-[3px] border-brand-100 border-t-brand-800 animate-spin" />
          </div>
        ) : shown.length === 0 ? (
          <div className="card p-8 text-center mt-6">
            <EmptyIcon icon={Mail} />
            <p className="text-ink-muted">{messages.length ? "No unread messages." : "No messages yet."}</p>
          </div>
        ) : (
          <ul className="mt-5 space-y-3">
            {shown.map((m) => (
              <li key={m.id} className={`card p-4 sm:p-5 ${m.read ? "" : "border-brand-200 bg-brand-50/30"}`}>
                <div className="flex items-start gap-3">
                  <span
                    className={`w-2.5 h-2.5 rounded-full mt-2 shrink-0 ${m.read ? "bg-transparent" : "bg-brand-600"}`}
                    aria-label={m.read ? undefined : "Unread"}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className={`truncate ${m.read ? "font-medium" : "font-semibold"}`}>{m.name || "(no name)"}</span>
                      <a href={`mailto:${m.email}`} className="text-sm text-brand-800 hover:underline truncate">
                        {m.email}
                      </a>
                    </div>
                    <div className="text-xs text-ink-faint mt-0.5">{when(m.createdAt)}</div>
                    <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-line break-words">{m.message}</p>
                    {m.emailed === false && (
                      <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> The email copy failed to send; this is the only copy.
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2 mt-3">
                      <a
                        href={`mailto:${m.email}?subject=${encodeURIComponent("Re: your message to Rater Joe's")}`}
                        onClick={() => !m.read && setRead(m, true)}
                        className="btn-primary h-9"
                      >
                        <Reply className="w-4 h-4" /> Reply
                      </a>
                      <button onClick={() => setRead(m, !m.read)} className="btn-secondary h-9">
                        {m.read ? <Mail className="w-4 h-4" /> : <MailOpen className="w-4 h-4" />}
                        {m.read ? "Mark unread" : "Mark read"}
                      </button>
                      <button onClick={() => remove(m)} className="btn h-9 ml-auto text-red-700 hover:bg-red-50">
                        <Trash2 className="w-4 h-4" /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
      <Footer />
    </div>
  );
}
