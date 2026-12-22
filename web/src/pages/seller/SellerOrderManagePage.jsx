import { paymentLabel } from '../../config/payment';
import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { orderService } from '../../services/orderService';
import { allowedNextOrderStatuses, OrderStatus } from '../../utils/constants';
import { formatDateTime, formatPrice } from '../../utils/currency';
import { statusChipClass } from '../account/OrderHistoryPage';

export default function SellerOrderManagePage() {
  const { firebaseUser } = useAuth();
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [selectedStatus, setSelectedStatus] = useState('Tất cả');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

  const loadOrders = useCallback(async () => {
    if (!firebaseUser?.uid) return;
    setLoading(true);
    try {
      setOrders(await orderService.getOrdersBySeller(firebaseUser.uid));
    } finally {
      setLoading(false);
    }
  }, [firebaseUser?.uid]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleStatusChange = async (orderId, nextStatus) => {
    setUpdatingId(orderId);
    try {
      await orderService.updateOrderStatus(orderId, nextStatus, false);
      showToast(`Cập nhật thành công: ${nextStatus}`, 'success');
      await loadOrders();
    } catch (err) {
      showToast(err.message || 'Lỗi cập nhật đơn hàng', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const filtered =
    selectedStatus === 'Tất cả' ? orders : orders.filter((o) => o.status === selectedStatus);

  return (
    <div style={{ maxWidth: 840, margin: '0 auto' }}>
      <PageHeader
        title="Đơn hàng của Shop"
        right={
          <button type="button" className="icon-btn" onClick={loadOrders} title="Làm mới">
            <RefreshCw size={18} />
          </button>
        }
      />

      <div className="pills-row" style={{ marginBottom: 18 }}>
        {['Tất cả', ...OrderStatus.ALL.filter((s) => s !== OrderStatus.PENDING_PAYMENT)].map((st) => (
          <button
            key={st}
            type="button"
            className={`filter-pill ${selectedStatus === st ? 'active' : ''}`}
            onClick={() => setSelectedStatus(st)}
          >
            {st}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingScreen />
      ) : filtered.length === 0 ? (
        <div className="empty-box">Chưa có đơn hàng nào.</div>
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
                    marginBottom: 10,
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
                    Khách hàng: <strong>{order.shippingAddress.fullName}</strong> -{' '}
                    {order.shippingAddress.phoneNumber}
                    <div style={{ color: 'var(--on-surface-variant)' }}>
                      {order.shippingAddress.addressDetail}, {order.shippingAddress.city}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
                  {(order.items || []).map((item) => (
                    <div
                      key={item.bookId}
                      style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.92rem' }}
                    >
                      <span>
                        {item.title} × {item.quantity}
                      </span>
                      <strong>{formatPrice(item.price * item.quantity)}</strong>
                    </div>
                  ))}
                </div>

                <div style={{ fontSize: '0.88rem', marginBottom: 8 }}>
                  Thanh toán: {paymentLabel(order.paymentMethod)}
                  {order.paymentMethod === 'momo' && order.paymentCode ? ` · Mã CK: ${order.paymentCode}` : ''}
                </div>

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
                    Tổng đơn: <strong style={{ color: 'var(--primary)' }}>{formatPrice(order.totalPrice)}</strong>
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
                          onClick={() => handleStatusChange(order.id, ns)}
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
