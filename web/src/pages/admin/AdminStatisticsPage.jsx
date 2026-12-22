import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { authService } from '../../services/authService';
import { bookService } from '../../services/bookService';
import { orderService } from '../../services/orderService';
import { isCancelledStatus, isCompletedStatus } from '../../utils/constants';
import { formatPrice } from '../../utils/currency';

export default function AdminStatisticsPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      const [orders, totalBooks, users] = await Promise.all([
        orderService.getAllOrders(),
        bookService.getTotalBooksCount(),
        authService.getAllUsers(),
      ]);

      const totalRevenue = orders
        .filter((o) => isCompletedStatus(o.status))
        .reduce((sum, o) => sum + Number(o.totalPrice || 0), 0);

      const ordersByStatus = {};
      const bookSales = {};
      const shopRevenueByOwner = {};

      const userIdToShopName = new Map();
      users.forEach((u) => {
        const label = (u.shopName || '').trim() || (u.name || '').trim() || 'Shop ẩn';
        userIdToShopName.set(u.id, label);
      });

      for (const order of orders) {
        ordersByStatus[order.status] = (ordersByStatus[order.status] || 0) + 1;
        if (!isCancelledStatus(order.status)) {
          const completed = isCompletedStatus(order.status);
          for (const item of order.items || []) {
            if (completed) bookSales[item.title] = (bookSales[item.title] || 0) + Number(item.quantity || 0);
            if (completed) {
              const ownerKey = (item.ownerId || '').trim() || 'unknown';
              shopRevenueByOwner[ownerKey] =
                (shopRevenueByOwner[ownerKey] || 0) +
                Number(item.price || 0) * Number(item.quantity || 0);
            }
          }
        }
      }

      const topSellingBooks = Object.entries(bookSales)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);

      const revenueByShop = Object.entries(shopRevenueByOwner)
        .sort((a, b) => b[1] - a[1])
        .map(([ownerId, rev]) => [
          ownerId === 'unknown' ? 'Chưa xác định' : userIdToShopName.get(ownerId) || 'Shop ẩn',
          rev,
        ]);

      setStats({
        totalRevenue,
        totalOrders: orders.length,
        totalBooks,
        totalUsers: users.length,
        ordersByStatus,
        topSellingBooks,
        revenueByShop,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  if (loading || !stats) return <LoadingScreen label="Đang tổng hợp thống kê..." />;

  return (
    <div style={{ maxWidth: 920, margin: '0 auto' }}>
      <PageHeader
        title="Thống kê hệ thống"
        backTo="/admin"
        right={
          <button type="button" className="icon-btn" onClick={loadStats} title="Làm mới">
            <RefreshCw size={18} />
          </button>
        }
      />

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 14,
          marginBottom: 24,
        }}
      >
        <div className="card" style={{ padding: 18 }}>
          <div style={{ fontSize: '0.84rem', color: 'var(--on-surface-variant)' }}>Doanh thu (Đã giao)</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--primary)', marginTop: 4 }}>
            {formatPrice(stats.totalRevenue)}
          </div>
        </div>
        <div className="card" style={{ padding: 18 }}>
          <div style={{ fontSize: '0.84rem', color: 'var(--on-surface-variant)' }}>Tổng đơn hàng</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, marginTop: 4 }}>{stats.totalOrders}</div>
        </div>
        <div className="card" style={{ padding: 18 }}>
          <div style={{ fontSize: '0.84rem', color: 'var(--on-surface-variant)' }}>Tổng đầu sách</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, marginTop: 4 }}>{stats.totalBooks}</div>
        </div>
        <div className="card" style={{ padding: 18 }}>
          <div style={{ fontSize: '0.84rem', color: 'var(--on-surface-variant)' }}>Người dùng</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, marginTop: 4 }}>{stats.totalUsers}</div>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 18,
        }}
      >
        {/* Orders by Status */}
        <div className="card" style={{ padding: 18 }}>
          <h3 className="font-serif" style={{ margin: '0 0 12px' }}>
            Đơn hàng theo trạng thái
          </h3>
          {Object.keys(stats.ordersByStatus).length === 0 ? (
            <p style={{ color: 'var(--on-surface-variant)' }}>Chưa có dữ liệu</p>
          ) : (
            Object.entries(stats.ordersByStatus).map(([status, count]) => (
              <div
                key={status}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '8px 0',
                  borderBottom: '1px solid var(--border)',
                }}
              >
                <span>{status}</span>
                <strong>{count}</strong>
              </div>
            ))
          )}
        </div>

        {/* Revenue by Shop */}
        <div className="card" style={{ padding: 18 }}>
          <h3 className="font-serif" style={{ margin: '0 0 12px' }}>
            Doanh thu theo Shop
          </h3>
          {stats.revenueByShop.length === 0 ? (
            <p style={{ color: 'var(--on-surface-variant)' }}>Chưa có doanh thu</p>
          ) : (
            stats.revenueByShop.map(([shopName, rev], idx) => (
              <div
                key={`${shopName}_${idx}`}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '8px 0',
                  borderBottom: '1px solid var(--border)',
                }}
              >
                <span>{shopName}</span>
                <strong style={{ color: 'var(--primary)' }}>{formatPrice(rev)}</strong>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Top Selling Books */}
      <div className="card" style={{ padding: 18, marginTop: 18 }}>
        <h3 className="font-serif" style={{ margin: '0 0 12px' }}>
          Top 10 sách bán chạy
        </h3>
        {stats.topSellingBooks.length === 0 ? (
          <p style={{ color: 'var(--on-surface-variant)' }}>Chưa có dữ liệu bán hàng</p>
        ) : (
          stats.topSellingBooks.map(([title, qty], idx) => (
            <div
              key={title}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '8px 0',
                borderBottom: '1px solid var(--border)',
              }}
            >
              <span>
                #{idx + 1} · {title}
              </span>
              <strong>{qty} cuốn</strong>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
