import PaymentInfo from '../../components/PaymentInfo';
import { paymentLabel } from '../../config/payment';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../../components/PageHeader';
import ConfirmModal from '../../components/ConfirmModal';
import { LoadingScreen } from '../../components/RouteGuards';
import { useAuth } from '../../contexts/AuthContext';
import { orderService } from '../../services/orderService';
import { isCancelledStatus, isCompletedStatus, OrderStatus } from '../../utils/constants';
import { formatDateTime, formatPrice } from '../../utils/currency';

export function statusChipClass(status = '') {
  if (isCompletedStatus(status)) return 'chip chip-completed';
  if (isCancelledStatus(status)) return 'chip chip-cancelled';
  if (status.trim().toLowerCase() === OrderStatus.SHIPPING.toLowerCase()) return 'chip chip-shipping';
  return 'chip chip-pending';
}

export default function OrderHistoryPage() {
  const navigate = useNavigate();
  const { firebaseUser } = useAuth();
  const [orders, setOrders] = useState([]);
  const [selectedStatus, setSelectedStatus] = useState('Tất cả');
  const [loading, setLoading] = useState(true);
  const [cancelId, setCancelId] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const handleCancel = async () => {
    setCancelling(true);
    try {
      await orderService.cancelUnpaidOrder(cancelId);
      setOrders(await orderService.getOrdersByUser(firebaseUser.uid));
    } catch (err) {
      window.alert(err.message || 'Không hủy được đơn');
    } finally {
      setCancelling(false);
      setCancelId(null);
    }
  };

  useEffect(() => {
    if (!firebaseUser?.uid) return;
    setLoading(true);
    orderService
      .getOrdersByUser(firebaseUser.uid)
      .then(setOrders)
      .finally(() => setLoading(false));
  }, [firebaseUser?.uid]);

  const filtered =
    selectedStatus === 'Tất cả'
      ? orders
      : orders.filter((o) => o.status === selectedStatus);

  return (
    <div style={{ maxWidth: 800, margin: '0 auto' }}>
      <PageHeader title="Lịch sử đơn hàng" />

      <div className="pills-row" style={{ marginBottom: 18 }}>
        {['Tất cả', ...OrderStatus.ALL].map((st) => (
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

      <ConfirmModal
        open={Boolean(cancelId)}
        title="Hủy đơn này?"
        message="Nếu bạn đã chuyển khoản, đừng hủy. Hãy chờ admin xác nhận."
        confirmLabel="Hủy đơn"
        cancelLabel="Giữ lại"
        danger
        loading={cancelling}
        onConfirm={handleCancel}
        onCancel={() => setCancelId(null)}
      />

      {loading ? (
        <LoadingScreen />
      ) : filtered.length === 0 ? (
        <div className="empty-box">Chưa có đơn hàng nào.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filtered.map((order) => (
            <div key={order.id} className="card" style={{ padding: 18 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                  marginBottom: 12,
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

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 12 }}>
                {(order.items || []).map((item) => (
                  <div
                    key={item.bookId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      cursor: 'pointer',
                    }}
                    onClick={() => navigate(`/book/${encodeURIComponent(item.bookId)}`)}
                  >
                    <img
                      src={item.imageUrl || ''}
                      alt={item.title}
                      style={{
                        width: 44,
                        height: 62,
                        objectFit: 'cover',
                        borderRadius: 6,
                        background: 'var(--surface-variant)',
                      }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600 }}>{item.title}</div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--on-surface-variant)' }}>
                        {item.shopName} · SL: {item.quantity}
                      </div>
                    </div>
                    <strong>{formatPrice(item.price * item.quantity)}</strong>
                  </div>
                ))}
              </div>

              {order.shippingAddress && (
                <div
                  style={{
                    fontSize: '0.84rem',
                    color: 'var(--on-surface-variant)',
                    paddingTop: 10,
                    borderTop: '1px solid var(--border)',
                    marginBottom: 8,
                  }}
                >
                  Giao đến: {order.shippingAddress.fullName} ({order.shippingAddress.phoneNumber}) -{' '}
                  {order.shippingAddress.addressDetail}, {order.shippingAddress.city}
                </div>
              )}

              {order.status === OrderStatus.PENDING_PAYMENT && <PaymentInfo order={order} orders={orders} />}
              {order.status === OrderStatus.PENDING_PAYMENT && (
                <div style={{ textAlign: 'right', margin: '8px 0' }}>
                  <button type="button" className="btn btn-sm btn-danger" onClick={() => setCancelId(order.id)}>
                    Hủy đơn
                  </button>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--on-surface-variant)', fontSize: '0.88rem' }}>
                  Thanh toán: {paymentLabel(order.paymentMethod)}
                </span>
                <div>
                  Tổng cộng:{' '}
                  <strong style={{ color: 'var(--primary)', fontSize: '1.08rem' }}>
                    {formatPrice(order.totalPrice)}
                  </strong>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
