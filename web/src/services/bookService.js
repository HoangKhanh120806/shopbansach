import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  startAfter,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { UserRole } from '../utils/constants';

const booksCollection = collection(db, 'books');

async function manualSearchFallback(queryText) {
  const snap = await getDocs(query(booksCollection, limit(100)));
  const qLower = queryText.toLowerCase();
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter(
      (b) =>
        (b.title || '').toLowerCase().includes(qLower) ||
        (b.author || '').toLowerCase().includes(qLower) ||
        (b.category || '').toLowerCase().includes(qLower)
    );
}

export const bookService = {
  async getTotalBooksCount() {
    try {
      const snap = await getCountFromServer(booksCollection);
      return snap.data().count || 0;
    } catch {
      return 0;
    }
  },

  async getAllBooksPaged(pageLimit = 10, lastDoc = null) {
    try {
      const constraints = [orderBy('title'), orderBy(documentId()), limit(pageLimit)];
      if (lastDoc) constraints.push(startAfter(lastDoc));
      const snap = await getDocs(query(booksCollection, ...constraints));
      const books = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const lastVisible = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
      const isLastPage = snap.size < pageLimit;
      return { books, lastDocument: lastVisible, isLastPage };
    } catch {
      return { books: [], lastDocument: null, isLastPage: true };
    }
  },

  async getLastPage(pageLimit = 10) {
    try {
      const snap = await getDocs(
        query(booksCollection, orderBy('title', 'desc'), orderBy(documentId(), 'desc'), limit(pageLimit))
      );
      const books = snap.docs.map((d) => ({ id: d.id, ...d.data() })).reverse();
      return { books, lastDocument: null, isLastPage: true };
    } catch {
      return { books: [], lastDocument: null, isLastPage: true };
    }
  },

  async getAllBooks(maxCount = 50) {
    try {
      const snap = await getDocs(query(booksCollection, limit(maxCount)));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {
      return [];
    }
  },

  async getFeaturedBooks() {
    try {
      const snap = await getDocs(query(booksCollection, orderBy('rating', 'desc'), limit(10)));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {
      try {
        const fallback = await getDocs(query(booksCollection, limit(10)));
        return fallback.docs.map((d) => ({ id: d.id, ...d.data() }));
      } catch {
        return [];
      }
    }
  },

  async getBookById(id) {
    if (!id) return null;
    try {
      const snap = await getDoc(doc(db, 'books', id));
      return snap.exists() ? { id: snap.id, ...snap.data() } : null;
    } catch {
      return null;
    }
  },

  async getBooksByIds(ids = []) {
    const validIds = [...new Set(ids.filter((id) => Boolean(id)))];
    if (validIds.length === 0) return [];
    const results = [];
    for (let i = 0; i < validIds.length; i += 30) {
      const chunk = validIds.slice(i, i + 30);
      const snap = await getDocs(query(booksCollection, where(documentId(), 'in', chunk)));
      snap.docs.forEach((d) => results.push({ id: d.id, ...d.data() }));
    }
    return results;
  },

  async searchBooks(queryText = '') {
    const trimmed = queryText.trim();
    if (!trimmed) return [];
    const qLower = trimmed.toLowerCase();
    try {
      const snap = await getDocs(
        query(
          booksCollection,
          where('titleLowercase', '>=', qLower),
          where('titleLowercase', '<=', `${qLower}\uf8ff`),
          limit(20)
        )
      );
      const results = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      if (results.length === 0) return manualSearchFallback(trimmed);
      return results;
    } catch {
      return manualSearchFallback(trimmed);
    }
  },

  async getBooksByCategory(category) {
    try {
      const snap = await getDocs(query(booksCollection, where('category', '==', category), limit(50)));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {
      return [];
    }
  },

  async getBooksByOwner(ownerId) {
    if (!ownerId) return [];
    try {
      const snap = await getDocs(query(booksCollection, where('ownerId', '==', ownerId)));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {
      return [];
    }
  },

  async saveBook(book, isUpdate = false) {
    if (!book.id || !book.id.trim()) throw new Error('Mã sách không hợp lệ');
    if (Number(book.price) <= 0) throw new Error('Giá sách phải lớn hơn 0');
    if (Number(book.stock) < 0 || Number(book.pages) < 0) {
      throw new Error('Số lượng và số trang không hợp lệ');
    }

    const currentUserId = auth.currentUser?.uid;
    if (!currentUserId) throw new Error('Chưa đăng nhập');

    const userSnap = await getDoc(doc(db, 'users', currentUserId));
    if (!userSnap.exists()) throw new Error('Không tìm thấy thông tin người dùng');
    const currentUser = userSnap.data();

    if (currentUser.role !== UserRole.SELLER && currentUser.role !== UserRole.ADMIN) {
      throw new Error('Bạn chưa có quyền đăng hoặc chỉnh sửa sách');
    }

    const shopName = (currentUser.shopName || '').trim() || (currentUser.name || '').trim() || 'Người bán';
    const shopAvatarUrl = currentUser.shopAvatarUrl || currentUser.avatarUrl || null;

    const docRef = doc(db, 'books', book.id);
    const existingDoc = await getDoc(docRef);

    if (isUpdate && !existingDoc.exists()) {
      throw new Error('Sách không còn tồn tại hoặc đã bị xóa');
    }
    if (!isUpdate && existingDoc.exists()) {
      throw new Error('Mã sách đã tồn tại');
    }

    if (existingDoc.exists()) {
      const ownerId = existingDoc.data()?.ownerId;
      if (ownerId !== currentUserId && currentUser.role !== UserRole.ADMIN) {
        throw new Error('Không có quyền chỉnh sửa sách này');
      }

      const updates = {
        title: book.title.trim(),
        titleLowercase: book.title.trim().toLowerCase(),
        author: book.author.trim(),
        price: Number(book.price),
        pages: Number(book.pages || 0),
        synopsis: (book.synopsis || '').trim(),
        category: book.category || 'Khác',
        stock: Number(book.stock || 0),
      };
      if (book.imageUrl) updates.imageUrl = book.imageUrl;
      if (ownerId === currentUserId) {
        updates.shopName = shopName;
        if (shopAvatarUrl) updates.shopAvatarUrl = shopAvatarUrl;
      }
      await updateDoc(docRef, updates);
    } else {
      const newBook = {
        id: book.id,
        title: book.title.trim(),
        titleLowercase: book.title.trim().toLowerCase(),
        author: book.author.trim(),
        price: Number(book.price),
        pages: Number(book.pages || 0),
        synopsis: (book.synopsis || '').trim(),
        imageUrl: book.imageUrl || null,
        ownerId: currentUserId,
        shopName,
        shopAvatarUrl,
        category: book.category || 'Khác',
        stock: Number(book.stock || 0),
        rating: 0.0,
        reviewCount: 0,
      };
      await setDoc(docRef, newBook);
    }
  },

  async deleteBook(bookId) {
    const currentUserId = auth.currentUser?.uid;
    if (!currentUserId) throw new Error('Chưa đăng nhập');
    const docRef = doc(db, 'books', bookId);
    const existingDoc = await getDoc(docRef);
    if (existingDoc.exists()) {
      const ownerId = existingDoc.data()?.ownerId;
      const userSnap = await getDoc(doc(db, 'users', currentUserId));
      const role = userSnap.data()?.role;
      if (ownerId !== currentUserId && role !== UserRole.ADMIN) {
        throw new Error('Không có quyền xóa sách này');
      }
      await deleteDoc(docRef);
    }
  },
};
