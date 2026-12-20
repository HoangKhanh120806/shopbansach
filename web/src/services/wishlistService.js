import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';

function getWishlistCollection() {
  const uid = auth.currentUser?.uid;
  if (!uid) return null;
  return collection(db, 'users', uid, 'wishlist');
}

export const wishlistService = {
  async toggleWishlist(bookId) {
    const col = getWishlistCollection();
    if (!col) throw new Error('Vui lòng đăng nhập');
    const docRef = doc(col, bookId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await deleteDoc(docRef);
      return false;
    } else {
      await setDoc(docRef, { bookId, addedAt: Date.now() });
      return true;
    }
  },

  async isBookWishlisted(bookId) {
    try {
      const col = getWishlistCollection();
      if (!col) return false;
      const snap = await getDoc(doc(col, bookId));
      return snap.exists();
    } catch {
      return false;
    }
  },

  async getWishlistedBookIds() {
    try {
      const col = getWishlistCollection();
      if (!col) return [];
      const snap = await getDocs(query(col, orderBy('addedAt')));
      return snap.docs.map((d) => d.id);
    } catch {
      try {
        const col = getWishlistCollection();
        if (!col) return [];
        const snap = await getDocs(col);
        return snap.docs.map((d) => d.id);
      } catch {
        return [];
      }
    }
  },
};
