import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  where,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';

const reviewsCollection = collection(db, 'reviews');

export const reviewService = {
  async getReviewsForBook(bookId) {
    if (!bookId) return [];
    try {
      const snap = await getDocs(query(reviewsCollection, where('bookId', '==', bookId)));
      return snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    } catch {
      return [];
    }
  },

  async hasUserReviewed(userId, bookId) {
    if (!userId || !bookId) return false;
    try {
      const snap = await getDocs(
        query(reviewsCollection, where('bookId', '==', bookId), where('userId', '==', userId), limit(1))
      );
      return !snap.empty;
    } catch {
      return false;
    }
  },

  async addReview(review) {
    const currentUid = auth.currentUser?.uid;
    if (!currentUid) throw new Error('Vui lòng đăng nhập để đánh giá');
    if (currentUid !== review.userId) {
      throw new Error('Không có quyền gửi đánh giá thay người khác');
    }
    if (!review.bookId) throw new Error('Mã sách không hợp lệ');
    const rating = Number(review.rating);
    if (rating < 1 || rating > 5) throw new Error('Số sao đánh giá phải từ 1 đến 5');

    // Tìm đơn đã giao có chứa sách này (rules yêu cầu orderId)
    const orders = await getDocs(query(collection(db, 'orders'), where('userId', '==', currentUid)));
    const order = orders.docs.find((d) => {
      const data = d.data();
      return ['Đã giao', 'Hoàn thành', 'Thành công'].includes(data.status) &&
        (data.items || []).some((i) => i.bookId === review.bookId);
    });
    if (!order) throw new Error('Bạn chỉ có thể đánh giá sau khi đã mua sách này');

    await runTransaction(db, async (transaction) => {
      const bookRef = doc(db, 'books', review.bookId);
      const bookSnap = await transaction.get(bookRef);
      if (!bookSnap.exists()) throw new Error('Không tìm thấy sách để đánh giá');

      const ownerId = bookSnap.data()?.ownerId || '';
      if (ownerId && ownerId === currentUid) {
        throw new Error('Bạn không thể tự đánh giá sách của chính mình');
      }

      const reviewDocId = `${review.bookId}_${review.userId}`;
      const reviewRef = doc(db, 'reviews', reviewDocId);
      const existingReview = await transaction.get(reviewRef);
      if (existingReview.exists()) {
        throw new Error('Bạn đã đánh giá cuốn sách này rồi');
      }

      const reviewDoc = {
        id: reviewDocId,
        bookId: review.bookId,
        orderId: order.id,
        userId: review.userId,
        userName: review.userName || '',
        userAvatarUrl: review.userAvatarUrl || null,
        rating,
        comment: (review.comment || '').trim(),
        createdAt: Date.now(),
      };
      transaction.set(reviewRef, reviewDoc);

      const currentRating = Number(bookSnap.data()?.rating || 0);
      const currentCount = Number(bookSnap.data()?.reviewCount || 0);
      const newCount = currentCount + 1;
      const newRating = (currentRating * currentCount + rating) / newCount;
      const roundedRating = Math.round(newRating * 10) / 10;

      transaction.update(bookRef, {
        rating: roundedRating,
        reviewCount: newCount,
      });
    });
  },
};
