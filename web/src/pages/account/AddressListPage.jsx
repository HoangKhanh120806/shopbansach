import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Edit3, Plus, Trash2 } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { useToast } from '../../contexts/ToastContext';
import { addressService } from '../../services/addressService';

export default function AddressListPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setAddresses(await addressService.getAddresses());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSetDefault = async (id) => {
    try {
      await addressService.setDefaultAddress(id);
      await load();
      showToast('Đã đặt làm địa chỉ mặc định', 'success');
    } catch (err) {
      showToast(err.message || 'Lỗi cập nhật mặc định', 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await addressService.deleteAddress(id);
      await load();
      showToast('Đã xóa địa chỉ', 'success');
    } catch (err) {
      showToast(err.message || 'Lỗi xóa địa chỉ', 'error');
    }
  };

  return (
    <div style={{ maxWidth: 680, margin: '0 auto' }}>
      <PageHeader
        title="Sổ địa chỉ"
        right={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/addresses/new')}>
            <Plus size={16} /> Thêm địa chỉ
          </button>
        }
      />

      {loading ? (
        <LoadingScreen />
      ) : addresses.length === 0 ? (
        <div className="empty-box">
          <p>Bạn chưa lưu địa chỉ giao hàng nào.</p>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/addresses/new')}>
            Thêm địa chỉ mới
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {addresses.map((addr) => (
            <div key={addr.id} className="card" style={{ padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div>
                  <strong>{addr.fullName}</strong> · <span>{addr.phoneNumber}</span>
                </div>
                {addr.isDefault && (
                  <span className="chip chip-completed">
                    <CheckCircle2 size={13} /> Mặc định
                  </span>
                )}
              </div>
              <p style={{ margin: '8px 0 12px', color: 'var(--on-surface-variant)', fontSize: '0.92rem' }}>
                {addr.addressDetail}, {addr.city}
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {!addr.isDefault && (
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => handleSetDefault(addr.id)}
                  >
                    Đặt mặc định
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={() => navigate(`/addresses/${encodeURIComponent(addr.id)}`)}
                >
                  <Edit3 size={14} /> Sửa
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => handleDelete(addr.id)}
                >
                  <Trash2 size={14} /> Xóa
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
