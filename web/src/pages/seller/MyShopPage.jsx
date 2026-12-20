import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera,
  Edit3,
  Package,
  Plus,
  RefreshCw,
  Store,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import ConfirmModal from '../../components/ConfirmModal';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useMyShopData } from '../../hooks/useMyShopData';
import { authService } from '../../services/authService';
import { bookService } from '../../services/bookService';
import { cloudinaryService } from '../../services/cloudinaryService';
import { formatPrice } from '../../utils/currency';

export default function MyShopPage() {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const shop = useMyShopData();

  const [showEditNameModal, setShowEditNameModal] = useState(false);
  const [newShopName, setNewShopName] = useState('');
  const [bookToDelete, setBookToDelete] = useState(null);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (user) setNewShopName(user.shopName || user.name || 'Shop của tôi');
  }, [user]);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUpdating(true);
    try {
      const url = await cloudinaryService.uploadShopAvatar(file);
      await authService.updateShopAvatarUrl(user.id, url);
      await refreshUser();
      showToast('Đã cập nhật ảnh shop!', 'success');
    } catch (err) {
      showToast(err.message || 'Tải ảnh shop thất bại', 'error');
    } finally {
      setUpdating(false);
    }
  };

  const handleSaveShopName = async () => {
    if (!newShopName.trim() || !user) return;
    setUpdating(true);
    try {
      await authService.updateShopName(user.id, newShopName.trim());
      await refreshUser();
      await shop.reload();
      setShowEditNameModal(false);
      showToast('Đã đổi tên shop!', 'success');
    } catch (err) {
      showToast(err.message || 'Lỗi đổi tên shop', 'error');
    } finally {
      setUpdating(false);
    }
  };

  const handleDeleteBook = async () => {
    if (!bookToDelete) return;
    setUpdating(true);
    try {
      await bookService.deleteBook(bookToDelete.id);
      setBookToDelete(null);
      await shop.reload();
      showToast('Đã xóa sách', 'success');
    } catch (err) {
      showToast(err.message || 'Xóa sách thất bại', 'error');
    } finally {
      setUpdating(false);
    }
  };

  const shopDisplayName = user?.shopName?.trim() || user?.name || 'Shop của tôi';
  const shopAvatar = user?.shopAvatarUrl || user?.avatarUrl;

  return (
    <div>
      <PageHeader
        title="Quản lý Shop"
        right={
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="icon-btn" title="Làm mới" onClick={shop.reload}>
              <RefreshCw size={18} />
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => navigate('/my-shop/books/new')}
            >
              <Plus size={16} /> Thêm sách
            </button>
          </div>
        }
      />

      {/* Shop Header */}
      <div
        className="card"
        style={{
          padding: 20,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          marginBottom: 20,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ position: 'relative' }}>
            {shopAvatar ? (
              <img
                src={shopAvatar}
                alt={shopDisplayName}
                style={{ width: 68, height: 68, borderRadius: '50%', objectFit: 'cover' }}
              />
            ) : (
              <div
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: '50%',
                  background: 'var(--surface-variant)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Store size={28} color="var(--primary)" />
              </div>
            )}
            <label
              title="Đổi ảnh shop"
              style={{
                position: 'absolute',
                bottom: 0,
                right: 0,
                width: 26,
                height: 26,
                borderRadius: '50%',
                background: 'var(--primary)',
                color: 'var(--on-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <Camera size={13} />
              <input type="file" accept="image/*" hidden onChange={handleAvatarUpload} disabled={updating} />
            </label>
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h2 className="font-serif" style={{ margin: 0 }}>
                {shopDisplayName}
              </h2>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setShowEditNameModal(true)}
                title="Đổi tên shop"
              >
                <Edit3 size={15} />
              </button>
            </div>
            <div style={{ fontSize: '0.86rem', color: 'var(--on-surface-variant)' }}>
              {shop.myBooks.length} sản phẩm · {shop.totalSold} cuốn đã bán
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => navigate('/my-shop/orders')}
          >
            <Package size={16} /> Đơn hàng ({shop.newOrdersCount} mới)
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => navigate('/my-shop/revenue')}
          >
            <TrendingUp size={16} /> Chi tiết doanh thu
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 14,
          marginBottom: 24,
        }}
      >
        <div className="card" style={{ padding: 16 }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--on-surface-variant)' }}>Tổng doanh thu</div>
          <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--primary)', marginTop: 4 }}>
            {formatPrice(shop.totalRevenue)}
          </div>
        </div>
        <div className="card" style={{ padding: 16 }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--on-surface-variant)' }}>Đã thu (Đã giao)</div>
          <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--success)', marginTop: 4 }}>
            {formatPrice(shop.deliveredRevenue)}
          </div>
        </div>
        <div className="card" style={{ padding: 16 }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--on-surface-variant)' }}>Đang chờ xử lý</div>
          <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--warning)', marginTop: 4 }}>
            {formatPrice(shop.pendingRevenue)}
          </div>
        </div>
        <div className="card" style={{ padding: 16 }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--on-surface-variant)' }}>Bán hôm nay</div>
          <div style={{ fontSize: '1.3rem', fontWeight: 800, marginTop: 4 }}>{shop.soldToday} cuốn</div>
        </div>
      </div>

      {/* Books List */}
      <div className="section-heading">
        <h2>Sách của shop ({shop.myBooks.length})</h2>
      </div>

      {shop.loading ? (
        <LoadingScreen />
      ) : shop.myBooks.length === 0 ? (
        <div className="empty-box">
          <p>Bạn chưa đăng cuốn sách nào.</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate('/my-shop/books/new')}
          >
            Đăng bán sách đầu tiên
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {shop.myBooks.map((book) => (
            <div
              key={book.id}
              className="card"
              style={{
                padding: 14,
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                flexWrap: 'wrap',
              }}
            >
              <img
                src={book.imageUrl || ''}
                alt={book.title}
                style={{
                  width: 56,
                  height: 78,
                  objectFit: 'cover',
                  borderRadius: 8,
                  background: 'var(--surface-variant)',
                }}
              />
              <div style={{ flex: 1, minWidth: 180 }}>
                <div style={{ fontWeight: 700 }}>{book.title}</div>
                <div style={{ fontSize: '0.84rem', color: 'var(--on-surface-variant)' }}>
                  {book.author} · {book.category}
                </div>
                <div style={{ display: 'flex', gap: 12, marginTop: 4, fontSize: '0.86rem', flexWrap: 'wrap' }}>
                  <strong style={{ color: 'var(--primary)' }}>{formatPrice(book.price)}</strong>
                  <span>Kho: {book.stock}</span>
                  <span>Đã bán: {shop.bookSoldCounts[book.id] || 0}</span>
                  <span>Doanh thu: {formatPrice(shop.bookRevenues[book.id] || 0)}</span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={() => navigate(`/my-shop/books/edit/${encodeURIComponent(book.id)}`)}
                >
                  <Edit3 size={14} /> Sửa
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => setBookToDelete(book)}
                >
                  <Trash2 size={14} /> Xóa
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={showEditNameModal}
        title="Đổi tên Shop"
        confirmLabel="Lưu thay đổi"
        loading={updating}
        onConfirm={handleSaveShopName}
        onCancel={() => setShowEditNameModal(false)}
      >
        <input
          type="text"
          className="input"
          value={newShopName}
          onChange={(e) => setNewShopName(e.target.value)}
          placeholder="Tên shop mới"
        />
      </ConfirmModal>

      <ConfirmModal
        open={Boolean(bookToDelete)}
        title="Xác nhận xóa"
        message={`Bạn có chắc chắn muốn xóa cuốn sách '${bookToDelete?.title}' này không?`}
        confirmLabel="Xóa"
        danger
        loading={updating}
        onConfirm={handleDeleteBook}
        onCancel={() => setBookToDelete(null)}
      />
    </div>
  );
}
