import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CreditCard, Store } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { useAuth } from '../../contexts/AuthContext';
import { useCart } from '../../contexts/CartContext';
import { useToast } from '../../contexts/ToastContext';
import { addressService } from '../../services/addressService';
import { bookService } from '../../services/bookService';
import { orderService } from '../../services/orderService';
import { calculateShippingFeeForItems } from '../../utils/constants';
import { formatPrice } from '../../utils/currency';
import { Validator } from '../../utils/validator';

export default function CheckoutPage() {
  const [searchParams] = useSearchParams();
  const buyNowBookId = searchParams.get('bookId');
  const buyNowQuantity = Math.max(1, Number(searchParams.get('quantity') || 1));

  const navigate = useNavigate();
  const { firebaseUser } = useAuth();
  const { cartItems, loading: cartLoading, refreshCart } = useCart();
  const { showToast } = useToast();

  const [buyNowBook, setBuyNowBook] = useState(null);
  const [bookLoading, setBookLoading] = useState(Boolean(buyNowBookId));

  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [addressDetail, setAddressDetail] = useState('');
  const [city, setCity] = useState('');
  const [selectedPayment, setSelectedPayment] = useState('cod');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    addressService.getAddresses().then((list) => {
      const def = list.find((a) => a.isDefault) || list[0];
      if (def) {
        setFullName(def.fullName || '');
        setPhoneNumber(def.phoneNumber || '');
        setAddressDetail(def.addressDetail || '');
        setCity(def.city || '');
      }
    });
  }, []);

  useEffect(() => {
    if (!buyNowBookId) {
      setBuyNowBook(null);
      setBookLoading(false);
      return;
    }
    setBookLoading(true);
    bookService
      .getBookById(buyNowBookId)
      .then(setBuyNowBook)
      .finally(() => setBookLoading(false));
  }, [buyNowBookId]);

  const checkoutItems = useMemo(() => {
    const uid = firebaseUser?.uid;
    if (buyNowBookId && buyNowBook) {
      const isOwn = uid && buyNowBook.ownerId === uid;
      const safeQty = !isOwn && buyNowBook.stock > 0 ? Math.min(buyNowQuantity, buyNowBook.stock) : 0;
      if (safeQty <= 0) return [];
      return [
        {
          bookId: buyNowBook.id,
          title: buyNowBook.title,
          price: buyNowBook.price,
          imageUrl: buyNowBook.imageUrl || null,
          quantity: safeQty,
          author: buyNowBook.author,
          ownerId: buyNowBook.ownerId,
          shopName: buyNowBook.shopName,
          stock: buyNowBook.stock,
          isSelected: true,
        },
      ];
    }
    if (!buyNowBookId) {
      return cartItems.filter(
        (i) =>
          i.isSelected &&
          i.stock > 0 &&
          i.quantity >= 1 &&
          i.quantity <= i.stock &&
          (!uid || i.ownerId !== uid)
      );
    }
    return [];
  }, [buyNowBookId, buyNowBook, buyNowQuantity, cartItems, firebaseUser?.uid]);

  const subtotal = checkoutItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const shopCount = useMemo(() => {
    return new Set(checkoutItems.map((i) => (i.ownerId || '').trim() || '__unknown__')).size;
  }, [checkoutItems]);
  const shipping = calculateShippingFeeForItems(checkoutItems);
  const total = subtotal + shipping;

  const isDataLoading = buyNowBookId ? bookLoading : cartLoading;

  const handleConfirm = async (e) => {
    e.preventDefault();
    const phoneErr = Validator.validatePhone(phoneNumber);
    if (!fullName.trim() || !addressDetail.trim() || !city.trim()) {
      return showToast('Vui lòng nhập đầy đủ họ tên, địa chỉ và tỉnh/thành phố', 'error');
    }
    if (phoneErr) return showToast(phoneErr, 'error');

    setSubmitting(true);
    try {
      const createdOrders = await orderService.processCheckout({
        checkoutItems,
        isBuyNow: Boolean(buyNowBookId),
        address: {
          fullName: fullName.trim(),
          phoneNumber: phoneNumber.trim(),
          addressDetail: addressDetail.trim(),
          city: city.trim(),
        },
        paymentMethod: selectedPayment,
      });
      await refreshCart();
      const idsParam = createdOrders.map((o) => o.id).join(',');
      navigate(`/thank-you/${encodeURIComponent(idsParam)}`, { replace: true });
    } catch (err) {
      showToast(err.message || 'Đặt hàng thất bại', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (isDataLoading && checkoutItems.length === 0) return <LoadingScreen />;

  if (checkoutItems.length === 0) {
    return (
      <div>
        <PageHeader title="Thanh toán" />
        <div className="empty-box">
          <p>Không có sản phẩm hợp lệ để thanh toán.</p>
          <button type="button" className="btn btn-primary" onClick={() => navigate(-1)}>
            Quay lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Thanh toán" />

      <form
        onSubmit={handleConfirm}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 20,
          alignItems: 'start',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Address */}
          <div className="card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 className="font-serif" style={{ margin: 0 }}>
                Địa chỉ giao hàng
              </h3>
              <Link to="/addresses" style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--primary)' }}>
                Sổ địa chỉ →
              </Link>
            </div>

            <div className="field-group">
              <label className="field-label">Họ và tên người nhận</label>
              <input
                type="text"
                className="input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nguyễn Văn A"
              />
            </div>

            <div className="field-group">
              <label className="field-label">Số điện thoại</label>
              <input
                type="tel"
                className="input"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="09xxxxxxxx"
              />
            </div>

            <div className="field-group">
              <label className="field-label">Địa chỉ chi tiết</label>
              <input
                type="text"
                className="input"
                value={addressDetail}
                onChange={(e) => setAddressDetail(e.target.value)}
                placeholder="Số nhà, đường, phường/xã"
              />
            </div>

            <div className="field-group" style={{ marginBottom: 0 }}>
              <label className="field-label">Tỉnh / Thành phố</label>
              <input
                type="text"
                className="input"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="TP. Hồ Chí Minh"
              />
            </div>
          </div>

          {/* Payment */}
          <div className="card" style={{ padding: 20 }}>
            <h3 className="font-serif" style={{ margin: '0 0 14px' }}>
              Phương thức thanh toán
            </h3>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: 12,
                borderRadius: 12,
                border: '1px solid var(--primary)',
                background: 'color-mix(in srgb, var(--tertiary) 14%, transparent)',
                cursor: 'pointer',
                marginBottom: 10,
              }}
            >
              <input
                type="radio"
                name="payment"
                checked={selectedPayment === 'cod'}
                onChange={() => setSelectedPayment('cod')}
              />
              <CreditCard size={20} color="var(--primary)" />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>Tiền mặt khi nhận hàng (COD)</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--on-surface-variant)' }}>
                  Thanh toán khi giao hàng
                </div>
              </div>
            </label>

            {[
              ['momo', 'Ví điện tử MoMo', 'Chuyển khoản qua ví MoMo'],
            ].map(([value, title, sub]) => (
              <label
                key={value}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: 12,
                  borderRadius: 12,
                  border: `1px solid var(${selectedPayment === value ? '--primary' : '--border'})`,
                  cursor: 'pointer',
                  marginBottom: 10,
                }}
              >
                <input
                  type="radio"
                  name="payment"
                  checked={selectedPayment === value}
                  onChange={() => setSelectedPayment(value)}
                />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{title}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--on-surface-variant)' }}>{sub}</div>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Order Summary */}
        <div className="card" style={{ padding: 20, position: 'sticky', top: 88 }}>
          <h3 className="font-serif" style={{ margin: '0 0 14px' }}>
            Chi tiết đơn hàng
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 16 }}>
            {checkoutItems.map((item) => (
              <div key={item.bookId} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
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
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: '0.9rem',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.title}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', color: 'var(--primary)' }}>
                    <Store size={12} /> {item.shopName}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)' }}>
                    Số lượng: {item.quantity}
                  </div>
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                  {formatPrice(item.price * item.quantity)}
                </div>
              </div>
            ))}
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ color: 'var(--on-surface-variant)' }}>Tiền hàng</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ color: 'var(--on-surface-variant)' }}>Phí vận chuyển</span>
              <span>{formatPrice(shipping)}</span>
            </div>
            {shopCount > 1 && (
              <p style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)', margin: '6px 0 10px' }}>
                Sản phẩm từ {shopCount} shop sẽ được tách thành {shopCount} đơn hàng riêng (phí ship tính theo từng shop).
              </p>
            )}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                margin: '12px 0 18px',
              }}
            >
              <strong>Tổng thanh toán</strong>
              <strong style={{ fontSize: '1.35rem', color: 'var(--primary)' }}>
                {formatPrice(total)}
              </strong>
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
            {submitting ? 'Đang xử lý...' : 'XÁC NHẬN ĐẶT HÀNG'}
          </button>
        </div>
      </form>
    </div>
  );
}
