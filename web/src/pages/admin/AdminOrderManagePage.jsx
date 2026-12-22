import { paymentLabel } from '../../config/payment';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { useToast } from '../../contexts/ToastContext';
import { orderService } from '../../services/orderService';
import { allowedNextOrderStatuses, OrderStatus } from '../../utils/constants';
import { formatDateTime, formatPrice } from '../../utils/currency';
import { statusChipClass } from '../account/OrderHistoryPage';

export default function AdminOrderManagePage() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      setOrders(await orderService.getAllOrders());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return orders;
    const q = searchQuery.trim().toLowerCase();
    return orders.filter(
      (o) =>
        (o.id || '').toLowerCase().includes(q) ||
        (o.status || '').toLowerCase().includes(q) ||
        (o.shippingAddress?.fullName || '').toLowerCase().includes(q) ||
        (o.shippingAddress?.phoneNumber || '').toLowerCase().includes(q)
    );
  }, [orders, searchQuery]);

  const handleUpdateStatus = async (orderId, nextStatus) => {
    setUpdatingId(orderId);
    try {
      await orderService.updateOrderStatus(orderId, nextStatus, true);
      showToast('Đã cập nhật trạng thái đơn hàng', 'success');
      await loadOrders();
    } catch (err) {
      showToast(err.message || 'Lỗi cập nhật đơn hàng', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <PageHeader
        title="Quản lý Đơn hàng"
        backTo="/admin"
        right={
          <button type="button" className="icon-btn" onClick={loadOrders} title="Làm mới">
            <RefreshCw size={18} />
          </button>
        }
      />

      <div style={{ position: 'relative', marginBottom: 18 }}>
        <Search
          size={18}
          style={{
            position: 'absolute',
            left: 14,
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--on-surface-variant)',
          }}
        />
        <input
          type="text"
          className="input"
          style={{ paddingLeft: 42 }}
          placeholder="Tìm theo mã đơn, trạng thái, tên hoặc SĐT khách hàng..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {loading ? (
        <LoadingScreen />
      ) : filtered.length === 0 ? (
        <div className="empty-box">Không có đơn hàng nào.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filtered.map((order) => {
            const nextStatuses = allowedNextOrderStatuses(order.status);
            return (
              <div key={order.id} className="card" style={{ padding: 18 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  <div>
                    <strong>Đơn #{order.id.slice(-8).toUpperCase()}</strong>
                    <div style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)' }}>
                      {formatDateTime(order.createdAt)}
                    </div>
                  </div>
                  <span className={statusChipClass(order.status)}>{order.status}</span>
                </div>

                {order.shippingAddress && (
                  <div style={{ fontSize: '0.88rem', marginBottom: 10 }}>
                    {order.shippingAddress.fullName} ({order.shippingAddress.phoneNumber}) —{' '}
                    {order.shippingAddress.addressDetail}, {order.shippingAddress.city}
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 12 }}>
                  {(order.items || []).map((item) => (
                    <div
                      key={item.bookId}
                      style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}
                    >
                      <span>
                        {item.title} ({item.shopName}) × {item.quantity}
                      </span>
                      <strong>{formatPrice(item.price * item.quantity)}</strong>
                    </div>
                  ))}
                </div>

                <div style={{ fontSize: '0.88rem', marginBottom: 8 }}>
                  Thanh toán: {paymentLabel(order.paymentMethod)}
                  {order.paymentMethod === 'momo' && order.paymentCode ? ` · Mã CK: ${order.paymentCode}` : ''}
                </div>

                {order.status === OrderStatus.PENDING_PAYMENT && (
                  <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: 8 }}>
                    Cần nhận:{' '}
                    {formatPrice(
                      orders
                        .filter(
                          (o) =>
                            o.status === order.status &&
                            o.userId === order.userId &&
                            o.paymentCode === order.paymentCode &&
                            o.createdAt === order.createdAt
                        )
                        .reduce((sum, o) => sum + Number(o.totalPrice || 0), 0)
                    )}
                    {Date.now() - order.createdAt > 24 * 60 * 60 * 1000 ? ' · QUÁ HẠN' : ''}
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 10,
                    paddingTop: 10,
                    borderTop: '1px solid var(--border)',
                  }}
                >
                  <div>
                    Tổng cộng: <strong style={{ color: 'var(--primary)' }}>{formatPrice(order.totalPrice)}</strong>
                  </div>
                  {nextStatuses.length > 0 && (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {nextStatuses.map((ns) => (
                        <button
                          key={ns}
                          type="button"
                          className={`btn btn-sm ${
                            ns === OrderStatus.CANCELLED ? 'btn-danger' : 'btn-primary'
                          }`}
                          disabled={updatingId === order.id}
                          onClick={() => handleUpdateStatus(order.id, ns)}
                        >
                          {ns}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
