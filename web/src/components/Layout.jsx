import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Heart,
  Home,
  MessageCircle,
  Moon,
  Search,
  Shield,
  ShoppingCart,
  Sun,
  User,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { useNotifications } from '../contexts/NotificationContext';
import { useTheme } from '../contexts/ThemeContext';
import { UserRole } from '../utils/constants';

const NAV_ITEMS = [
  { to: '/', label: 'Trang chủ', icon: Home },
  { to: '/search', label: 'Tìm kiếm', icon: Search },
  { to: '/wishlist', label: 'Yêu thích', icon: Heart },
  { to: '/cart', label: 'Giỏ hàng', icon: ShoppingCart, badgeType: 'cart' },
  { to: '/profile', label: 'Hồ sơ', icon: User },
];

export default function Layout({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, firebaseUser } = useAuth();
  const { cartCount } = useCart();
  const { unreadCount } = useNotifications();
  const { isDarkTheme, toggleTheme } = useTheme();

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  return (
    <div className="app-shell">
      <header className="top-nav">
        <div className="top-nav-inner">
          <div className="brand-logo" onClick={() => navigate('/')}>
            <BookOpen size={24} color="var(--primary)" />
            <span className="brand-title">Cozy Reads</span>
          </div>

          <nav className="desktop-nav-links" aria-label="Điều hướng chính">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`nav-pill ${isActive(item.to) ? 'active' : ''}`}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                  {item.badgeType === 'cart' && cartCount > 0 && (
                    <span className="badge-dot">{cartCount > 99 ? '99+' : cartCount}</span>
                  )}
                </Link>
              );
            })}
            {user?.role === UserRole.ADMIN && (
              <Link
                to="/admin"
                className={`nav-pill ${isActive('/admin') ? 'active' : ''}`}
              >
                <Shield size={17} />
                <span>Admin</span>
              </Link>
            )}
          </nav>

          <div className="top-nav-actions">
            {firebaseUser && (
              <>
                <button
                  type="button"
                  className="icon-btn"
                  title="Tin nhắn"
                  onClick={() => navigate('/chats')}
                >
                  <MessageCircle size={19} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="Thông báo"
                  onClick={() => navigate('/notifications')}
                >
                  <Bell size={19} />
                  {unreadCount > 0 && (
                    <span className="badge-dot">{unreadCount > 99 ? '99+' : unreadCount}</span>
                  )}
                </button>
              </>
            )}
            <button
              type="button"
              className="icon-btn"
              title={isDarkTheme ? 'Chế độ sáng' : 'Chế độ tối'}
              onClick={toggleTheme}
            >
              {isDarkTheme ? <Sun size={19} /> : <Moon size={19} />}
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">{children}</main>

      <nav className="bottom-nav" aria-label="Điều hướng di động">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`bottom-nav-item ${active ? 'active' : ''}`}
            >
              <span className="nav-icon-wrap">
                <Icon size={20} />
                {item.badgeType === 'cart' && cartCount > 0 && (
                  <span className="badge-dot">{cartCount > 99 ? '99+' : cartCount}</span>
                )}
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
