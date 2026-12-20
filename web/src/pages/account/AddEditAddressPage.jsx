import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { useToast } from '../../contexts/ToastContext';
import { addressService } from '../../services/addressService';
import { Validator } from '../../utils/validator';

export default function AddEditAddressPage() {
  const { addressId } = useParams();
  const isEdit = Boolean(addressId && addressId !== 'new');
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [addressDetail, setAddressDetail] = useState('');
  const [city, setCity] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    addressService
      .getAddressById(addressId)
      .then((addr) => {
        if (addr) {
          setFullName(addr.fullName || '');
          setPhoneNumber(addr.phoneNumber || '');
          setAddressDetail(addr.addressDetail || '');
          setCity(addr.city || '');
          setIsDefault(Boolean(addr.isDefault));
        }
      })
      .finally(() => setLoading(false));
  }, [addressId, isEdit]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const phoneErr = Validator.validatePhone(phoneNumber);
    if (!fullName.trim() || !addressDetail.trim() || !city.trim()) {
      return showToast('Vui lòng nhập đầy đủ thông tin địa chỉ', 'error');
    }
    if (phoneErr) return showToast(phoneErr, 'error');

    setSaving(true);
    try {
      await addressService.saveAddress({
        id: isEdit ? addressId : '',
        fullName,
        phoneNumber,
        addressDetail,
        city,
        isDefault,
      });
      showToast(isEdit ? 'Đã cập nhật địa chỉ' : 'Đã thêm địa chỉ mới', 'success');
      navigate('/addresses', { replace: true });
    } catch (err) {
      showToast(err.message || 'Lưu địa chỉ thất bại', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingScreen />;

  return (
    <div style={{ maxWidth: 540, margin: '0 auto' }}>
      <PageHeader title={isEdit ? 'Sửa địa chỉ' : 'Thêm địa chỉ mới'} />

      <form className="card" style={{ padding: 22 }} onSubmit={handleSubmit}>
        <div className="field-group">
          <label className="field-label">Họ và tên</label>
          <input
            type="text"
            className="input"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nguyễn Văn A"
          />
        </div>
        <div className="field-group">
          <label className="field-label">Số điện thoại</label>
          <input
            type="tel"
            className="input"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="09xxxxxxxx"
          />
        </div>
        <div className="field-group">
          <label className="field-label">Địa chỉ chi tiết</label>
          <input
            type="text"
            className="input"
            value={addressDetail}
            onChange={(e) => setAddressDetail(e.target.value)}
            placeholder="Số nhà, đường, phường/xã"
          />
        </div>
        <div className="field-group">
          <label className="field-label">Tỉnh / Thành phố</label>
          <input
            type="text"
            className="input"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="TP. Hồ Chí Minh"
          />
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={isDefault}
            onChange={(e) => setIsDefault(e.target.checked)}
            style={{ width: 18, height: 18 }}
          />
          <span>Đặt làm địa chỉ mặc định</span>
        </label>

        <button type="submit" className="btn btn-primary btn-full" disabled={saving}>
          {saving ? 'Đang lưu...' : 'Lưu địa chỉ'}
        </button>
      </form>
    </div>
  );
}
