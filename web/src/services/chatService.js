import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { UserRole } from '../utils/constants';
import { notificationService } from './notificationService';

const chatRoomsCollection = collection(db, 'chatRooms');

function displayName(u) {
  if (u.role === UserRole.SELLER && u.shopName?.trim()) return u.shopName.trim();
  return u.name || 'Người dùng';
}

function displayAvatar(u) {
  if (u.role === UserRole.SELLER && u.shopAvatarUrl?.trim()) return u.shopAvatarUrl.trim();
  return u.avatarUrl || null;
}

export const chatService = {
  async getOrCreateChatRoom(user1, user2, bookId = null) {
    const currentUid = auth.currentUser?.uid;
    if (!currentUid) throw new Error('Vui lòng đăng nhập để trò chuyện');
    if (!user1?.id || !user2?.id) throw new Error('Thông tin người dùng không hợp lệ');
    if (currentUid !== user1.id && currentUid !== user2.id) {
      throw new Error('Không có quyền tạo phòng chat này');
    }

    const participants = [user1.id, user2.id].sort();
    const roomId = participants.join('_');
    const namesMap = { [user1.id]: displayName(user1), [user2.id]: displayName(user2) };
    const avatarsMap = { [user1.id]: displayAvatar(user1), [user2.id]: displayAvatar(user2) };

    const roomRef = doc(db, 'chatRooms', roomId);
    const snap = await getDoc(roomRef);

    if (!snap.exists()) {
      await setDoc(roomRef, {
        id: roomId,
        participantIds: participants,
        lastMessage: '',
        lastMessageTimestamp: Date.now(),
        participantNames: namesMap,
        participantAvatars: avatarsMap,
        lastBookId: bookId || null,
        unreadCounts: { [user1.id]: 0, [user2.id]: 0 },
      });
    } else {
      const updates = {
        [`participantNames.${user1.id}`]: displayName(user1),
        [`participantNames.${user2.id}`]: displayName(user2),
      };
      if (displayAvatar(user1)) updates[`participantAvatars.${user1.id}`] = displayAvatar(user1);
      if (displayAvatar(user2)) updates[`participantAvatars.${user2.id}`] = displayAvatar(user2);
      if (bookId && bookId.trim()) updates.lastBookId = bookId.trim();
      await updateDoc(roomRef, updates);
    }

    return roomId;
  },

  async sendMessage(roomId, senderId, receiverId, message, senderName = 'Người dùng') {
    const currentUid = auth.currentUser?.uid;
    if (!currentUid) throw new Error('Vui lòng đăng nhập để gửi tin nhắn');
    if (currentUid !== senderId) throw new Error('Không thể gửi tin nhắn thay người khác');
    const trimmed = (message || '').trim();
    if (!roomId || !receiverId || !trimmed) throw new Error('Thông tin tin nhắn không hợp lệ');

    const chatRoomRef = doc(db, 'chatRooms', roomId);
    const msgRef = doc(collection(chatRoomRef, 'messages'));
    const now = Date.now();

    const batch = writeBatch(db);
    batch.set(msgRef, {
      id: msgRef.id,
      senderId: currentUid,
      receiverId,
      message: trimmed,
      timestamp: now,
      read: false,
    });
    batch.update(chatRoomRef, {
      lastMessage: trimmed,
      lastMessageTimestamp: now,
      [`unreadCounts.${receiverId}`]: increment(1),
    });

    await batch.commit();

    await notificationService
      .createNotification({
        userId: receiverId,
        title: `Tin nhắn mới từ ${senderName}`,
        message: trimmed,
        type: 'CHAT',
        senderId: currentUid,
        orderId: '',
      })
      .catch(() => {});
  },

  async markMessagesAsRead(roomId, userId) {
    const currentUid = auth.currentUser?.uid;
    if (!currentUid || !roomId || currentUid !== userId) return;
    try {
      const chatRoomRef = doc(db, 'chatRooms', roomId);
      const unreadSnap = await getDocs(
        query(
          collection(chatRoomRef, 'messages'),
          where('receiverId', '==', userId),
          where('read', '==', false)
        )
      );

      const docs = unreadSnap.docs;
      const firstBatch = writeBatch(db);
      firstBatch.update(chatRoomRef, { [`unreadCounts.${userId}`]: 0 });
      docs.slice(0, 450).forEach((d) => firstBatch.update(d.ref, { read: true }));
      await firstBatch.commit();

      for (let i = 450; i < docs.length; i += 450) {
        const batch = writeBatch(db);
        docs.slice(i, i + 450).forEach((d) => batch.update(d.ref, { read: true }));
        await batch.commit();
      }
    } catch {
      // ignore
    }
  },

  subscribeMessages(roomId, onData, onError) {
    const q = query(
      collection(db, 'chatRooms', roomId, 'messages'),
      orderBy('timestamp', 'asc')
    );
    return onSnapshot(
      q,
      (snap) => {
        onData(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => onError?.(err)
    );
  },

  subscribeChatRooms(userId, onData, onError) {
    const q = query(chatRoomsCollection, where('participantIds', 'array-contains', userId));
    return onSnapshot(
      q,
      (snap) => {
        const rooms = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.lastMessageTimestamp || 0) - (a.lastMessageTimestamp || 0));
        onData(rooms);
      },
      (err) => onError?.(err)
    );
  },
};
