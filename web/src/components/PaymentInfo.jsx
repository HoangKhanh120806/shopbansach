import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { PAYMENT, isOnlinePayment, momoQrPayload } from '../config/payment';
import { formatPrice } from '../utils/currency';

export default function PaymentInfo({ order, orders = [order] }) {
  const [qr, setQr] = useState('');
  const content = order.paymentCode || `DH${order.id.slice(-6).toUpperCase()}`;
  // Các đơn đặt cùng lần thanh toán chung một mã
  const group = order.paymentCode
    ? orders.filter(
        (o) => o.paymentCode === order.paymentCode && o.createdAt === order.createdAt && o.status === 'Chờ thanh toán'
      )
    : [order];
  const total = group.reduce((sum, o) => sum + Number(o.totalPrice || 0), 0);
  const online = isOnlinePayment(order.paymentMethod);

  useEffect(() => {
    if (!online) return;
    QRCode.toDataURL(momoQrPayload(total, content), { width: 480 }).then(setQr);
  }, [online, total, content]);

  if (!online) return null;

  return (
    <div style={{ textAlign: 'center', marginTop: 14 }}>
      {qr && <img src={qr} alt="Mã QR chuyển tiền" style={{ maxWidth: 240, width: '100%' }} />}
      <div>Số MoMo: <strong>{PAYMENT.MOMO_PHONE}</strong> ({PAYMENT.MOMO_OWNER})</div>
      <div>Số tiền: <strong>{formatPrice(total)}</strong></div>
      <div>Nội dung: <strong>{content}</strong></div>
      <small>Chuyển trong 24 giờ. Đơn được gửi đến shop sau khi admin xác nhận tiền.</small>
    </div>
  );
}
