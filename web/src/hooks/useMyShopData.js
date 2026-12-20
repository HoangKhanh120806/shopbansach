import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { bookService } from '../services/bookService';
import { orderService } from '../services/orderService';
import { isCancelledStatus, isCompletedStatus, OrderStatus } from '../utils/constants';

export function useMyShopData() {
  const { firebaseUser } = useAuth();
  const [data, setData] = useState({
    myBooks: [],
    bookSoldCounts: {},
    bookRevenues: {},
    totalRevenue: 0,
    deliveredRevenue: 0,
    pendingRevenue: 0,
    totalSold: 0,
    soldToday: 0,
    newOrdersCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    const userId = firebaseUser?.uid;
    if (!userId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const myBooks = await bookService.getBooksByOwner(userId);
      const myBookIds = new Set(myBooks.map((b) => b.id));

      const [sellerOrders, userOrders] = await Promise.all([
        orderService.getOrdersBySeller(userId).catch(() => []),
        orderService.getOrdersByUser(userId).catch(() => []),
      ]);

      const distinctMap = new Map();
      [...sellerOrders, ...userOrders].forEach((o) => distinctMap.set(o.id, o));

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const startOfTodayMs = todayStart.getTime();

      let totalRevenue = 0;
      let deliveredRevenue = 0;
      let pendingRevenue = 0;
      let totalSold = 0;
      let soldToday = 0;
      let newOrdersCount = 0;
      const bookSoldCounts = {};
      const bookRevenues = {};

      for (const order of distinctMap.values()) {
        const status = (order.status || '').trim().toLowerCase();
        if (isCancelledStatus(status)) continue;

        let orderContribution = 0;
        for (const item of order.items || []) {
          const isMyItem = item.ownerId === userId || myBookIds.has(item.bookId);
          if (!isMyItem) continue;
          const qty = Number(item.quantity || 0);
          const itemTotal = Number(item.price || 0) * qty;
          orderContribution += itemTotal;
          totalSold += qty;
          bookSoldCounts[item.bookId] = (bookSoldCounts[item.bookId] || 0) + qty;
          bookRevenues[item.bookId] = (bookRevenues[item.bookId] || 0) + itemTotal;
          if ((order.createdAt || 0) >= startOfTodayMs) {
            soldToday += qty;
          }
        }

        if (orderContribution > 0) {
          totalRevenue += orderContribution;
          if (isCompletedStatus(status)) {
            deliveredRevenue += orderContribution;
          } else {
            pendingRevenue += orderContribution;
            if (status === OrderStatus.PENDING.toLowerCase()) {
              newOrdersCount += 1;
            }
          }
        }
      }

      setData({
        myBooks,
        bookSoldCounts,
        bookRevenues,
        totalRevenue,
        deliveredRevenue,
        pendingRevenue,
        totalSold,
        soldToday,
        newOrdersCount,
      });
    } catch (err) {
      setError(err.message || 'Lỗi tải dữ liệu shop');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser?.uid]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { ...data, loading, error, reload };
}
