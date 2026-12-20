import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Trash2 } from 'lucide-react';
import BookCard from '../../components/BookCard';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { bookService } from '../../services/bookService';
import { wishlistService } from '../../services/wishlistService';

export default function WishlistPage() {
  const { firebaseUser } = useAuth();
  const { showToast } = useToast();
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadWishlist = useCallback(async () => {
    if (!firebaseUser) {
      setBooks([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const ids = await wishlistService.getWishlistedBookIds();
      const fetched = await bookService.getBooksByIds(ids);
      setBooks(fetched);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    loadWishlist();
  }, [loadWishlist]);

  const handleRemove = async (bookId) => {
    try {
      await wishlistService.toggleWishlist(bookId);
      setBooks((prev) => prev.filter((b) => b.id !== bookId));
      showToast('Đã xóa khỏi danh sách yêu thích', 'success');
    } catch (err) {
      showToast(err.message || 'Lỗi cập nhật yêu thích', 'error');
    }
  };

  if (!firebaseUser) {
    return (
      <div>
        <PageHeader title="Sách yêu thích" backTo="/" />
        <div className="empty-box">
          <Heart size={36} style={{ marginBottom: 8 }} />
          <p>Đăng nhập để xem danh sách sách yêu thích của bạn.</p>
          <Link to="/login" className="btn btn-primary">
            Đăng nhập ngay
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Sách yêu thích" backTo="/" />
      {loading ? (
        <LoadingScreen />
      ) : books.length === 0 ? (
        <div className="empty-box">
          <p>Bạn chưa lưu cuốn sách yêu thích nào.</p>
          <Link to="/" className="btn btn-primary">
            Khám phá sách
          </Link>
        </div>
      ) : (
        <div className="book-grid">
          {books.map((book) => (
            <div key={book.id} style={{ position: 'relative' }}>
              <BookCard book={book} />
              <button
                type="button"
                className="icon-btn"
                title="Bỏ thích"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemove(book.id);
                }}
                style={{
                  position: 'absolute',
                  top: 8,
                  right: 8,
                  width: 34,
                  height: 34,
                  background: 'rgba(255,255,255,0.9)',
                  color: 'var(--danger)',
                }}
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
