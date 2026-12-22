import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  runTransaction,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { bookService } from './bookService';

function getCartCollection() {
  const uid = auth.currentUser?.uid;
  if (!uid) return null;
  return collection(db, 'users', uid, 'cart');
}

export const cartService = {
  async addToCart(book, quantity = 1, forceSelected = false) {
    if (!book?.id || quantity <= 0) throw new Error('Số lượng sản phẩm không hợp lệ');
    if (Number(book.stock) <= 0) throw new Error('Sản phẩm đã hết hàng');

    const currentUid = auth.currentUser?.uid;
    if (!currentUid) throw new Error('Vui lòng đăng nhập để thêm vào giỏ hàng');
    if (book.ownerId && book.ownerId === currentUid) {
      throw new Error('Bạn không thể thêm sách của chính mình vào giỏ hàng');
    }

    const cartCol = getCartCollection();
    const docRef = doc(cartCol, book.id);

    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(docRef);
      if (snap.exists()) {
        const currentQty = Number(snap.data()?.quantity || 0);
        const newQty = Math.min(currentQty + quantity, Number(book.stock));
        const updates = { quantity: newQty };
        if (forceSelected) updates.isSelected = true;
        transaction.update(docRef, updates);
      } else {
        const cappedQty = Math.min(quantity, Number(book.stock));
        transaction.set(docRef, {
          bookId: book.id,
          title: book.title || '',
          price: Number(book.price || 0),
          imageUrl: book.imageUrl || null,
          quantity: cappedQty,
          author: book.author || '',
          ownerId: book.ownerId || '',
          shopName: book.shopName || '',
          isSelected: forceSelected,
          stock: Number(book.stock || 0),
        });
      }
    });
  },

  async getCartItems() {
    const cartCol = getCartCollection();
    if (!cartCol) return [];
    const snap = await getDocs(cartCol);
    const rawItems = snap.docs.map((d) => ({ ...d.data(), bookId: d.data().bookId || d.id }));
    if (rawItems.length === 0) return [];

    const liveBooks = await bookService.getBooksByIds(rawItems.map((i) => i.bookId));
    const bookMap = new Map(liveBooks.map((b) => [b.id, b]));

    return rawItems.map((item) => {
      const book = bookMap.get(item.bookId);
      if (!book) return { ...item, stock: 0, isSelected: false };
      return {
        ...item,
        title: book.title,
        price: book.price,
        imageUrl: book.imageUrl || null,
        author: book.author,
        ownerId: book.ownerId,
        shopName: book.shopName,
        stock: book.stock,
        quantity: book.stock > 0 ? Math.min(item.quantity, book.stock) : item.quantity,
        isSelected: Boolean(item.isSelected) && book.stock > 0,
      };
    });
  },

  async updateQuantity(bookId, newQuantity) {
    const cartCol = getCartCollection();
    if (!cartCol) throw new Error('Chưa đăng nhập');
    const docRef = doc(cartCol, bookId);
    if (newQuantity <= 0) {
      await deleteDoc(docRef);
    } else {
      await updateDoc(docRef, { quantity: newQuantity });
    }
  },

  async toggleSelection(bookId, isSelected) {
    const cartCol = getCartCollection();
    if (!cartCol) throw new Error('Chưa đăng nhập');
    await updateDoc(doc(cartCol, bookId), { isSelected });
  },

  async toggleAllSelection(isSelected) {
    const cartCol = getCartCollection();
    if (!cartCol) throw new Error('Chưa đăng nhập');
    const snap = await getDocs(cartCol);
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += 450) {
      const batch = writeBatch(db);
      docs.slice(i, i + 450).forEach((d) => batch.update(d.ref, { isSelected }));
      await batch.commit();
    }
  },

  async removeFromCart(bookId) {
    const cartCol = getCartCollection();
    if (!cartCol) throw new Error('Chưa đăng nhập');
    await deleteDoc(doc(cartCol, bookId));
  },

  async clearCart() {
    const cartCol = getCartCollection();
    if (!cartCol) throw new Error('Chưa đăng nhập');
    const snap = await getDocs(cartCol);
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += 450) {
      const batch = writeBatch(db);
      docs.slice(i, i + 450).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  },
};
