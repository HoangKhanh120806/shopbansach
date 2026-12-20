import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import BookCard from '../../components/BookCard';
import { LoadingScreen } from '../../components/RouteGuards';
import { useAuth } from '../../contexts/AuthContext';
import { bookService } from '../../services/bookService';

const PAGE_SIZE = 10;

export default function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [featuredBooks, setFeaturedBooks] = useState([]);
  const [newArrivals, setNewArrivals] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [pageLoading, setPageLoading] = useState(false);
  const [error, setError] = useState(null);

  const pageHistoryRef = useRef(new Map());
  const totalBooksCountRef = useRef(0);
  const featuredRef = useRef([]);

  const loadPage = useCallback(async (page, forceRefresh = false) => {
    const total = totalPages || 1;
    if (page < 1 || page > total) return;
    setPageLoading(true);
    setError(null);
    setCurrentPage(page);

    try {
      let res;
      if (page === 1) {
        res = await bookService.getAllBooksPaged(PAGE_SIZE, null);
      } else if (!forceRefresh && pageHistoryRef.current.has(page - 1)) {
        res = await bookService.getAllBooksPaged(PAGE_SIZE, pageHistoryRef.current.get(page - 1));
      } else if (page === total && totalBooksCountRef.current > 0) {
        const rem = totalBooksCountRef.current % PAGE_SIZE;
        const lastLimit = rem === 0 ? PAGE_SIZE : rem;
        res = await bookService.getLastPage(lastLimit);
      } else {
        let startPage = 0;
        for (let p = page - 1; p >= 1; p--) {
          if (pageHistoryRef.current.has(p)) {
            startPage = p;
            break;
          }
        }
        let cursor = startPage > 0 ? pageHistoryRef.current.get(startPage) : null;
        let currentRes = { books: [], lastDocument: null, isLastPage: true };
        for (let step = startPage + 1; step <= page; step++) {
          currentRes = await bookService.getAllBooksPaged(PAGE_SIZE, cursor);
          pageHistoryRef.current.set(step, currentRes.lastDocument);
          cursor = currentRes.lastDocument;
          if (currentRes.isLastPage) break;
        }
        res = currentRes;
      }

      pageHistoryRef.current.set(page, res.lastDocument);
      const featuredIds = new Set(featuredRef.current.slice(0, 5).map((b) => b.id));
      const seen = new Set();
      const filtered = res.books.filter((b) => {
        if (featuredIds.has(b.id) || seen.has(b.id)) return false;
        seen.add(b.id);
        return true;
      });
      setNewArrivals(filtered);
    } catch (e) {
      setError(e.message || 'Không thể tải danh sách sách');
    } finally {
      setPageLoading(false);
    }
  }, [totalPages]);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError(null);
    pageHistoryRef.current.clear();
    try {
      const [featured, count] = await Promise.all([
        bookService.getFeaturedBooks(),
        bookService.getTotalBooksCount(),
      ]);
      featuredRef.current = featured;
      setFeaturedBooks(featured);
      totalBooksCountRef.current = count;
      const computedPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
      setTotalPages(computedPages);

      const firstPage = await bookService.getAllBooksPaged(PAGE_SIZE, null);
      pageHistoryRef.current.set(1, firstPage.lastDocument);
      const featuredIds = new Set(featured.slice(0, 5).map((b) => b.id));
      setNewArrivals(firstPage.books.filter((b) => !featuredIds.has(b.id)));
      setCurrentPage(1);
    } catch (e) {
      setError(e.message || 'Đã xảy ra lỗi khi tải dữ liệu');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  if (loading) return <LoadingScreen label="Đang tải kệ sách Cozy Reads..." />;

  const heroBooks = featuredBooks.slice(0, 5);

  return (
    <div>
      {/* Header Banner */}
      <div
        className="card"
        style={{
          padding: '24px',
          background:
            'linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%)',
          color: '#FBF9F4',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div>
          <div style={{ fontSize: '0.86rem', opacity: 0.85, marginBottom: 4 }}>
            {user ? `Xin chào, ${user.name}` : 'Chào mừng đến với Cozy Reads'}
          </div>
          <h1 className="font-serif" style={{ margin: '0 0 8px', fontSize: '1.7rem' }}>
            Khám phá những cuốn sách hay mỗi ngày
          </h1>
          <p style={{ margin: 0, opacity: 0.85, fontSize: '0.92rem' }}>
            Miễn phí vận chuyển cho đơn từ 500.000đ mỗi shop · Kết nối trực tiếp với người bán
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            className="btn"
            style={{ background: 'var(--tertiary)', color: '#041920' }}
            onClick={() => navigate('/search')}
          >
            <Search size={17} /> Tìm sách ngay
          </button>
          <button
            type="button"
            className="btn"
            style={{ background: 'rgba(255,255,255,0.14)', color: '#fff' }}
            onClick={loadInitial}
            title="Làm mới"
          >
            <RefreshCw size={17} />
          </button>
        </div>
      </div>

      {/* Featured Books Slide */}
      {heroBooks.length > 0 && (
        <section>
          <div className="section-heading">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={20} color="var(--star)" /> Sách nổi bật
            </h2>
            <Link
              to="/featured"
              style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--primary)' }}
            >
              Xem tất cả →
            </Link>
          </div>
          <div className="featured-row">
            {heroBooks.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
        </section>
      )}

      {/* New Arrivals with Pagination */}
      <section>
        <div className="section-heading">
          <h2>Sách mới cập nhật</h2>
          <span style={{ fontSize: '0.85rem', color: 'var(--on-surface-variant)' }}>
            Trang {currentPage} / {totalPages}
          </span>
        </div>

        {error && newArrivals.length === 0 ? (
          <div className="empty-box">
            <p style={{ color: 'var(--danger)', marginBottom: 12 }}>{error}</p>
            <button type="button" className="btn btn-primary" onClick={loadInitial}>
              Thử lại
            </button>
          </div>
        ) : pageLoading ? (
          <LoadingScreen label="Đang tải trang..." />
        ) : newArrivals.length === 0 ? (
          <div className="empty-box">Hiện chưa có sách nào ở trang này.</div>
        ) : (
          <div className="book-grid">
            {newArrivals.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 8,
              marginTop: 28,
            }}
          >
            <button
              type="button"
              className="icon-btn"
              disabled={currentPage <= 1 || pageLoading}
              onClick={() => loadPage(1)}
              title="Trang đầu"
            >
              <ChevronsLeft size={18} />
            </button>
            <button
              type="button"
              className="icon-btn"
              disabled={currentPage <= 1 || pageLoading}
              onClick={() => loadPage(currentPage - 1)}
              title="Trang trước"
            >
              <ChevronLeft size={18} />
            </button>
            <span style={{ padding: '0 12px', fontWeight: 700, fontSize: '0.92rem' }}>
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              className="icon-btn"
              disabled={currentPage >= totalPages || pageLoading}
              onClick={() => loadPage(currentPage + 1)}
              title="Trang sau"
            >
              <ChevronRight size={18} />
            </button>
            <button
              type="button"
              className="icon-btn"
              disabled={currentPage >= totalPages || pageLoading}
              onClick={() => loadPage(totalPages)}
              title="Trang cuối"
            >
              <ChevronsRight size={18} />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
