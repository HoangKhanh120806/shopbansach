import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';

const notificationsCollection = collection(db, 'notifications');

export const notificationService = {
  async createNotification(notification) {
    if (!auth.currentUser) throw new Error('Vui lòng đăng nhập để gửi thông báo');
    if (!notification?.userId) throw new Error('Người nhận thông báo không hợp lệ');

    const docRef = doc(notificationsCollection);
    const data = {
      id: docRef.id,
      userId: notification.userId,
      title: notification.title || '',
      message: notification.message || '',
      type: notification.type || 'SYSTEM',
      senderId: notification.senderId || '',
      orderId: notification.orderId || '',
      isRead: false,
      createdAt: Date.now(),
    };
    await setDoc(docRef, data);
    return docRef.id;
  },

  subscribeNotifications(userId, onData, onError) {
    const q = query(notificationsCollection, where('userId', '==', userId));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        onData(list);
      },
      (err) => onError?.(err)
    );
  },

  async markAsRead(notificationId) {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Chưa đăng nhập');
    const docRef = doc(db, 'notifications', notificationId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) throw new Error('Không tìm thấy thông báo');
    if (snap.data()?.userId !== uid) throw new Error('Không có quyền cập nhật thông báo này');
    await updateDoc(docRef, { isRead: true });
  },

  async markAllAsRead(userId) {
    const uid = auth.currentUser?.uid;
    if (!uid || uid !== userId) throw new Error('Không có quyền thao tác thông báo');
    const snap = await getDocs(
      query(notificationsCollection, where('userId', '==', uid), where('isRead', '==', false))
    );
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += 450) {
      const batch = writeBatch(db);
      docs.slice(i, i + 450).forEach((d) => batch.update(d.ref, { isRead: true }));
      await batch.commit();
    }
  },

  async deleteNotification(notificationId) {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Chưa đăng nhập');
    const docRef = doc(db, 'notifications', notificationId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      if (snap.data()?.userId !== uid) throw new Error('Không có quyền xóa thông báo này');
      await deleteDoc(docRef);
    }
  },
};
