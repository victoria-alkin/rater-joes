import { useEffect, useState } from "react";
import { notify, confirmDialog } from "./feedback";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
  getDocs,
  getDoc,
  serverTimestamp
} from "firebase/firestore";
import { db } from "./firebase";
import { useAuth } from "./AuthContext";
import { useNavigate } from "react-router-dom";
import { softReject, purgeExpiredOnce } from "./adminTrash";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { productCategories } from "./categories";

export default function PendingProducts() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [newProducts, setNewProducts] = useState([]);
  const [editProposals, setEditProposals] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckComplete, setAdminCheckComplete] = useState(false);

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
    const q = query(collection(db, "products"), where("approved", "==", false));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data(), type: "new" })).filter((x) => !x.rejected);
      setNewProducts(list);
    });
    return () => unsubscribe();
  }, [user, isAdmin]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    const q = query(collection(db, "product_edits"), where("approved", "==", false));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs
        .map((doc) => ({ id: doc.id, ...doc.data(), type: "edit" }))
        .filter((x) => !x.rejected)
        // Oldest first, so several edits of one product read in the order they were made
        .sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
      setEditProposals(list);
    });
    return () => unsubscribe();
  }, [user, isAdmin]);

  // When one product has several edits, applying an older one after a newer
  // one replaces the newer changes (including photos). Dec 2026: the
  // Gingerbread House Kit lost its photos this way. Ask before doing that.
  const newerAppliedEdit = async (edit) => {
    const snap = await getDocs(query(collection(db, "product_edits"), where("productId", "==", edit.productId)));
    const mine = edit.createdAt?.seconds || 0;
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .find((e) => e.id !== edit.id && e.approved === true && !e.rejected && (e.createdAt?.seconds || 0) > mine);
  };

  const approveEdit = async (edit) => {
    const newer = await newerAppliedEdit(edit).catch(() => null);
    if (
      newer &&
      !(await confirmDialog("Apply this older edit?", {
        detail: `A newer edit of "${edit.name}" (submitted ${newer.createdAt?.toDate?.().toLocaleString() || "later"}) was already applied. Applying this older one will replace it, including its photos. You probably want "Discard" instead.`,
      }))
    )
      return;

    const refToProduct = doc(db, "products", edit.productId);
    const existingSnap = await getDoc(refToProduct);
  
    if (!existingSnap.exists()) {
      notify("The original product no longer exists.");
      return;
    }
  
    try {
      const existing = existingSnap.data();

      // Only use edit.images/thumbnailUrls if they are defined, otherwise preserve existing
      const images = Array.isArray(edit.images) ? edit.images : existing.images || [];
      const thumbnailUrls = Array.isArray(edit.thumbnailUrls) ? edit.thumbnailUrls : existing.thumbnailUrls || [];

      const updatePayload = {
        name: edit.name ?? existing.name ?? "",
        category: edit.category ?? existing.category ?? "",
        // Edits made before multi-category support have no list: keep the
        // product's current extra categories alongside the (new) main one
        categories: Array.isArray(edit.categories)
          ? edit.categories
          : productCategories({ ...existing, category: edit.category ?? existing.category }),
        image: edit.image ?? existing.image ?? "",
        images,
        description: edit.description ?? existing.description ?? "",
        seasonal: edit.seasonal ?? existing.seasonal ?? false,
        season: edit.season ?? existing.season ?? null,
        thumbnailUrls,
        newUntil: edit.newUntil ?? existing.newUntil ?? null,
        createdAt: existing.createdAt ?? null,
        addedBy: existing.addedBy ?? null,
        approved: true
      };
      await updateDoc(refToProduct, updatePayload);

      await updateDoc(doc(db, "product_edits", edit.id), { approved: true, appliedAt: serverTimestamp() });

      notify("Edit applied!");
      setEditProposals((prev) => prev.filter((e) => e.id !== edit.id));
    } catch (err) {
      console.error("❌ Failed to apply edit:", err);
      notify("Failed to apply edit.");
    }
  };  

  // Not deleted: moved to Recently deleted (/admin/deleted) for 30 days
  const rejectEdit = async (id) => {
    try {
      await softReject(doc(db, "product_edits", id));
      notify("Moved to Recently deleted. You can restore it for 30 days.");
    } catch (err) {
      console.error("Failed to discard edit:", err);
      notify("Failed to discard edit.");
    }
  };

  const approveProduct = async (id) => {
    await updateDoc(doc(db, "products", id), { approved: true });
  };

  const rejectProduct = async (id) => {
    try {
      await softReject(doc(db, "products", id));
      notify("Moved to Recently deleted. You can restore it for 30 days.");
    } catch (err) {
      console.error("Failed to delete product:", err);
      notify("Failed to delete product.");
    }
  };

  if (!user || !isAdmin) {
    return <p className="text-center mt-10 text-red-600">Access denied</p>;
  }

  return (
    <div className="page">
      <Navbar />

      <main className="flex-grow max-w-4xl mx-auto px-4 py-10">
        <h1 className="text-3xl font-bold mb-6">Pending Product Submissions</h1>

        {newProducts.length > 0 && (
          <section className="mb-10">
            <h2 className="text-xl font-semibold mb-4">New Products</h2>
            <div className="space-y-6">
              {newProducts.map((item) => (
                <div
                  key={item.id}
                  className="border rounded-lg p-4 bg-white shadow space-y-2"
                >
                  <h2 className="text-xl font-semibold">{item.name}</h2>
                  <p className="text-sm text-gray-500">{productCategories(item).join(" · ")}</p>
                  {item.seasonal && item.season && (
                    <p className="text-sm italic text-green-700">
                      Seasonal: {item.season}
                    </p>
                  )}
                  <p className="text-sm">{item.description}</p>

                  {/* ✅ Show multiple images if available */}
                  {item.images?.length > 0 ? (
                    <div className="flex gap-2 overflow-x-auto pt-2">
                      {item.images.map((url, index) => (
                        <img
                          key={index}
                          src={url}
                          alt={`${item.name} ${index + 1}`}
                          className="w-40 h-32 object-cover rounded"
                        />
                      ))}
                    </div>
                  ) : item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-40 object-cover rounded"
                    />
                  ) : null}

                  <div className="flex gap-3 pt-2">
                    <button
                      onClick={() => approveProduct(item.id)}
                      className="btn-primary"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => rejectProduct(item.id)}
                      className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {editProposals.length > 0 && (
          <section>
            <h2 className="text-xl font-semibold mb-4">Proposed Edits</h2>
            <div className="space-y-6">
              {editProposals.map((item) => (
                <div
                  key={item.id}
                  className="border rounded-lg p-4 bg-white shadow space-y-2"
                >
                  <h2 className="text-xl font-semibold">{item.name}</h2>
                  <p className="text-sm text-gray-500">{productCategories(item).join(" · ")}</p>
                  {(() => {
                    const same = editProposals.filter((e) => e.productId === item.productId);
                    if (same.length < 2) return null;
                    const n = same.indexOf(item) + 1;
                    return (
                      <p className="text-sm rounded-lg bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2">
                        This product has {same.length} pending edits; this is edit {n} of {same.length}
                        {n < same.length ? " (older)" : " (newest)"}. Approving one replaces the product's details
                        and photos, so approve only the version you want and discard the rest.
                      </p>
                    );
                  })()}
                  {item.seasonal && item.season && (
                    <p className="text-sm italic text-green-700">
                      Seasonal: {item.season}
                    </p>
                  )}
                  <p className="text-sm">{item.description}</p>

                  {/* ✅ Show multiple images if available */}
                  {item.images?.length > 0 ? (
                    <div className="flex gap-2 overflow-x-auto pt-2">
                      {item.images.map((url, index) => (
                        <img
                          key={index}
                          src={url}
                          alt={`${item.name} ${index + 1}`}
                          className="w-40 h-32 object-cover rounded"
                        />
                      ))}
                    </div>
                  ) : item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-40 object-cover rounded"
                    />
                  ) : null}

                  <div className="flex gap-3 pt-2">
                    <button
                      onClick={() => approveEdit(item)}
                      className="btn-primary"
                    >
                      Apply Edit
                    </button>
                    <button
                      onClick={() => rejectEdit(item.id)}
                      className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
                    >
                      Discard
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
