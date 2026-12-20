import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { useAuth } from '../../contexts/AuthContext';
import { useNotifications } from '../../contexts/NotificationContext';
import { useToast } from '../../contexts/ToastContext';
import { notificationService } from '../../services/notificationService';
import { formatDateTime } from '../../utils/currency';

export default function NotificationsPage() {
  const navigate = useNavigate();
  const { firebaseUser } = useAuth();
  const { notifications, unreadCount, loading } = useNotifications();
  const { showToast } = useToast();

  const handleNotificationClick = async (n) => {
    if (!n.isRead) {
      await notificationService.markAsRead(n.id).catch(() => {});
    }
    if (n.type === 'CHAT') {
      navigate(n.senderId ? `/chat/${encodeURIComponent(n.senderId)}` : '/chats');
    } else if (n.type === 'ORDER') {
      navigate('/orders');
    } else if (n.type === 'SELLER_ORDER') {
      navigate('/my-shop/orders');
    } else if (n.type === 'SHOP') {
      navigate('/my-shop');
    }
  };

  const handleMarkAll = async () => {
    if (!firebaseUser?.uid) return;
    try {
      await notificationService.markAllAsRead(firebaseUser.uid);
      showToast('Đã đánh dấu tất cả là đã đọc', 'success');
    } catch (err) {
      showToast(err.message || 'Thao tác thất bại', 'error');
    }
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    try {
      await notificationService.deleteNotification(id);
    } catch (err) {
      showToast(err.message || 'Xóa thông báo thất bại', 'error');
    }
  };

  return (
    <div style={{ maxWidth: 680, margin: '0 auto' }}>
      <PageHeader
        title="Thông báo"
        right={
          unreadCount > 0 && (
            <button type="button" className="btn btn-sm btn-secondary" onClick={handleMarkAll}>
              <CheckCheck size={15} /> Đọc tất cả
            </button>
          )
        }
      />

      {loading && notifications.length === 0 ? (
        <LoadingScreen />
      ) : notifications.length === 0 ? (
        <div className="empty-box">
          <Bell size={36} style={{ marginBottom: 8 }} />
          <p style={{ margin: 0 }}>Bạn chưa có thông báo nào.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {notifications.map((n) => (
            <div
              key={n.id}
              className="card"
              onClick={() => handleNotificationClick(n)}
              style={{
                padding: 16,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 12,
                borderLeft: n.isRead ? '1px solid var(--border)' : '4px solid var(--primary)',
                opacity: n.isRead ? 0.78 : 1,
              }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, marginBottom: 4 }}>{n.title}</div>
                <div style={{ fontSize: '0.9rem', color: 'var(--on-surface-variant)', marginBottom: 6 }}>
                  {n.message}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--on-surface-variant)' }}>
                  {formatDateTime(n.createdAt)}
                </div>
              </div>
              <button
                type="button"
                className="icon-btn"
                title="Xóa"
                onClick={(e) => handleDelete(e, n.id)}
                style={{ width: 34, height: 34, color: 'var(--danger)' }}
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
