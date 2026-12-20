import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MessageCircle, Store } from 'lucide-react';
import BookCard from '../../components/BookCard';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { useAuth } from '../../contexts/AuthContext';
import { authService } from '../../services/authService';
import { bookService } from '../../services/bookService';

export default function SellerShopPage() {
  const { sellerId } = useParams();
  const navigate = useNavigate();
  const { firebaseUser } = useAuth();
  const [seller, setSeller] = useState(null);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([authService.getUserById(sellerId), bookService.getBooksByOwner(sellerId)])
      .then(([s, b]) => {
        if (!active) return;
        setSeller(s);
        setBooks(b);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [sellerId]);

  if (loading) return <LoadingScreen label="Đang tải gian hàng..." />;

  const shopName = seller?.shopName?.trim() || seller?.name || 'Gian hàng';
  const avatar = seller?.shopAvatarUrl || seller?.avatarUrl;
  const isSelf = firebaseUser?.uid === sellerId;

  return (
    <div>
      <PageHeader title={shopName} />

      <div
        className="card"
        style={{
          padding: 20,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {avatar ? (
            <img
              src={avatar}
              alt={shopName}
              style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover' }}
            />
          ) : (
            <div
              style={{
                width: 64,
                height: 64,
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
          <div>
            <h2 className="font-serif" style={{ margin: '0 0 4px' }}>
              {shopName}
            </h2>
            <div style={{ color: 'var(--on-surface-variant)', fontSize: '0.88rem' }}>
              {books.length} đầu sách đang bày bán · Thành viên từ {seller?.memberSince || '2024'}
            </div>
          </div>
        </div>

        {!isSelf && seller && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              if (!firebaseUser) return navigate('/login');
              navigate(`/chat/${encodeURIComponent(sellerId)}`);
            }}
          >
            <MessageCircle size={18} /> Nhắn tin với Shop
          </button>
        )}
      </div>

      {books.length === 0 ? (
        <div className="empty-box">Gian hàng này chưa đăng bán cuốn sách nào.</div>
      ) : (
        <div className="book-grid">
          {books.map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>
      )}
    </div>
  );
}
