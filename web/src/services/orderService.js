import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  where,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import {
  allowedNextOrderStatuses,
  calculateShippingFee,
  isCancelledStatus,
  isCompletedStatus,
  OrderStatus,
  UserRole,
} from '../utils/constants';
import { notificationService } from './notificationService';

const ordersCollection = collection(db, 'orders');

export function buildOrderStatusNotification(orderId, order, newStatus, byAdmin = false) {
  const statusClean = newStatus.trim();
  const firstItemName = order.items?.[0]?.title || 'sản phẩm';
  const moreItems =
    (order.items?.length || 0) > 1 ? ` và ${order.items.length - 1} sản phẩm khác` : '';
  const shortOrderId = orderId.slice(-6).toUpperCase();

  let title = '📦 Cập nhật đơn hàng';
  let message = `Đơn hàng #${shortOrderId} của bạn đã chuyển sang trạng thái: ${newStatus}`;

  if (statusClean.includes('Đang giao')) {
    title = '🚚 Đơn hàng đang đến với bạn';
    message = `Cuốn sách '${firstItemName}'${moreItems} đã được gửi đi. Bạn vui lòng chú ý điện thoại nhé!`;
  } else if (isCompletedStatus(statusClean)) {
    title = '✅ Giao hàng thành công';
    message = `Đơn hàng có '${firstItemName}' đã giao thành công. Bạn hãy đánh giá sản phẩm nhé!`;
  } else if (isCancelledStatus(statusClean)) {
    title = '❌ Đơn hàng đã bị hủy';
    message = byAdmin
      ? `Rất tiếc, đơn hàng #${shortOrderId} đã bị hủy bởi hệ thống.`
      : `Rất tiếc, đơn hàng #${shortOrderId} đã bị hủy bởi người bán.`;
  }

  return {
    userId: order.userId,
    title,
    message,
    type: 'ORDER',
    orderId,
  };
}

export const orderService = {
  async getOrderById(orderId) {
    if (!orderId || !orderId.trim()) return null;
    try {
      const snap = await getDoc(doc(db, 'orders', orderId));
      return snap.exists() ? { id: snap.id, ...snap.data() } : null;
    } catch {
      return null;
    }
  },

  async getOrdersByUser(userId) {
    if (!userId) return [];
    try {
      const snap = await getDocs(
        query(ordersCollection, where('userId', '==', userId), orderBy('createdAt', 'desc'))
      );
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {
      try {
        const snap = await getDocs(query(ordersCollection, where('userId', '==', userId)));
        return snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      } catch {
        return [];
      }
    }
  },

  async hasUserPurchasedBook(userId, bookId) {
    if (!userId || !bookId) return false;
    try {
      const orders = await this.getOrdersByUser(userId);
      return orders.some(
        (order) =>
          isCompletedStatus(order.status) &&
          (order.items || []).some((item) => item.bookId === bookId)
      );
    } catch {
      return false;
    }
  },

  async getOrdersBySeller(sellerId) {
    if (!sellerId) return [];
    try {
      const snap = await getDocs(
        query(ordersCollection, where('sellerIds', 'array-contains', sellerId))
      );
      return snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    } catch {
      return [];
    }
  },

  async getAllOrders() {
    try {
      const snap = await getDocs(query(ordersCollection, orderBy('createdAt', 'desc')));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {
      try {
        const snap = await getDocs(ordersCollection);
        return snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      } catch {
        return [];
      }
    }
  },

  async processCheckout({ checkoutItems, isBuyNow, address, paymentMethod }) {
    if (!checkoutItems || checkoutItems.length === 0 || checkoutItems.some((i) => i.quantity <= 0)) {
      throw new Error('Danh sách sản phẩm thanh toán không hợp lệ');
    }

    const currentUserId = auth.currentUser?.uid;
    if (!currentUserId) throw new Error('Vui lòng đăng nhập để đặt hàng');

    const createdOrders = await runTransaction(db, async (transaction) => {
      const distinctBookIds = [...new Set(checkoutItems.map((i) => i.bookId))];
      const bookSnaps = new Map();
      for (const bookId of distinctBookIds) {
        const snap = await transaction.get(doc(db, 'books', bookId));
        bookSnaps.set(bookId, snap);
      }

      const verifiedItems = [];
      for (const item of checkoutItems) {
        const snap = bookSnaps.get(item.bookId);
        if (!snap || !snap.exists()) {
          throw new Error(`Sản phẩm '${item.title}' không tồn tại`);
        }
        const data = snap.data();
        const stock = Number(data.stock || 0);
        if (stock < Number(item.quantity)) {
          throw new Error(`Sản phẩm '${item.title}' chỉ còn ${stock} cuốn`);
        }
        const ownerId = data.ownerId || '';
        const title = data.title || item.title;
        if (ownerId && ownerId === currentUserId) {
          throw new Error(`Bạn không thể tự mua sách '${title}' của chính mình`);
        }

        verifiedItems.push({
          bookId: item.bookId,
          title,
          price: Number(data.price || item.price),
          imageUrl: data.imageUrl || item.imageUrl || null,
          quantity: Number(item.quantity),
          author: data.author || item.author || '',
          ownerId,
          shopName: data.shopName || item.shopName || '',
          isSelected: true,
          stock,
        });
      }

      const requestedQuantities = new Map();
      for (const item of checkoutItems) {
        requestedQuantities.set(
          item.bookId,
          (requestedQuantities.get(item.bookId) || 0) + Number(item.quantity)
        );
      }

      for (const [bookId, qty] of requestedQuantities.entries()) {
        const snap = bookSnaps.get(bookId);
        const currentStock = Number(snap.data().stock || 0);
        if (currentStock < qty) throw new Error('Sản phẩm không đủ tồn kho');
        transaction.update(snap.ref, { stock: currentStock - qty });
      }

      const now = Date.now();
      const itemsBySeller = new Map();
      for (const item of verifiedItems) {
        const key = (item.ownerId || '').trim();
        if (!itemsBySeller.has(key)) itemsBySeller.set(key, []);
        itemsBySeller.get(key).push(item);
      }

      const ordersToCreate = [];
      for (const [sellerId, shopItems] of itemsBySeller.entries()) {
        const shopSubtotal = shopItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
        const shopShipping = calculateShippingFee(shopSubtotal);
        const authoritativeTotal = shopSubtotal + shopShipping;
        const orderRef = doc(ordersCollection);
        const orderData = {
          id: orderRef.id,
          userId: currentUserId,
          items: shopItems,
          totalPrice: authoritativeTotal,
          shippingAddress: {
            id: address.id || '',
            fullName: address.fullName.trim(),
            phoneNumber: address.phoneNumber.trim(),
            addressDetail: address.addressDetail.trim(),
            city: address.city.trim(),
            isDefault: Boolean(address.isDefault),
          },
          paymentMethod: paymentMethod || 'cod',
          status: OrderStatus.PENDING,
          sellerIds: sellerId ? [sellerId] : [],
          createdAt: now,
        };
        transaction.set(orderRef, orderData);
        ordersToCreate.push(orderData);
      }

      if (!isBuyNow) {
        for (const bookId of distinctBookIds) {
          transaction.delete(doc(db, 'users', currentUserId, 'cart', bookId));
        }
      }

      return ordersToCreate;
    });

    for (const createdOrder of createdOrders) {
      const firstItemName = createdOrder.items?.[0]?.title || 'sản phẩm';
      const moreItems =
        createdOrder.items.length > 1 ? ` và ${createdOrder.items.length - 1} sản phẩm khác` : '';

      await notificationService
        .createNotification({
          userId: currentUserId,
          title: '🎉 Đặt hàng thành công',
          message: `Đơn hàng chứa '${firstItemName}'${moreItems} đã được tạo. Shop sẽ sớm xác nhận cho bạn nhé!`,
          type: 'ORDER',
          orderId: createdOrder.id,
        })
        .catch(() => {});

      const sellerId = createdOrder.sellerIds?.[0] || '';
      if (sellerId) {
        await notificationService
          .createNotification({
            userId: sellerId,
            title: '🆕 Có đơn hàng mới!',
            message: `Khách hàng vừa đặt '${firstItemName}'${moreItems} từ shop của bạn. Kiểm tra ngay!`,
            type: 'SELLER_ORDER',
            orderId: createdOrder.id,
          })
          .catch(() => {});
      }
    }

    return createdOrders;
  },

  async updateOrderStatus(orderId, newStatus, byAdmin = false) {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Vui lòng đăng nhập để cập nhật đơn hàng');
    if (!orderId) throw new Error('Mã đơn hàng không hợp lệ');
    if (!OrderStatus.ALL.includes(newStatus)) throw new Error('Trạng thái đơn hàng không hợp lệ');

    const callerSnap = await getDoc(doc(db, 'users', uid));
    const callerRole = callerSnap.data()?.role;

    const updatedOrder = await runTransaction(db, async (transaction) => {
      const orderRef = doc(db, 'orders', orderId);
      const orderSnap = await transaction.get(orderRef);
      if (!orderSnap.exists()) throw new Error('Không tìm thấy đơn hàng');
      const order = { id: orderSnap.id, ...orderSnap.data() };

      const isAdmin = callerRole === UserRole.ADMIN;
      const isOrderSeller =
        callerRole === UserRole.SELLER &&
        (order.items || []).length > 0 &&
        order.items.every((i) => i.ownerId === uid);

      if (!isAdmin && !isOrderSeller) {
        throw new Error('Bạn không có quyền cập nhật đơn hàng này');
      }

      const allowedNext = allowedNextOrderStatuses(order.status);
      if (!allowedNext.includes(newStatus)) {
        throw new Error(`Không thể chuyển từ '${order.status}' sang '${newStatus}'`);
      }

      if (isCancelledStatus(newStatus) && !isCancelledStatus(order.status)) {
        const groupedQty = new Map();
        for (const item of order.items || []) {
          if (item.bookId && item.quantity > 0) {
            groupedQty.set(item.bookId, (groupedQty.get(item.bookId) || 0) + Number(item.quantity));
          }
        }
        const bookSnaps = new Map();
        for (const bookId of groupedQty.keys()) {
          bookSnaps.set(bookId, await transaction.get(doc(db, 'books', bookId)));
        }
        for (const [bookId, qty] of groupedQty.entries()) {
          const bSnap = bookSnaps.get(bookId);
          if (bSnap && bSnap.exists()) {
            const currentStock = Number(bSnap.data().stock || 0);
            transaction.update(bSnap.ref, { stock: currentStock + qty });
          }
        }
      }

      transaction.update(orderRef, { status: newStatus });
      return order;
    });

    const notification = buildOrderStatusNotification(orderId, updatedOrder, newStatus, byAdmin);
    await notificationService.createNotification(notification).catch(() => {});
  },
};
