import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { authService } from '../../services/authService';
import { Validator } from '../../utils/validator';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nameErr = Validator.validateName(name);
    const emailErr = Validator.validateEmail(email);
    const passErr = Validator.validatePassword(password);

    if (nameErr) return showToast(nameErr, 'error');
    if (emailErr) return showToast(emailErr, 'error');
    if (passErr) return showToast(passErr, 'error');
    if (password !== confirmPassword) return showToast('Mật khẩu xác nhận không khớp', 'error');

    setLoading(true);
    try {
      await authService.registerUser(name, email, password);
      await refreshUser();
      showToast('Đăng ký tài khoản thành công!', 'success');
      navigate('/', { replace: true });
    } catch (err) {
      showToast(err.message || 'Đăng ký thất bại', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <form className="auth-card" onSubmit={handleSubmit}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <BookOpen size={28} color="var(--primary)" />
          <h1 className="font-serif" style={{ margin: 0, fontSize: '2rem', color: 'var(--primary)' }}>
            Cozy Reads
          </h1>
        </div>
        <p style={{ margin: '0 0 24px', color: 'var(--on-surface-variant)' }}>
          Tạo tài khoản mới để bắt đầu mua sắm
        </p>

        <h2 className="font-serif" style={{ margin: '0 0 18px', fontSize: '1.35rem' }}>
          Đăng ký
        </h2>

        <div className="field-group">
          <label className="field-label">Họ và tên</label>
          <input
            type="text"
            className="input"
            placeholder="Nguyễn Văn A"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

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

        <div className="field-group">
          <label className="field-label">Mật khẩu</label>
          <input
            type="password"
            className="input"
            placeholder="Ít nhất 6 ký tự"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <div className="field-group">
          <label className="field-label">Nhập lại mật khẩu</label>
          <input
            type="password"
            className="input"
            placeholder="Xác nhận mật khẩu"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>

        <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
          {loading ? 'Đang tạo tài khoản...' : 'Đăng ký'}
        </button>

        <div style={{ textAlign: 'center', marginTop: 18, fontSize: '0.92rem', color: 'var(--on-surface-variant)' }}>
          Đã có tài khoản?{' '}
          <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 700 }}>
            Đăng nhập
          </Link>
        </div>
      </form>
    </div>
  );
}
