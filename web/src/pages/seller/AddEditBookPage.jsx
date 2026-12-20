import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ImagePlus } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { useToast } from '../../contexts/ToastContext';
import { bookService } from '../../services/bookService';
import { cloudinaryService } from '../../services/cloudinaryService';
import { BOOK_CATEGORIES } from '../../utils/constants';
import { Validator } from '../../utils/validator';

export default function AddEditBookPage() {
  const { bookId } = useParams();
  const isEdit = Boolean(bookId);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState(BOOK_CATEGORIES[0]);
  const [price, setPrice] = useState('');
  const [pages, setPages] = useState('');
  const [stock, setStock] = useState('');
  const [synopsis, setSynopsis] = useState('');

  const [existingImageUrl, setExistingImageUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    bookService
      .getBookById(bookId)
      .then((book) => {
        if (!book) {
          showToast('Không tìm thấy sách', 'error');
          navigate(-1);
          return;
        }
        setTitle(book.title || '');
        setAuthor(book.author || '');
        setCategory(book.category || BOOK_CATEGORIES[0]);
        setPrice(String(book.price || ''));
        setPages(String(book.pages || ''));
        setStock(String(book.stock ?? ''));
        setSynopsis(book.synopsis || '');
        setExistingImageUrl(book.imageUrl || '');
        setPreviewUrl(book.imageUrl || '');
      })
      .finally(() => setLoading(false));
  }, [bookId, isEdit, navigate, showToast]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !author.trim() || (!selectedFile && !existingImageUrl)) {
      return showToast('Vui lòng nhập tên sách, tác giả và chọn ảnh bìa', 'error');
    }

    const parsedPrice = Validator.parsePositivePrice(price);
    if (!parsedPrice) {
      return showToast('Giá sách không hợp lệ (chỉ nhập số nguyên dương, ví dụ: 120000)', 'error');
    }

    const parsedPages = pages.trim() === '' ? 0 : Number(pages);
    if (!Number.isInteger(parsedPages) || parsedPages < 0) {
      return showToast('Số trang không hợp lệ', 'error');
    }

    const parsedStock = stock.trim() === '' ? 0 : Number(stock);
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      return showToast('Số lượng tồn kho không hợp lệ', 'error');
    }

    setSaving(true);
    try {
      let finalImageUrl = existingImageUrl;
      if (selectedFile) {
        finalImageUrl = await cloudinaryService.uploadBookCover(selectedFile);
      }

      const targetId = isEdit ? bookId : crypto.randomUUID();
      await bookService.saveBook(
        {
          id: targetId,
          title,
          author,
          price: parsedPrice,
          pages: parsedPages,
          synopsis,
          category,
          stock: parsedStock,
          imageUrl: finalImageUrl,
        },
        isEdit
      );

      showToast(isEdit ? 'Đã cập nhật sách!' : 'Đã đăng sách mới!', 'success');
      navigate(-1);
    } catch (err) {
      showToast(err.message || 'Lỗi lưu sách', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingScreen />;

  return (
    <div style={{ maxWidth: 620, margin: '0 auto' }}>
      <PageHeader title={isEdit ? 'Chỉnh sửa sách' : 'Thêm sách mới'} />

      <form className="card" style={{ padding: 22 }} onSubmit={handleSubmit}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 20 }}>
          <label
            style={{
              width: 140,
              height: 196,
              borderRadius: 14,
              border: '2px dashed var(--border)',
              background: 'var(--bg)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              cursor: 'pointer',
              overflow: 'hidden',
            }}
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Bìa sách"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <>
                <ImagePlus size={28} color="var(--on-surface-variant)" />
                <span style={{ fontSize: '0.82rem', color: 'var(--on-surface-variant)' }}>
                  Chọn ảnh bìa
                </span>
              </>
            )}
            <input type="file" accept="image/*" hidden onChange={handleFileChange} />
          </label>
        </div>

        <div className="field-group">
          <label className="field-label">Tên sách *</label>
          <input
            type="text"
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Nhập tên sách"
          />
        </div>

        <div className="field-group">
          <label className="field-label">Tác giả *</label>
          <input
            type="text"
            className="input"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="Nhập tên tác giả"
          />
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 12,
          }}
        >
          <div className="field-group">
            <label className="field-label">Thể loại</label>
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              {BOOK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="field-group">
            <label className="field-label">Giá bán (VNĐ) *</label>
            <input
              type="text"
              className="input"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="120000"
            />
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 12,
          }}
        >
          <div className="field-group">
            <label className="field-label">Số lượng tồn kho</label>
            <input
              type="number"
              className="input"
              min="0"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              placeholder="10"
            />
          </div>
          <div className="field-group">
            <label className="field-label">Số trang</label>
            <input
              type="number"
              className="input"
              min="0"
              value={pages}
              onChange={(e) => setPages(e.target.value)}
              placeholder="250"
            />
          </div>
        </div>

        <div className="field-group">
          <label className="field-label">Mô tả / Tóm tắt nội dung</label>
          <textarea
            className="textarea"
            value={synopsis}
            onChange={(e) => setSynopsis(e.target.value)}
            placeholder="Giới thiệu nội dung cuốn sách..."
          />
        </div>

        <button type="submit" className="btn btn-primary btn-full" disabled={saving}>
          {saving ? 'Đang lưu...' : isEdit ? 'Cập nhật sách' : 'Đăng sách'}
        </button>
      </form>
    </div>
  );
}
