import { useNavigate } from 'react-router-dom';
import { BarChart3, BookOpen, LogOut, ShoppingBag, Users } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

const ADMIN_CARDS = [
  {
    title: 'Quản lý Sách',
    desc: 'Tìm kiếm, chỉnh sửa hoặc xóa sách trên hệ thống',
    icon: BookOpen,
    color: '#4CAF50',
    to: '/admin/books',
  },
  {
    title: 'Quản lý Người dùng',
    desc: 'Duyệt yêu cầu Seller, phân quyền và quản lý tài khoản',
    icon: Users,
    color: '#2196F3',
    to: '/admin/users',
  },
  {
    title: 'Quản lý Đơn hàng',
    desc: 'Theo dõi và cập nhật trạng thái toàn bộ đơn hàng',
    icon: ShoppingBag,
    color: '#FF9800',
    to: '/admin/orders',
  },
  {
    title: 'Thống kê',
    desc: 'Xem doanh thu, sách bán chạy và hiệu suất từng shop',
    icon: BarChart3,
    color: '#9C27B0',
    to: '/admin/statistics',
  },
];

export default function AdminHomePage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  return (
    <div style={{ maxWidth: 860, margin: '0 auto' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Admin Dashboard</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--on-surface-variant)' }}>
            Chào {user?.name || 'Admin'}! Hệ thống đang hoạt động ổn định.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-sm btn-danger"
          onClick={async () => {
            await logout();
            navigate('/login', { replace: true });
          }}
        >
          <LogOut size={16} /> Đăng xuất
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: 16,
        }}
      >
        {ADMIN_CARDS.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.to}
              className="card"
              onClick={() => navigate(c.to)}
              style={{
                padding: 22,
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  background: `${c.color}20`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon size={26} color={c.color} />
              </div>
              <div style={{ fontWeight: 700, fontSize: '1.08rem' }}>{c.title}</div>
              <div style={{ fontSize: '0.86rem', color: 'var(--on-surface-variant)' }}>{c.desc}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
