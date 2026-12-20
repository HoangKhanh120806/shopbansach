import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Edit3, RefreshCw, Search, Trash2, X } from 'lucide-react';
import ConfirmModal from '../../components/ConfirmModal';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { useToast } from '../../contexts/ToastContext';
import { authService } from '../../services/authService';
import { notificationService } from '../../services/notificationService';
import { getRoleLabel, UserRole } from '../../utils/constants';

export default function AdminUserManagePage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('Tất cả');
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  const [editingUser, setEditingUser] = useState(null);
  const [editName, setEditName] = useState('');
  const [editShopName, setEditShopName] = useState('');
  const [userToDelete, setUserToDelete] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      setUsers(await authService.getAllUsers());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'Tất cả' && u.role !== roleFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      return (
        (u.name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.shopName || '').toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, searchQuery]);

  const handleChangeRole = async (targetUser, newRole) => {
    if (targetUser.role === UserRole.ADMIN) {
      return showToast('Không thể thay đổi quyền tài khoản Admin', 'error');
    }
    setProcessing(true);
    try {
      await authService.updateUserRole(targetUser.id, newRole);
      if (newRole === UserRole.SELLER) {
        await notificationService
          .createNotification({
            userId: targetUser.id,
            title: 'Shop của bạn đã được duyệt!',
            message: 'Yêu cầu bán hàng của bạn đã được Admin phê duyệt. Nhấn để vào Quản lý Shop ngay.',
            type: 'SHOP',
          })
          .catch(() => {});
      } else if (newRole === UserRole.USER) {
        await notificationService
          .createNotification({
            userId: targetUser.id,
            title: 'Cập nhật tài khoản',
            message: 'Quyền hạn của bạn đã được thay đổi thành Người dùng thường.',
            type: 'SYSTEM',
          })
          .catch(() => {});
      }
      showToast(`Đã cập nhật quyền thành ${getRoleLabel(newRole)}`, 'success');
      await loadUsers();
    } catch (err) {
      showToast(err.message || 'Lỗi đổi quyền', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingUser) return;
    if (!editName.trim()) return showToast('Tên người dùng không được để trống', 'error');
    setProcessing(true);
    try {
      await authService.updateUserProfile(editingUser.id, editName.trim());
      if (editShopName.trim()) {
        await authService.updateShopName(editingUser.id, editShopName.trim());
      }
      setEditingUser(null);
      showToast('Đã cập nhật thông tin thành công', 'success');
      await loadUsers();
    } catch (err) {
      showToast(err.message || 'Lỗi cập nhật thông tin', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!userToDelete) return;
    setProcessing(true);
    try {
      await authService.deleteUserByAdmin(userToDelete.id);
      setUserToDelete(null);
      showToast('Đã xóa người dùng thành công', 'success');
      await loadUsers();
    } catch (err) {
      showToast(err.message || 'Lỗi khi xóa người dùng', 'error');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <PageHeader
        title="Quản lý Người dùng"
        backTo="/admin"
        right={
          <button type="button" className="icon-btn" onClick={loadUsers} title="Làm mới">
            <RefreshCw size={18} />
          </button>
        }
      />

      <div style={{ position: 'relative', marginBottom: 14 }}>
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
          placeholder="Tìm theo tên, email hoặc tên shop..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <div className="pills-row" style={{ marginBottom: 18 }}>
        {['Tất cả', UserRole.PENDING_SELLER, UserRole.SELLER, UserRole.USER, UserRole.ADMIN].map(
          (r) => (
            <button
              key={r}
              type="button"
              className={`filter-pill ${roleFilter === r ? 'active' : ''}`}
              onClick={() => setRoleFilter(r)}
            >
              {r === 'Tất cả' ? 'Tất cả' : getRoleLabel(r)}
            </button>
          )
        )}
      </div>

      {loading ? (
        <LoadingScreen />
      ) : filteredUsers.length === 0 ? (
        <div className="empty-box">Không tìm thấy người dùng nào.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filteredUsers.map((u) => (
            <div
              key={u.id}
              className="card"
              style={{
                padding: 16,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong>{u.name}</strong>
                  <span
                    className={`chip ${
                      u.role === UserRole.PENDING_SELLER
                        ? 'chip-pending'
                        : u.role === UserRole.SELLER
                        ? 'chip-completed'
                        : u.role === UserRole.ADMIN
                        ? 'chip-shipping'
                        : ''
                    }`}
                  >
                    {getRoleLabel(u.role)}
                  </span>
                </div>
                <div style={{ fontSize: '0.86rem', color: 'var(--on-surface-variant)', marginTop: 4 }}>
                  {u.email}
                  {u.shopName ? ` · Shop: ${u.shopName}` : ''}
                </div>
              </div>

              {u.role !== UserRole.ADMIN && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {u.role === UserRole.PENDING_SELLER && (
                    <>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        disabled={processing}
                        onClick={() => handleChangeRole(u, UserRole.SELLER)}
                      >
                        <Check size={14} /> Duyệt Seller
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        disabled={processing}
                        onClick={() => handleChangeRole(u, UserRole.USER)}
                      >
                        <X size={14} /> Từ chối
                      </button>
                    </>
                  )}
                  {u.role === UserRole.SELLER && (
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      disabled={processing}
                      onClick={() => handleChangeRole(u, UserRole.USER)}
                    >
                      Hạ về Người mua
                    </button>
                  )}
                  {u.role === UserRole.USER && (
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      disabled={processing}
                      onClick={() => handleChangeRole(u, UserRole.SELLER)}
                    >
                      Cấp quyền Seller
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => {
                      setEditingUser(u);
                      setEditName(u.name || '');
                      setEditShopName(u.shopName || '');
                    }}
                  >
                    <Edit3 size={14} /> Sửa
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => setUserToDelete(u)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(editingUser)}
        title="Sửa thông tin người dùng"
        confirmLabel="Lưu"
        loading={processing}
        onConfirm={handleSaveEdit}
        onCancel={() => setEditingUser(null)}
      >
        <div className="field-group">
          <label className="field-label">Tên người dùng</label>
          <input
            type="text"
            className="input"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
          />
        </div>
        <div className="field-group" style={{ marginBottom: 0 }}>
          <label className="field-label">Tên Shop</label>
          <input
            type="text"
            className="input"
            value={editShopName}
            onChange={(e) => setEditShopName(e.target.value)}
          />
        </div>
      </ConfirmModal>

      <ConfirmModal
        open={Boolean(userToDelete)}
        title="Xác nhận xóa người dùng"
        message={`Xóa dữ liệu của người dùng '${userToDelete?.name}' (${userToDelete?.email})?`}
        confirmLabel="Xóa"
        danger
        loading={processing}
        onConfirm={handleDeleteUser}
        onCancel={() => setUserToDelete(null)}
      />
    </div>
  );
}
