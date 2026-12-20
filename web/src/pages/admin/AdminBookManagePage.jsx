import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit3, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import ConfirmModal from '../../components/ConfirmModal';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { useToast } from '../../contexts/ToastContext';
import { bookService } from '../../services/bookService';
import { formatPrice } from '../../utils/currency';

const PAGE_SIZE = 12;

export default function AdminBookManagePage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [books, setBooks] = useState([]);
  const [filteredBooks, setFilteredBooks] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [isLastPage, setIsLastPage] = useState(false);
  const [bookToDelete, setBookToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const lastDocRef = useRef(null);

  const filterList = (list, q) => {
    if (!q.trim()) return list;
    const lower = q.trim().toLowerCase();
    return list.filter(
      (b) =>
        (b.title || '').toLowerCase().includes(lower) ||
        (b.author || '').toLowerCase().includes(lower) ||
        (b.category || '').toLowerCase().includes(lower)
    );
  };

  const refreshBooks = useCallback(async () => {
    setLoading(true);
    lastDocRef.current = null;
    try {
      const page = await bookService.getAllBooksPaged(PAGE_SIZE, null);
      lastDocRef.current = page.lastDocument;
      setBooks(page.books);
      setIsLastPage(page.isLastPage);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBooks();
  }, [refreshBooks]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setFilteredBooks(books);
      return;
    }
    setFilteredBooks(filterList(books, trimmed));
    const timer = setTimeout(async () => {
      const remote = await bookService.searchBooks(trimmed);
      const map = new Map();
      [...remote, ...filterList(books, trimmed)].forEach((b) => map.set(b.id, b));
      setFilteredBooks([...map.values()]);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery, books]);

  const loadMore = async () => {
    if (loadingMore || isLastPage || searchQuery.trim()) return;
    setLoadingMore(true);
    try {
      const page = await bookService.getAllBooksPaged(PAGE_SIZE, lastDocRef.current);
      lastDocRef.current = page.lastDocument;
      setBooks((prev) => {
        const map = new Map();
        [...prev, ...page.books].forEach((b) => map.set(b.id, b));
        return [...map.values()];
      });
      setIsLastPage(page.isLastPage);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleDelete = async () => {
    if (!bookToDelete) return;
    setDeleting(true);
    try {
      await bookService.deleteBook(bookToDelete.id);
      setBookToDelete(null);
      showToast('Đã xóa sách thành công', 'success');
      await refreshBooks();
    } catch (err) {
      showToast(err.message || 'Lỗi khi xóa sách', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <PageHeader
        title="Quản lý Sách"
        backTo="/admin"
        right={
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="icon-btn" onClick={refreshBooks} title="Làm mới">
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

      <div style={{ position: 'relative', marginBottom: 16 }}>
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
          placeholder="Tìm sách theo tên, tác giả, thể loại..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {loading ? (
        <LoadingScreen />
      ) : filteredBooks.length === 0 ? (
        <div className="empty-box">Không có sách nào phù hợp.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filteredBooks.map((book) => (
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
                  width: 52,
                  height: 74,
                  objectFit: 'cover',
                  borderRadius: 8,
                  background: 'var(--surface-variant)',
                }}
              />
              <div style={{ flex: 1, minWidth: 180 }}>
                <div style={{ fontWeight: 700 }}>{book.title}</div>
                <div style={{ fontSize: '0.84rem', color: 'var(--on-surface-variant)' }}>
                  {book.author} · {book.category} · Shop: {book.shopName || 'N/A'}
                </div>
                <div style={{ fontSize: '0.88rem', marginTop: 4 }}>
                  <strong style={{ color: 'var(--primary)' }}>{formatPrice(book.price)}</strong> · Kho:{' '}
                  {book.stock}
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

          {!isLastPage && !searchQuery.trim() && (
            <div style={{ textAlign: 'center', marginTop: 12 }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={loadingMore}
                onClick={loadMore}
              >
                {loadingMore ? 'Đang tải thêm...' : 'Tải thêm sách'}
              </button>
            </div>
          )}
        </div>
      )}

      <ConfirmModal
        open={Boolean(bookToDelete)}
        title="Xác nhận xóa sách"
        message={`Bạn có chắc muốn xóa cuốn sách '${bookToDelete?.title}'?`}
        confirmLabel="Xóa"
        danger
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setBookToDelete(null)}
      />
    </div>
  );
}
