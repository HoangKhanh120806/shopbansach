import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingCart, Store, Trash2 } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { useAuth } from '../../contexts/AuthContext';
import { useCart } from '../../contexts/CartContext';
import { useToast } from '../../contexts/ToastContext';
import { cartService } from '../../services/cartService';
import { calculateShippingFeeForItems } from '../../utils/constants';
import { formatPrice } from '../../utils/currency';

export default function CartPage() {
  const navigate = useNavigate();
  const { firebaseUser } = useAuth();
  const { cartItems, loading, refreshCart } = useCart();
  const { showToast } = useToast();

  const selectableItems = useMemo(
    () =>
      cartItems.filter(
        (i) => i.stock > 0 && (!firebaseUser?.uid || i.ownerId !== firebaseUser.uid)
      ),
    [cartItems, firebaseUser?.uid]
  );

  const selectedItems = useMemo(
    () => selectableItems.filter((i) => i.isSelected && i.quantity >= 1 && i.quantity <= i.stock),
    [selectableItems]
  );

  const allSelected =
    selectableItems.length > 0 && selectableItems.every((i) => i.isSelected);

  const subtotal = selectedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const shipping = calculateShippingFeeForItems(selectedItems);
  const total = subtotal + shipping;

  const handleToggleAll = async () => {
    try {
      await cartService.toggleAllSelection(!allSelected);
      await refreshCart();
    } catch (err) {
      showToast(err.message || 'Lỗi cập nhật giỏ hàng', 'error');
    }
  };

  const handleToggleItem = async (item) => {
    try {
      await cartService.toggleSelection(item.bookId, !item.isSelected);
      await refreshCart();
    } catch (err) {
      showToast(err.message || 'Lỗi cập nhật giỏ hàng', 'error');
    }
  };

  const handleQtyChange = async (item, nextQty) => {
    if (item.stock <= 0) return showToast(`"${item.title}" đã hết hàng`, 'error');
    const clamped = Math.max(1, Math.min(nextQty, item.stock));
    try {
      await cartService.updateQuantity(item.bookId, clamped);
      await refreshCart();
    } catch (err) {
      showToast(err.message || 'Không thể cập nhật số lượng', 'error');
    }
  };

  const handleRemove = async (bookId) => {
    try {
      await cartService.removeFromCart(bookId);
      await refreshCart();
      showToast('Đã xóa khỏi giỏ hàng', 'success');
    } catch (err) {
      showToast(err.message || 'Xóa sản phẩm thất bại', 'error');
    }
  };

  if (!firebaseUser) {
    return (
      <div>
        <PageHeader title="Giỏ hàng" backTo="/" />
        <div className="empty-box">
          <ShoppingCart size={36} style={{ marginBottom: 8 }} />
          <p>Đăng nhập để quản lý giỏ hàng của bạn.</p>
          <Link to="/login" className="btn btn-primary">
            Đăng nhập ngay
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Giỏ hàng"
        backTo="/"
        right={
          cartItems.length > 0 && (
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={async () => {
                await cartService.clearCart();
                await refreshCart();
                showToast('Đã xóa toàn bộ giỏ hàng', 'success');
              }}
            >
              Xóa tất cả
            </button>
          )
        }
      />

      {loading && cartItems.length === 0 ? (
        <LoadingScreen />
      ) : cartItems.length === 0 ? (
        <div className="empty-box">
          <p>Giỏ hàng của bạn đang trống.</p>
          <Link to="/" className="btn btn-primary">
            Tiếp tục mua sắm
          </Link>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: 20,
            alignItems: 'start',
          }}
        >
          {/* Items List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, gridColumn: 'span 1' }}>
            <div
              className="card"
              style={{
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <input
                type="checkbox"
                checked={allSelected}
                onChange={handleToggleAll}
                style={{ width: 18, height: 18, cursor: 'pointer' }}
              />
              <span style={{ fontWeight: 600 }}>
                Chọn tất cả ({selectableItems.length} sản phẩm hợp lệ)
              </span>
            </div>

            {cartItems.map((item) => {
              const outOfStock = Number(item.stock) <= 0;
              return (
                <div
                  key={item.bookId}
                  className="card"
                  style={{
                    padding: 14,
                    display: 'flex',
                    gap: 12,
                    alignItems: 'center',
                    opacity: outOfStock ? 0.6 : 1,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(item.isSelected) && !outOfStock}
                    disabled={outOfStock}
                    onChange={() => handleToggleItem(item)}
                    style={{ width: 18, height: 18, cursor: 'pointer' }}
                  />
                  <img
                    src={item.imageUrl || ''}
                    alt={item.title}
                    onClick={() => navigate(`/book/${encodeURIComponent(item.bookId)}`)}
                    style={{
                      width: 60,
                      height: 84,
                      objectFit: 'cover',
                      borderRadius: 8,
                      background: 'var(--surface-variant)',
                      cursor: 'pointer',
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 700,
                        cursor: 'pointer',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      onClick={() => navigate(`/book/${encodeURIComponent(item.bookId)}`)}
                    >
                      {item.title}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: '0.8rem',
                        color: 'var(--primary)',
                        marginTop: 2,
                      }}
                    >
                      <Store size={12} /> {item.shopName || 'Shop'}
                    </div>
                    <div style={{ fontWeight: 700, color: 'var(--primary)', marginTop: 4 }}>
                      {formatPrice(item.price)}
                    </div>
                    {outOfStock ? (
                      <div style={{ color: 'var(--danger)', fontSize: '0.8rem', fontWeight: 600 }}>
                        Đã hết hàng
                      </div>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 30, height: 30 }}
                          disabled={item.quantity <= 1}
                          onClick={() => handleQtyChange(item, item.quantity - 1)}
                        >
                          <Minus size={14} />
                        </button>
                        <span style={{ minWidth: 24, textAlign: 'center', fontWeight: 700 }}>
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 30, height: 30 }}
                          disabled={item.quantity >= item.stock}
                          onClick={() => handleQtyChange(item, item.quantity + 1)}
                        >
                          <Plus size={14} />
                        </button>
                        <span style={{ fontSize: '0.78rem', color: 'var(--on-surface-variant)' }}>
                          (Còn {item.stock})
                        </span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className="icon-btn"
                    title="Xóa"
                    onClick={() => handleRemove(item.bookId)}
                    style={{ color: 'var(--danger)' }}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Summary */}
          <div className="card" style={{ padding: 20, position: 'sticky', top: 88 }}>
            <h3 className="font-serif" style={{ margin: '0 0 14px' }}>
              Tóm tắt đơn hàng
            </h3>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ color: 'var(--on-surface-variant)' }}>
                Tiền hàng ({selectedItems.length} sản phẩm)
              </span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ color: 'var(--on-surface-variant)' }}>Phí vận chuyển ước tính</span>
              <span>{formatPrice(shipping)}</span>
            </div>
            <div
              style={{
                borderTop: '1px solid var(--border)',
                paddingTop: 12,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 18,
              }}
            >
              <strong>Tổng thanh toán</strong>
              <strong style={{ fontSize: '1.3rem', color: 'var(--primary)' }}>
                {formatPrice(total)}
              </strong>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-full"
              disabled={selectedItems.length === 0}
              onClick={() => navigate('/checkout')}
            >
              Tiến hành thanh toán
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
