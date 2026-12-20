import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  History,
  Hourglass,
  LogOut,
  MessageCircle,
  Moon,
  Settings,
  Shield,
  Store,
  User as UserIcon,
} from 'lucide-react';
import ConfirmModal from '../../components/ConfirmModal';
import { LoadingScreen } from '../../components/RouteGuards';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../../contexts/ToastContext';
import { authService } from '../../services/authService';
import { UserRole } from '../../utils/constants';

export default function ProfilePage() {
  const navigate = useNavigate();
  const { firebaseUser, user, loading, refreshUser, logout } = useAuth();
  const { isDarkTheme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [showSellerModal, setShowSellerModal] = useState(false);
  const [shopNameInput, setShopNameInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setShopNameInput(user.shopName || user.name || '');
    }
  }, [user]);

  if (loading) return <LoadingScreen />;

  if (!firebaseUser) {
    return (
      <div className="empty-box" style={{ maxWidth: 480, margin: '40px auto' }}>
        <h2 className="font-serif" style={{ color: 'var(--primary)' }}>
          Chào mừng bạn
        </h2>
        <p>Đăng nhập để quản lý hồ sơ, đơn hàng và cửa hàng của bạn.</p>
        <Link to="/login" className="btn btn-primary">
          Đăng nhập ngay
        </Link>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="empty-box" style={{ maxWidth: 480, margin: '40px auto' }}>
        <p style={{ color: 'var(--danger)' }}>Không thể tải hồ sơ người dùng</p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
          <button type="button" className="btn btn-primary" onClick={refreshUser}>
            Thử lại
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={async () => {
              await logout();
              navigate('/login', { replace: true });
            }}
          >
            Đăng xuất
          </button>
        </div>
      </div>
    );
  }

  const handleRequestSeller = async () => {
    if (!shopNameInput.trim()) return showToast('Vui lòng nhập tên Shop', 'error');
    setSubmitting(true);
    try {
      await authService.requestSellerRole(shopNameInput.trim());
      await refreshUser();
      setShowSellerModal(false);
      showToast('Yêu cầu đã được gửi!', 'success');
    } catch (err) {
      showToast(err.message || 'Lỗi gửi yêu cầu', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <div style={{ textAlign: 'center', margin: '18px 0 28px' }}>
        <div
          style={{
            width: 112,
            height: 112,
            borderRadius: 24,
            margin: '0 auto 14px',
            overflow: 'hidden',
            background: 'var(--surface-variant)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {user.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <UserIcon size={48} color="var(--on-surface-variant)" />
          )}
        </div>
        <h1 className="font-serif" style={{ margin: '0 0 6px', fontSize: '1.8rem', color: 'var(--primary)' }}>
          {user.name}
        </h1>
        <div style={{ color: 'var(--on-surface-variant)' }}>
          Thành viên Cozy Reads từ {user.memberSince || '2024'}
        </div>
      </div>

      <div className="menu-list">
        <button type="button" className="menu-row" onClick={() => navigate('/chats')}>
          <MessageCircle size={20} color="var(--primary)" />
          <span style={{ flex: 1 }}>Tin nhắn của tôi</span>
          <ChevronRight size={18} color="var(--on-surface-variant)" />
        </button>

        <button type="button" className="menu-row" onClick={() => navigate('/orders')}>
          <History size={20} color="var(--primary)" />
          <span style={{ flex: 1 }}>Lịch sử đơn hàng</span>
          <ChevronRight size={18} color="var(--on-surface-variant)" />
        </button>

        <button type="button" className="menu-row" onClick={() => navigate('/settings')}>
          <Settings size={20} color="var(--primary)" />
          <span style={{ flex: 1 }}>Cài đặt tài khoản</span>
          <ChevronRight size={18} color="var(--on-surface-variant)" />
        </button>

        {(user.role === UserRole.SELLER || user.role === UserRole.ADMIN) && (
          <button type="button" className="menu-row" onClick={() => navigate('/my-shop')}>
            <Store size={20} color="var(--primary)" />
            <span style={{ flex: 1, fontWeight: 700, color: 'var(--primary)' }}>
              Quản lý Shop của tôi
            </span>
            <ChevronRight size={18} color="var(--on-surface-variant)" />
          </button>
        )}

        {user.role === UserRole.PENDING_SELLER && (
          <button
            type="button"
            className="menu-row"
            onClick={() => showToast('Vui lòng chờ Admin phê duyệt', 'info')}
          >
            <Hourglass size={20} color="var(--warning)" />
            <span style={{ flex: 1, color: 'var(--warning)' }}>Yêu cầu đang chờ duyệt</span>
          </button>
        )}

        {user.role === UserRole.USER && (
          <button type="button" className="menu-row" onClick={() => setShowSellerModal(true)}>
            <Store size={20} color="var(--primary)" />
            <span style={{ flex: 1, fontWeight: 700, color: 'var(--primary)' }}>
              Đăng ký bán hàng ngay
            </span>
            <ChevronRight size={18} color="var(--on-surface-variant)" />
          </button>
        )}

        {user.role === UserRole.ADMIN && (
          <button type="button" className="menu-row" onClick={() => navigate('/admin')}>
            <Shield size={20} color="var(--info)" />
            <span style={{ flex: 1, fontWeight: 700, color: 'var(--info)' }}>
              Trang quản trị Admin
            </span>
            <ChevronRight size={18} color="var(--on-surface-variant)" />
          </button>
        )}

        <div className="menu-row" style={{ cursor: 'default' }}>
          <Moon size={20} color="var(--primary)" />
          <span style={{ flex: 1 }}>Chế độ tối</span>
          <input
            type="checkbox"
            checked={isDarkTheme}
            onChange={toggleTheme}
            style={{ width: 20, height: 20, cursor: 'pointer' }}
          />
        </div>

        <button
          type="button"
          className="menu-row"
          style={{ color: 'var(--danger)' }}
          onClick={async () => {
            await logout();
            navigate('/login', { replace: true });
          }}
        >
          <LogOut size={20} />
          <span style={{ flex: 1, fontWeight: 600 }}>Đăng xuất</span>
        </button>
      </div>

      <ConfirmModal
        open={showSellerModal}
        title="Đăng ký bán hàng"
        message="Nhập tên cửa hàng của bạn để gửi yêu cầu tới Admin:"
        confirmLabel="Gửi yêu cầu"
        loading={submitting}
        onConfirm={handleRequestSeller}
        onCancel={() => setShowSellerModal(false)}
      >
        <input
          type="text"
          className="input"
          value={shopNameInput}
          onChange={(e) => setShopNameInput(e.target.value)}
          placeholder="Tên Shop"
        />
      </ConfirmModal>
    </div>
  );
}
