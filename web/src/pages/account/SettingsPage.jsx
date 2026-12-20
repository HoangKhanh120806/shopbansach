import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Hourglass, MapPin, Store, Trash2, User } from 'lucide-react';
import ConfirmModal from '../../components/ConfirmModal';
import PageHeader from '../../components/PageHeader';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { authService } from '../../services/authService';
import { UserRole } from '../../utils/constants';

export default function SettingsPage() {
  const navigate = useNavigate();
  const { user, refreshUser, logout } = useAuth();
  const { showToast } = useToast();

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [showSellerModal, setShowSellerModal] = useState(false);
  const [shopNameInput, setShopNameInput] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (user) setShopNameInput(user.shopName || user.name || '');
  }, [user]);

  const handleDeleteAccount = async () => {
    if (!deletePassword.trim()) return showToast('Vui lòng nhập mật khẩu', 'error');
    setProcessing(true);
    try {
      await authService.deleteAccount(deletePassword);
      await logout();
      showToast('Đã xóa tài khoản thành công', 'success');
      navigate('/login', { replace: true });
    } catch (err) {
      showToast(err.message || 'Xóa tài khoản thất bại', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleRequestSeller = async () => {
    if (!shopNameInput.trim()) return showToast('Vui lòng nhập tên Shop', 'error');
    setProcessing(true);
    try {
      await authService.requestSellerRole(shopNameInput.trim());
      await refreshUser();
      setShowSellerModal(false);
      showToast('Yêu cầu đã được gửi! Vui lòng chờ Admin duyệt.', 'success');
    } catch (err) {
      showToast(err.message || 'Lỗi gửi yêu cầu', 'error');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <PageHeader title="Cài đặt tài khoản" />

      <div className="menu-list">
        <button type="button" className="menu-row" onClick={() => navigate('/edit-profile')}>
          <User size={20} color="var(--primary)" />
          <span style={{ flex: 1 }}>Chỉnh sửa hồ sơ & Đổi mật khẩu</span>
          <ChevronRight size={18} color="var(--on-surface-variant)" />
        </button>

        <button type="button" className="menu-row" onClick={() => navigate('/addresses')}>
          <MapPin size={20} color="var(--primary)" />
          <span style={{ flex: 1 }}>Địa chỉ nhận hàng</span>
          <ChevronRight size={18} color="var(--on-surface-variant)" />
        </button>

        {user?.role === UserRole.USER && (
          <button type="button" className="menu-row" onClick={() => setShowSellerModal(true)}>
            <Store size={20} color="var(--primary)" />
            <span style={{ flex: 1 }}>Đăng ký bán hàng</span>
            <ChevronRight size={18} color="var(--on-surface-variant)" />
          </button>
        )}

        {user?.role === UserRole.PENDING_SELLER && (
          <div className="menu-row" style={{ color: 'var(--warning)', cursor: 'default' }}>
            <Hourglass size={20} />
            <span style={{ flex: 1 }}>Yêu cầu bán hàng đang chờ duyệt</span>
          </div>
        )}

        <button
          type="button"
          className="menu-row"
          style={{ color: 'var(--danger)' }}
          onClick={() => setShowDeleteModal(true)}
        >
          <Trash2 size={20} />
          <span style={{ flex: 1, fontWeight: 600 }}>Xóa tài khoản vĩnh viễn</span>
        </button>
      </div>

      <ConfirmModal
        open={showDeleteModal}
        title="Xác nhận xóa tài khoản"
        message="Hành động này không thể hoàn tác. Vui lòng nhập mật khẩu để xác nhận:"
        confirmLabel="Xóa tài khoản"
        danger
        loading={processing}
        onConfirm={handleDeleteAccount}
        onCancel={() => {
          setShowDeleteModal(false);
          setDeletePassword('');
        }}
      >
        <input
          type="password"
          className="input"
          placeholder="Nhập mật khẩu"
          value={deletePassword}
          onChange={(e) => setDeletePassword(e.target.value)}
        />
      </ConfirmModal>

      <ConfirmModal
        open={showSellerModal}
        title="Đăng ký bán hàng"
        message="Nhập tên cửa hàng của bạn để gửi yêu cầu tới Admin:"
        confirmLabel="Gửi yêu cầu"
        loading={processing}
        onConfirm={handleRequestSeller}
        onCancel={() => setShowSellerModal(false)}
      >
        <input
          type="text"
          className="input"
          placeholder="Tên Shop"
          value={shopNameInput}
          onChange={(e) => setShopNameInput(e.target.value)}
        />
      </ConfirmModal>
    </div>
  );
}
