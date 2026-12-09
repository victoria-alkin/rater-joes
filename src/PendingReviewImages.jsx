import { useEffect, useState } from "react";
import { notify } from "./feedback";
import {
  collectionGroup,
  updateDoc,
  getDocs,
  doc,
  getDoc,
  collection,
} from "firebase/firestore";
import { db } from "./firebase";
import { useAuth } from "./AuthContext";
import { useNavigate } from "react-router-dom";
import { softReject, purgeExpiredOnce } from "./adminTrash";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { Inbox } from "lucide-react";
import EmptyIcon from "./EmptyIcon";

export default function PendingReviewImages() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [pendingImages, setPendingImages] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckComplete, setAdminCheckComplete] = useState(false);

  // ✅ Separate admin redirect logic
  useEffect(() => {
    if (adminCheckComplete && (!user || !isAdmin)) {
      navigate("/");
    }
  }, [user, isAdmin, adminCheckComplete, navigate]);

  useEffect(() => {
    const checkAdminStatus = async () => {
      if (!user) return;
      const userDoc = await getDoc(doc(db, "users", user.uid));
      setIsAdmin(userDoc.exists() && userDoc.data().isAdmin === true);
      setAdminCheckComplete(true);
    };
    checkAdminStatus();
  }, [user]);

  useEffect(() => {
    if (isAdmin) purgeExpiredOnce();
  }, [isAdmin]);

  useEffect(() => {
    if (!user || !isAdmin) return;

    const fetchPendingImages = async () => {
      const snapshot = await getDocs(
        collectionGroup(db, "images") // 🔍 get all /reviews/{reviewId}/images
      );

      const images = [];

      for (const docSnap of snapshot.docs) {
        const data = docSnap.data();
        if (!data.approved && !data.rejected) {
          const path = docSnap.ref.path; // reviews/{reviewId}/images/{imageId}
          const [_, reviewId] = path.split("/");

          const reviewSnap = await getDoc(doc(db, "reviews", reviewId));
          const review = reviewSnap.exists() ? reviewSnap.data() : null;

          images.push({
            id: docSnap.id,
            ref: docSnap.ref,
            url: data.url,
            reviewId,
            reviewText: review?.text || "",
            reviewBy: review?.nickname || review?.userEmail || "Anonymous",
          });
        }
      }

      setPendingImages(images);
    };

    fetchPendingImages();
  }, [user, isAdmin]);

  const approveImage = async (ref) => {
    await updateDoc(ref, { approved: true });
    setPendingImages((prev) => prev.filter((img) => img.ref.id !== ref.id));
  };

  // Not deleted: moved to Recently deleted (/admin/deleted) for 30 days
  const deleteImage = async (ref) => {
    try {
      await softReject(ref);
      setPendingImages((prev) => prev.filter((img) => img.ref.id !== ref.id));
      notify("Moved to Recently deleted. You can restore it for 30 days.");
    } catch (err) {
      console.error("Failed to delete image:", err);
      notify("Failed to delete image.");
    }
  };

  if (!adminCheckComplete) {
    return <p className="text-center mt-10 text-gray-500">Checking admin status...</p>;
  }

  return (
    <div className="page">
      <Navbar />

      <main className="flex-grow w-full max-w-3xl mx-auto px-4 py-6 sm:py-10">
        <h1 className="page-title">Pending review photos</h1>
        <p className="text-ink-muted mt-1 mb-6">Photos people added to their reviews, waiting for your review.</p>

        {pendingImages.length === 0 ? (
          <div className="card p-8 text-center mt-6">
            <EmptyIcon icon={Inbox} />
            <p className="text-ink-muted">All caught up. No photos are waiting for review.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-6">
            {pendingImages.map((img) => (
              <div key={img.id} className="bg-white p-4 rounded shadow border space-y-2">
                <img
                  src={img.url}
                  alt="Pending review image"
                  className="w-full h-48 object-cover rounded"
                />
                <p className="text-sm text-gray-700">{img.reviewText}</p>
                <p className="text-xs italic text-gray-500">by {img.reviewBy}</p>
                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => approveImage(img.ref)}
                    className="px-4 py-1 text-sm bg-green-600 text-white rounded hover:bg-green-700"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => deleteImage(img.ref)}
                    className="px-4 py-1 text-sm bg-red-600 text-white rounded hover:bg-red-700"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
