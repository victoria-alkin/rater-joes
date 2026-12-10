import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Send } from "lucide-react";
import { notify } from "./feedback";
import Navbar from "./Navbar";
import Footer from "./Footer";
import emailjs from "emailjs-com";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { useAuth } from "./AuthContext";
import { Field } from "./FormBits";

export default function Contact() {
  const [formData, setFormData] = useState({
    from_name: "",
    from_email: "",
    message: "",
  });
  // After sending: who it was from, for the "Message sent" screen
  const [sent, setSent] = useState(null);
  const [sending, setSending] = useState(false);
  const { user, userProfile } = useAuth();

  // Signed in: fill in their name and email (they can still change them)
  useEffect(() => {
    if (!user) return;
    setFormData((f) => ({
      ...f,
      from_name: f.from_name || userProfile?.nickname || "",
      from_email: f.from_email || user.email || "",
    }));
  }, [user, userProfile]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // Each message is emailed (EmailJS) AND saved to Firestore (contact_messages),
  // shown on the admin Messages page. If the email service breaks (Dec 2026: the
  // Gmail connection expired and messages were lost), the saved copy remains.
  const sendEmail = async (e) => {
    e.preventDefault();
    if (sending) return;
    setSending(true);

    let emailed = false;
    try {
      await emailjs.send("service_o8x38r8", "template_5wtlrhp", formData, "3QC0yQNnVZWurgB7h");
      emailed = true;
    } catch (err) {
      console.error("Failed to send email:", err);
    }

    let saved = false;
    try {
      await addDoc(collection(db, "contact_messages"), {
        name: formData.from_name.trim().slice(0, 200),
        email: formData.from_email.trim().slice(0, 200),
        message: formData.message.trim().slice(0, 5000),
        createdAt: serverTimestamp(),
        emailed,
        read: false,
        userId: user?.uid || null,
      });
      saved = true;
    } catch (err) {
      console.error("Failed to save message:", err);
    }

    setSending(false);
    if (emailed || saved) {
      setSent({ name: formData.from_name.trim(), email: formData.from_email.trim() });
      setFormData((f) => ({ ...f, message: "" }));
      window.scrollTo({ top: 0, behavior: "instant" });
    } else {
      notify("Something went wrong. Try again later.", "error");
    }
  };

  return (
    <div className="page">
      <Navbar />

      <main className="flex-grow w-full max-w-2xl mx-auto px-4 py-6 sm:py-10">
        <h1 className="page-title">Contact us</h1>
        <p className="text-ink-muted mt-1 mb-5">
          Have a question, a suggestion, or just want to say hi? We'd love to hear from you.
        </p>

        {sent ? (
          <div className="card p-8 sm:p-10 text-center" role="status">
            <span className="mx-auto mb-4 w-14 h-14 rounded-full bg-green-100 text-green-700 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </span>
            <h2 className="font-display text-2xl font-semibold text-ink">Message sent!</h2>
            <p className="text-ink-muted mt-2">
              Thanks{sent.name ? `, ${sent.name}` : ""}. We'll get back to you
              {sent.email ? (
                <>
                  {" "}at <span className="font-medium text-ink">{sent.email}</span>
                </>
              ) : null}
              .
            </p>
            <div className="mt-6 flex flex-col sm:flex-row gap-2 justify-center">
              <button onClick={() => setSent(null)} className="btn-primary h-11 px-5">
                <Send className="w-4 h-4" /> Send another message
              </button>
              <Link to="/" className="btn-secondary h-11 px-5">
                Back to home
              </Link>
            </div>
          </div>
        ) : (
        <form onSubmit={sendEmail} className="card p-5 sm:p-6 space-y-4">
            <Field label="Your name" htmlFor="contact-name">
              <input
                id="contact-name"
                type="text"
                name="from_name"
                autoComplete="name"
                value={formData.from_name}
                onChange={handleChange}
                className="input"
                required
              />
            </Field>
            <Field label="Your email" htmlFor="contact-email">
              <input
                id="contact-email"
                type="email"
                name="from_email"
                autoComplete="email"
                value={formData.from_email}
                onChange={handleChange}
                className="input"
                required
              />
            </Field>
            <Field label="Message" htmlFor="contact-message">
              <textarea
                id="contact-message"
                name="message"
                rows="5"
                maxLength={5000}
                value={formData.message}
                onChange={handleChange}
                className="input h-auto py-3 min-h-[140px] resize-y"
                required
              ></textarea>
            </Field>
            <button className="btn-primary h-12 w-full sm:w-auto sm:px-8" disabled={sending}>
              <Send className="w-4 h-4" /> {sending ? "Sending…" : "Send message"}
            </button>
          </form>
        )}
      </main>

      <Footer />
    </div>
  );
}