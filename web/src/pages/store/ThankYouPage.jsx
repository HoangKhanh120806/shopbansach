import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { LoadingScreen } from '../../components/RouteGuards';
import { orderService } from '../../services/orderService';
import { formatPrice } from '../../utils/currency';
import PaymentInfo from '../../components/PaymentInfo';

export default function ThankYouPage() {
  const { orderIds } = useParams();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ids = decodeURIComponent(orderIds || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    Promise.all([...new Set(ids)].map((id) => orderService.getOrderById(id)))
      .then((res) => setOrders(res.filter(Boolean)))
      .finally(() => setLoading(false));
  }, [orderIds]);

  if (loading) return <LoadingScreen label="Đang tải thông tin đơn hàng..." />;

  if (orders.length === 0) {
    return (
      <div className="empty-box" style={{ maxWidth: 500, margin: '40px auto' }}>
        <p>Không tìm thấy thông tin đơn hàng.</p>
        <Link to="/" className="btn btn-primary">
          Quay về trang chủ
        </Link>
      </div>
    );
  }

  const totalCombined = orders.reduce((sum, o) => sum + Number(o.totalPrice || 0), 0);

  return (
    <div style={{ maxWidth: 640, margin: '20px auto', textAlign: 'center' }}>
      <CheckCircle2 size={54} color="var(--success)" style={{ marginBottom: 12 }} />
      <h1 className="font-serif" style={{ margin: '0 0 8px', fontSize: '2.2rem', color: 'var(--primary)' }}>
        Cảm ơn
      </h1>
      <p style={{ margin: '0 0 28px', color: 'var(--on-surface-variant)' }}>
        {orders.some((o) => o.paymentMethod === 'momo')
          ? 'Đơn đang chờ thanh toán. Vui lòng chuyển khoản trong 24 giờ để đơn được gửi đến shop.'
          : orders.length > 1
          ? `${orders.length} đơn hàng theo từng shop đã được ghi nhận, đang chờ shop xác nhận.`
          : 'Đơn hàng của bạn đã được ghi nhận, đang chờ shop xác nhận.'}
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, textAlign: 'left', marginBottom: 24 }}>
        {orders.map((order) => (
          <div key={order.id} className="card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
              <strong>Mã đơn hàng: #{order.id.slice(-8).toUpperCase()}</strong>
              <span className="chip chip-pending">{order.status}</span>
            </div>
            {(order.items || []).map((item) => (
              <div
                key={item.bookId}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '6px 0',
                  borderBottom: '1px solid var(--border)',
                  fontSize: '0.92rem',
                }}
              >
                <span>
                  {item.title} × {item.quantity}
                </span>
                <strong>{formatPrice(item.price * item.quantity)}</strong>
              </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12 }}>
              <span style={{ color: 'var(--on-surface-variant)' }}>Tổng đơn hàng (gồm ship)</span>
              <strong style={{ color: 'var(--primary)' }}>{formatPrice(order.totalPrice)}</strong>
            </div>
          </div>
        ))}
      </div>

      {orders.length > 1 && (
        <div className="card" style={{ padding: 16, marginBottom: 20 }}>
          Tổng thanh toán tất cả đơn: <strong>{formatPrice(totalCombined)}</strong>
        </div>
      )}

      <div style={{ marginBottom: 20 }}>
        <PaymentInfo order={orders[0]} orders={orders} />
      </div>

      <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Link to="/orders" className="btn btn-outline">
          Xem lịch sử đơn hàng
        </Link>
        <Link to="/" className="btn btn-primary">
          Tiếp tục mua sắm
        </Link>
      </div>
    </div>
  );
}
