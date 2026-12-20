import { useEffect, useState } from 'react';
import { Camera, User as UserIcon } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { authService } from '../../services/authService';
import { cloudinaryService } from '../../services/cloudinaryService';
import { Validator } from '../../utils/validator';

export default function EditProfilePage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPreviewUrl(user.avatarUrl || '');
    }
  }, [user]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const err = Validator.validateName(name);
    if (err) return showToast(err, 'error');
    if (!user) return;

    setSavingProfile(true);
    try {
      let avatarUrl = null;
      if (selectedFile) {
        avatarUrl = await cloudinaryService.uploadAvatar(selectedFile);
      }
      await authService.updateUserProfile(user.id, name.trim(), avatarUrl);
      await refreshUser();
      setSelectedFile(null);
      showToast('Đã cập nhật hồ sơ thành công!', 'success');
    } catch (error) {
      showToast(error.message || 'Cập nhật hồ sơ thất bại', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!currentPassword.trim()) return showToast('Vui lòng nhập mật khẩu hiện tại', 'error');
    const passErr = Validator.validatePassword(newPassword);
    if (passErr) return showToast(passErr, 'error');

    setSavingPassword(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      showToast('Đổi mật khẩu thành công!', 'success');
    } catch (error) {
      showToast(error.message || 'Đổi mật khẩu thất bại', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div style={{ maxWidth: 560, margin: '0 auto' }}>
      <PageHeader title="Chỉnh sửa hồ sơ" />

      <form className="card" style={{ padding: 22, marginBottom: 20 }} onSubmit={handleSaveProfile}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 22 }}>
          <div style={{ position: 'relative' }}>
            <div
              style={{
                width: 112,
                height: 112,
                borderRadius: '50%',
                overflow: 'hidden',
                background: 'var(--surface-variant)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Avatar"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <UserIcon size={46} color="var(--on-surface-variant)" />
              )}
            </div>
            <label
              style={{
                position: 'absolute',
                bottom: 0,
                right: 0,
                width: 36,
                height: 36,
                borderRadius: '50%',
                background: 'var(--primary)',
                color: 'var(--on-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <Camera size={18} />
              <input type="file" accept="image/*" hidden onChange={handleFileChange} />
            </label>
          </div>
        </div>

        <div className="field-group">
          <label className="field-label">Email</label>
          <input type="email" className="input" value={user?.email || ''} disabled />
        </div>

        <div className="field-group">
          <label className="field-label">Họ và tên</label>
          <input
            type="text"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nhập họ và tên"
          />
        </div>

        <button type="submit" className="btn btn-primary btn-full" disabled={savingProfile}>
          {savingProfile ? 'Đang lưu...' : 'Lưu thông tin'}
        </button>
      </form>

      <form className="card" style={{ padding: 22 }} onSubmit={handleChangePassword}>
        <h3 className="font-serif" style={{ margin: '0 0 14px' }}>
          Đổi mật khẩu
        </h3>
        <div className="field-group">
          <label className="field-label">Mật khẩu hiện tại</label>
          <input
            type="password"
            className="input"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
        </div>
        <div className="field-group">
          <label className="field-label">Mật khẩu mới</label>
          <input
            type="password"
            className="input"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Ít nhất 6 ký tự"
          />
        </div>
        <button type="submit" className="btn btn-outline btn-full" disabled={savingPassword}>
          {savingPassword ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
        </button>
      </form>
    </div>
  );
}
