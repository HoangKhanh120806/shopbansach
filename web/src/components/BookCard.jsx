import { useNavigate } from 'react-router-dom';
import { BookOpen, Star, Store } from 'lucide-react';
import { formatPrice } from '../utils/currency';

export default function BookCard({ book }) {
  const navigate = useNavigate();

  return (
    <article className="book-card" onClick={() => navigate(`/book/${encodeURIComponent(book.id)}`)}>
      <div className="book-cover-wrap">
        {book.imageUrl ? (
          <img
            src={book.imageUrl.replace('/upload/v', '/upload/f_auto,q_auto,w_400,c_limit/v')}
            alt={book.title}
            className="book-cover-img"
            loading="lazy"
          />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--on-surface-variant)',
            }}
          >
            <BookOpen size={36} />
          </div>
        )}
        {Number(book.stock) <= 0 && (
          <span
            style={{
              position: 'absolute',
              top: 8,
              left: 8,
              background: 'rgba(211,47,47,0.9)',
              color: '#fff',
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '3px 8px',
              borderRadius: 999,
            }}
          >
            Hết hàng
          </span>
        )}
      </div>

      <div className="book-card-body">
        <div className="book-title">{book.title}</div>
        <div className="book-author">{book.author}</div>
        {book.shopName && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              fontSize: '0.76rem',
              color: 'var(--on-surface-variant)',
            }}
          >
            <Store size={12} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {book.shopName}
            </span>
          </div>
        )}
        <div className="book-meta-row">
          <span className="book-price">{formatPrice(book.price)}</span>
          <span className="rating-chip">
            <Star size={13} fill="var(--star)" color="var(--star)" />
            {Number(book.rating) > 0 ? Number(book.rating).toFixed(1) : 'Mới'}
          </span>
        </div>
      </div>
    </article>
  );
}
