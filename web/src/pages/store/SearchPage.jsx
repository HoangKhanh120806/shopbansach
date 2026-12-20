import { useEffect, useMemo, useState } from 'react';
import { Filter, Search, X } from 'lucide-react';
import BookCard from '../../components/BookCard';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { bookService } from '../../services/bookService';
import { BOOK_CATEGORIES } from '../../utils/constants';

const CATEGORIES = ['Tất cả', ...BOOK_CATEGORIES];

export default function SearchPage() {
  const [queryText, setQueryText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Tất cả');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState(0);
  const [showFilters, setShowFilters] = useState(false);

  const [rawResults, setRawResults] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);

  const hasActiveFilter = Boolean(
    queryText.trim() ||
      selectedCategory !== 'Tất cả' ||
      minPrice.trim() ||
      maxPrice.trim() ||
      minRating > 0
  );

  useEffect(() => {
    bookService.getFeaturedBooks().then((list) => setSuggestions(list.slice(0, 4)));
  }, []);

  useEffect(() => {
    if (!hasActiveFilter) {
      setRawResults([]);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const trimmed = queryText.trim();
        let data = [];
        if (trimmed) {
          data = await bookService.searchBooks(trimmed);
        } else if (selectedCategory !== 'Tất cả') {
          data = await bookService.getBooksByCategory(selectedCategory);
        } else {
          data = await bookService.getAllBooks(50);
        }
        setRawResults(data);
      } finally {
        setLoading(false);
      }
    }, queryText.trim() ? 350 : 0);

    return () => clearTimeout(timer);
  }, [queryText, selectedCategory, hasActiveFilter]);

  const filteredResults = useMemo(() => {
    const minP = minPrice.trim() ? Number(minPrice.replace(/[.,]/g, '')) : null;
    const maxP = maxPrice.trim() ? Number(maxPrice.replace(/[.,]/g, '')) : null;

    return rawResults.filter((book) => {
      if (selectedCategory !== 'Tất cả' && book.category !== selectedCategory) return false;
      if (minP !== null && Number.isFinite(minP) && Number(book.price) < minP) return false;
      if (maxP !== null && Number.isFinite(maxP) && Number(book.price) > maxP) return false;
      if (minRating > 0 && Number(book.rating || 0) < minRating) return false;
      return true;
    });
  }, [rawResults, selectedCategory, minPrice, maxPrice, minRating]);

  const clearFilters = () => {
    setQueryText('');
    setSelectedCategory('Tất cả');
    setMinPrice('');
    setMaxPrice('');
    setMinRating(0);
  };

  return (
    <div>
      <PageHeader
        title="Tìm kiếm sách"
        right={
          <button
            type="button"
            className={`btn btn-sm ${showFilters ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setShowFilters((p) => !p)}
          >
            <Filter size={15} /> Bộ lọc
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
          style={{ paddingLeft: 42, paddingRight: 40 }}
          placeholder="Tìm theo tên sách, tác giả, thể loại..."
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
        />
        {queryText && (
          <button
            type="button"
            onClick={() => setQueryText('')}
            style={{
              position: 'absolute',
              right: 10,
              top: '50%',
              transform: 'translateY(-50%)',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--on-surface-variant)',
            }}
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Category Pills */}
      <div className="pills-row" style={{ marginBottom: 16 }}>
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`filter-pill ${selectedCategory === cat ? 'active' : ''}`}
            onClick={() => setSelectedCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Extended Filters */}
      {showFilters && (
        <div className="card" style={{ padding: 16, marginBottom: 20 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: 12,
            }}
          >
            <div className="field-group" style={{ marginBottom: 0 }}>
              <label className="field-label">Giá tối thiểu (đ)</label>
              <input
                type="number"
                className="input"
                placeholder="VD: 50000"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
              />
            </div>
            <div className="field-group" style={{ marginBottom: 0 }}>
              <label className="field-label">Giá tối đa (đ)</label>
              <input
                type="number"
                className="input"
                placeholder="VD: 300000"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
              />
            </div>
            <div className="field-group" style={{ marginBottom: 0 }}>
              <label className="field-label">Đánh giá tối thiểu</label>
              <select
                className="select"
                value={minRating}
                onChange={(e) => setMinRating(Number(e.target.value))}
              >
                <option value={0}>Tất cả</option>
                <option value={3}>Từ 3 ★ trở lên</option>
                <option value={4}>Từ 4 ★ trở lên</option>
                <option value={5}>5 ★</option>
              </select>
            </div>
          </div>
          {hasActiveFilter && (
            <div style={{ marginTop: 12, textAlign: 'right' }}>
              <button type="button" className="btn btn-sm btn-ghost" onClick={clearFilters}>
                Xóa tất cả bộ lọc
              </button>
            </div>
          )}
        </div>
      )}

      {!hasActiveFilter ? (
        <div>
          <div className="section-heading">
            <h2>Gợi ý cho bạn</h2>
          </div>
          {suggestions.length === 0 ? (
            <div className="empty-box">Nhập từ khóa hoặc chọn thể loại để tìm kiếm sách.</div>
          ) : (
            <div className="book-grid">
              {suggestions.map((book) => (
                <BookCard key={book.id} book={book} />
              ))}
            </div>
          )}
        </div>
      ) : loading ? (
        <LoadingScreen label="Đang tìm sách..." />
      ) : filteredResults.length === 0 ? (
        <div className="empty-box">
          Không tìm thấy cuốn sách nào phù hợp với tiêu chí lọc.
        </div>
      ) : (
        <div>
          <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', marginBottom: 14 }}>
            Tìm thấy <strong>{filteredResults.length}</strong> kết quả
          </p>
          <div className="book-grid">
            {filteredResults.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
