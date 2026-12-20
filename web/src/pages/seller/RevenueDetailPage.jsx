import { TrendingUp } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { useMyShopData } from '../../hooks/useMyShopData';
import { formatPrice } from '../../utils/currency';

export default function RevenueDetailPage() {
  const shop = useMyShopData();

  if (shop.loading) return <LoadingScreen />;

  const booksById = new Map(shop.myBooks.map((b) => [b.id, b]));
  const rows = Object.entries(shop.bookRevenues)
    .filter(([, rev]) => rev > 0)
    .map(([bookId, rev]) => ({
      book: booksById.get(bookId) || { id: bookId, title: 'Sách đã xóa' },
      revenue: rev,
      soldCount: shop.bookSoldCounts[bookId] || 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  return (
    <div style={{ maxWidth: 760, margin: '0 auto' }}>
      <PageHeader title="Chi tiết doanh thu" />

      <div
        className="card"
        style={{
          padding: 24,
          background: 'linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%)',
          color: '#fff',
          marginBottom: 24,
        }}
      >
        <div style={{ fontSize: '0.9rem', opacity: 0.85 }}>Tổng doanh thu của shop</div>
        <div style={{ fontSize: '2rem', fontWeight: 800, margin: '4px 0 20px' }}>
          {formatPrice(shop.totalRevenue)}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div>
            <div style={{ fontSize: '0.82rem', opacity: 0.85 }}>Đã thu (Thành công)</div>
            <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#81C784' }}>
              {formatPrice(shop.deliveredRevenue)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.82rem', opacity: 0.85 }}>Đang chờ xử lý</div>
            <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#FFB74D' }}>
              {formatPrice(shop.pendingRevenue)}
            </div>
          </div>
        </div>
      </div>

      <h2 className="font-serif" style={{ margin: '0 0 14px', fontSize: '1.2rem' }}>
        Doanh thu theo sản phẩm
      </h2>

      {rows.length === 0 ? (
        <div className="empty-box">Chưa có dữ liệu doanh thu.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {rows.map(({ book, revenue, soldCount }) => (
            <div
              key={book.id}
              className="card"
              style={{
                padding: 14,
                display: 'flex',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <img
                src={book.imageUrl || ''}
                alt={book.title}
                style={{
                  width: 48,
                  height: 68,
                  objectFit: 'cover',
                  borderRadius: 6,
                  background: 'var(--surface-variant)',
                }}
              />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700 }}>{book.title}</div>
                <div style={{ fontSize: '0.84rem', color: 'var(--on-surface-variant)' }}>
                  Đã bán: {soldCount} cuốn
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: 'var(--primary)' }}>
                <TrendingUp size={16} />
                {formatPrice(revenue)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
