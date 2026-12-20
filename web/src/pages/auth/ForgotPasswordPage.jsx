import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';
import { authService } from '../../services/authService';
import { Validator } from '../../utils/validator';

export default function ForgotPasswordPage() {
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const err = Validator.validateEmail(email);
    if (err) return showToast(err, 'error');

    setLoading(true);
    try {
      await authService.sendPasswordReset(email);
      setSent(true);
      showToast('Đã gửi email đặt lại mật khẩu!', 'success');
    } catch (error) {
      showToast(error.message || 'Không thể gửi email đặt lại mật khẩu', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <Link
          to="/login"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            color: 'var(--on-surface-variant)',
            marginBottom: 18,
            fontSize: '0.9rem',
          }}
        >
          <ArrowLeft size={16} /> Quay lại đăng nhập
        </Link>

        <h1 className="font-serif" style={{ margin: '0 0 8px', fontSize: '1.6rem', color: 'var(--primary)' }}>
          Quên mật khẩu
        </h1>
        <p style={{ margin: '0 0 24px', color: 'var(--on-surface-variant)', fontSize: '0.93rem' }}>
          Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu từ Firebase.
        </p>

        {sent ? (
          <div className="empty-box" style={{ padding: 24 }}>
            <MailCheck size={40} color="var(--success)" style={{ marginBottom: 10 }} />
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Đã gửi email khôi phục!</div>
            <p style={{ margin: '0 0 16px', fontSize: '0.88rem' }}>
              Vui lòng kiểm tra hộp thư (kể cả mục Spam) của <strong>{email}</strong>.
            </p>
            <Link to="/login" className="btn btn-primary btn-full">
              Quay lại đăng nhập
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="field-group">
              <label className="field-label">Email</label>
              <input
                type="email"
                className="input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
              {loading ? 'Đang gửi...' : 'Gửi email đặt lại mật khẩu'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
