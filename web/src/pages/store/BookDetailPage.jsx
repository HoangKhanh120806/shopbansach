import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BookOpen,
  Heart,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Star,
  Store,
} from 'lucide-react';
import BookCard from '../../components/BookCard';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { useAuth } from '../../contexts/AuthContext';
import { useCart } from '../../contexts/CartContext';
import { useToast } from '../../contexts/ToastContext';
import { authService } from '../../services/authService';
import { bookService } from '../../services/bookService';
import { cartService } from '../../services/cartService';
import { orderService } from '../../services/orderService';
import { reviewService } from '../../services/reviewService';
import { wishlistService } from '../../services/wishlistService';
import { formatDateTime, formatPrice } from '../../utils/currency';

export default function BookDetailPage() {
  const { bookId } = useParams();
  const navigate = useNavigate();
  const { firebaseUser, user } = useAuth();
  const { refreshCart } = useCart();
  const { showToast } = useToast();

  const [book, setBook] = useState(null);
  const [seller, setSeller] = useState(null);
  const [relatedBooks, setRelatedBooks] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [canReview, setCanReview] = useState(false);
  const [reviewNotice, setReviewNotice] = useState('');
  const [quantity, setQuantity] = useState(1);

  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [addingCart, setAddingCart] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const bookData = await bookService.getBookById(bookId);
      setBook(bookData);
      if (!bookData) return;

      const [sellerData, allBooks, bookReviews] = await Promise.all([
        authService.getUserById(bookData.ownerId),
        bookService.getAllBooks(20),
        reviewService.getReviewsForBook(bookId),
      ]);

      setSeller(sellerData);
      setRelatedBooks(
        allBooks
          .filter(
            (b) =>
              b.id !== bookId &&
              (b.category === bookData.category || b.author === bookData.author)
          )
          .slice(0, 6)
      );
      setReviews(bookReviews);

      const uid = firebaseUser?.uid;
      const isOwner = Boolean(uid && bookData.ownerId && bookData.ownerId === uid);

      if (!uid) {
        setCanReview(false);
        setReviewNotice('Đăng nhập để đánh giá');
        setIsWishlisted(false);
      } else {
        const [wishlisted, hasPurchased, alreadyReviewed] = await Promise.all([
          wishlistService.isBookWishlisted(bookId),
          isOwner ? Promise.resolve(false) : orderService.hasUserPurchasedBook(uid, bookId),
          isOwner ? Promise.resolve(false) : reviewService.hasUserReviewed(uid, bookId),
        ]);
        setIsWishlisted(wishlisted);
        setCanReview(!isOwner && hasPurchased && !alreadyReviewed);
        if (isOwner) setReviewNotice('Bạn không thể đánh giá sách của chính mình');
        else if (!hasPurchased) setReviewNotice('Bạn chỉ có thể đánh giá sau khi đã nhận sách thành công');
        else if (alreadyReviewed) setReviewNotice('Bạn đã đánh giá sản phẩm này rồi');
        else setReviewNotice('');
      }
    } finally {
      setLoading(false);
    }
  }, [bookId, firebaseUser?.uid]);

  useEffect(() => {
    setQuantity(1);
    loadDetail();
  }, [loadDetail]);

  if (loading) return <LoadingScreen label="Đang tải chi tiết sách..." />;
  if (!book) {
    return (
      <div>
        <PageHeader title="Chi tiết sách" />
        <div className="empty-box">Không tìm thấy cuốn sách này.</div>
      </div>
    );
  }

  const isOwner = Boolean(firebaseUser?.uid && book.ownerId === firebaseUser.uid);
  const outOfStock = Number(book.stock) <= 0;

  const handleToggleWishlist = async () => {
    if (!firebaseUser) {
      showToast('Vui lòng đăng nhập để thêm yêu thích', 'error');
      return navigate('/login');
    }
    try {
      const next = await wishlistService.toggleWishlist(book.id);
      setIsWishlisted(next);
      showToast(next ? 'Đã thêm vào yêu thích' : 'Đã xóa khỏi yêu thích', 'success');
    } catch (err) {
      showToast(err.message || 'Không thể cập nhật yêu thích', 'error');
    }
  };

  const handleAddToCart = async () => {
    if (!firebaseUser) {
      showToast('Vui lòng đăng nhập để mua hàng', 'error');
      return navigate('/login');
    }
    setAddingCart(true);
    try {
      await cartService.addToCart(book, quantity);
      await refreshCart();
      showToast('Đã thêm vào giỏ hàng!', 'success');
    } catch (err) {
      showToast(err.message || 'Lỗi thêm vào giỏ hàng', 'error');
    } finally {
      setAddingCart(false);
    }
  };

  const handleBuyNow = () => {
    if (!firebaseUser) {
      showToast('Vui lòng đăng nhập để đặt hàng', 'error');
      return navigate('/login');
    }
    if (isOwner) return showToast('Bạn không thể tự mua sách của chính mình', 'error');
    if (outOfStock) return showToast('Sản phẩm đã hết hàng', 'error');
    navigate(`/checkout?bookId=${encodeURIComponent(book.id)}&quantity=${quantity}`);
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!user) return showToast('Bạn cần đăng nhập để đánh giá', 'error');
    setSubmittingReview(true);
    try {
      await reviewService.addReview({
        bookId: book.id,
        userId: user.id,
        userName: user.name,
        userAvatarUrl: user.avatarUrl || null,
        rating: ratingInput,
        comment: commentInput,
      });
      setCommentInput('');
      showToast('Cảm ơn bạn đã gửi đánh giá!', 'success');
      await loadDetail();
    } catch (err) {
      showToast(err.message || 'Không thể gửi đánh giá', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const shopDisplayName =
    seller?.shopName?.trim() || book.shopName?.trim() || seller?.name || 'Cửa hàng sách';

  return (
    <div>
      <PageHeader
        title="Chi tiết sách"
        right={
          <button
            type="button"
            className="icon-btn"
            title="Yêu thích"
            onClick={handleToggleWishlist}
          >
            <Heart
              size={19}
              fill={isWishlisted ? 'var(--danger)' : 'none'}
              color={isWishlisted ? 'var(--danger)' : 'currentColor'}
            />
          </button>
        }
      />

      <div
        className="card"
        style={{
          padding: 24,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 28,
          marginBottom: 24,
        }}
      >
        {/* Cover */}
        <div
          style={{
            borderRadius: 16,
            overflow: 'hidden',
            background: 'var(--surface-variant)',
            aspectRatio: '3 / 4',
            maxHeight: 440,
            margin: '0 auto',
            width: '100%',
            maxWidth: 320,
          }}
        >
          {book.imageUrl ? (
            <img
              src={book.imageUrl}
              alt={book.title}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          ) : (
            <div
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <BookOpen size={56} color="var(--on-surface-variant)" />
            </div>
          )}
        </div>

        {/* Info */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <span className="chip">{book.category || 'Khác'}</span>
            <span className={`chip ${outOfStock ? 'chip-cancelled' : 'chip-completed'}`}>
              {outOfStock ? 'Hết hàng' : `Còn ${book.stock} cuốn`}
            </span>
          </div>

          <h1 className="font-serif" style={{ margin: 0, fontSize: '1.75rem', lineHeight: 1.25 }}>
            {book.title}
          </h1>
          <div style={{ color: 'var(--on-surface-variant)', fontSize: '0.98rem' }}>
            Tác giả: <strong>{book.author}</strong> · {book.pages || 0} trang
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--primary)' }}>
              {formatPrice(book.price)}
            </span>
            <span className="rating-chip" style={{ fontSize: '0.95rem' }}>
              <Star size={16} fill="var(--star)" color="var(--star)" />
              {Number(book.rating) > 0 ? Number(book.rating).toFixed(1) : 'Chưa có'} (
              {book.reviewCount || 0} đánh giá)
            </span>
          </div>

          {/* Shop Info */}
          {book.ownerId && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: 12,
                borderRadius: 12,
                background: 'var(--bg)',
                border: '1px solid var(--border)',
              }}
            >
              <div
                style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
                onClick={() => navigate(`/seller/${encodeURIComponent(book.ownerId)}`)}
              >
                {seller?.shopAvatarUrl || book.shopAvatarUrl ? (
                  <img
                    src={seller?.shopAvatarUrl || book.shopAvatarUrl}
                    alt={shopDisplayName}
                    style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover' }}
                  />
                ) : (
                  <div
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: '50%',
                      background: 'var(--surface-variant)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Store size={20} color="var(--primary)" />
                  </div>
                )}
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{shopDisplayName}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--on-surface-variant)' }}>
                    Xem gian hàng →
                  </div>
                </div>
              </div>

              {!isOwner && (
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => {
                    if (!firebaseUser) return navigate('/login');
                    navigate(
                      `/chat/${encodeURIComponent(book.ownerId)}?bookId=${encodeURIComponent(book.id)}`
                    );
                  }}
                >
                  <MessageCircle size={15} /> Chat
                </button>
              )}
            </div>
          )}

          {/* Quantity & Actions */}
          {!isOwner && (
            <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>Số lượng:</span>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 34, height: 34 }}
                    disabled={quantity <= 1 || outOfStock}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  >
                    <Minus size={15} />
                  </button>
                  <span style={{ minWidth: 28, textAlign: 'center', fontWeight: 700 }}>
                    {outOfStock ? 0 : quantity}
                  </span>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 34, height: 34 }}
                    disabled={outOfStock || quantity >= Number(book.stock)}
                    onClick={() => setQuantity((q) => Math.min(Number(book.stock), q + 1))}
                  >
                    <Plus size={15} />
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={outOfStock || addingCart}
                  onClick={handleAddToCart}
                >
                  <ShoppingCart size={18} />
                  {addingCart ? 'Đang thêm...' : 'Thêm giỏ hàng'}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={outOfStock}
                  onClick={handleBuyNow}
                >
                  <ShoppingBag size={18} /> Mua ngay
                </button>
              </div>
            </div>
          )}

          {isOwner && (
            <div className="chip" style={{ alignSelf: 'flex-start', padding: '8px 14px' }}>
              Đây là sách thuộc cửa hàng của bạn
            </div>
          )}
        </div>
      </div>

      {/* Synopsis */}
      <div className="card" style={{ padding: 20, marginBottom: 24 }}>
        <h2 className="font-serif" style={{ margin: '0 0 10px', fontSize: '1.2rem' }}>
          Giới thiệu nội dung
        </h2>
        <p style={{ margin: 0, lineHeight: 1.65, color: 'var(--on-surface)', whiteSpace: 'pre-line' }}>
          {book.synopsis || 'Chưa có mô tả chi tiết cho cuốn sách này.'}
        </p>
      </div>

      {/* Reviews */}
      <div className="card" style={{ padding: 20, marginBottom: 24 }}>
        <h2 className="font-serif" style={{ margin: '0 0 14px', fontSize: '1.2rem' }}>
          Đánh giá từ độc giả ({reviews.length})
        </h2>

        {canReview ? (
          <form
            onSubmit={handleSubmitReview}
            style={{
              padding: 16,
              borderRadius: 12,
              background: 'var(--bg)',
              border: '1px solid var(--border)',
              marginBottom: 18,
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 8 }}>Viết đánh giá của bạn</div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingInput(star)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2 }}
                >
                  <Star
                    size={24}
                    fill={star <= ratingInput ? 'var(--star)' : 'none'}
                    color={star <= ratingInput ? 'var(--star)' : 'var(--on-surface-variant)'}
                  />
                </button>
              ))}
            </div>
            <textarea
              className="textarea"
              placeholder="Chia sẻ cảm nhận của bạn về cuốn sách..."
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
            />
            <div style={{ marginTop: 10, textAlign: 'right' }}>
              <button type="submit" className="btn btn-primary btn-sm" disabled={submittingReview}>
                {submittingReview ? 'Đang gửi...' : 'Gửi đánh giá'}
              </button>
            </div>
          </form>
        ) : (
          reviewNotice && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 10,
                background: 'var(--bg)',
                color: 'var(--on-surface-variant)',
                fontSize: '0.88rem',
                marginBottom: 16,
              }}
            >
              {reviewNotice}
            </div>
          )
        )}

        {reviews.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--on-surface-variant)' }}>Chưa có đánh giá nào.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {reviews.map((rev) => (
              <div
                key={rev.id}
                style={{
                  paddingBottom: 14,
                  borderBottom: '1px solid var(--border)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <strong>{rev.userName || 'Người dùng'}</strong>
                  <span style={{ fontSize: '0.78rem', color: 'var(--on-surface-variant)' }}>
                    {formatDateTime(rev.createdAt)}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 2, marginBottom: 6 }}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      size={14}
                      fill={s <= rev.rating ? 'var(--star)' : 'none'}
                      color={s <= rev.rating ? 'var(--star)' : 'var(--on-surface-variant)'}
                    />
                  ))}
                </div>
                {rev.comment && <p style={{ margin: 0, fontSize: '0.92rem' }}>{rev.comment}</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Related Books */}
      {relatedBooks.length > 0 && (
        <section>
          <div className="section-heading">
            <h2>Sách tương tự</h2>
          </div>
          <div className="book-grid">
            {relatedBooks.map((b) => (
              <BookCard key={b.id} book={b} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
