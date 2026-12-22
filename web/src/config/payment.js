export const PAYMENT = {
  MOMO_PHONE: '0368037775',
  MOMO_OWNER: 'Hoang Khanh',
  // Nội dung mã QR "Nhận tiền" lấy từ ví MoMo (giống PaymentUtils.kt)
  MOMO_QR:
    '00020101021138540010A00000072701240006971025011003680377750208QRIBFTTA53037045802VN62450515MOMOW2W891272250622yuHo62UdfULHML46DLDiVQ6304AE2A',
};

export const isOnlinePayment = (m) => m === 'momo';

const tlv = (id, value) => id + String(value.length).padStart(2, '0') + value;

function crc16(data) {
  let crc = 0xffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function momoQrPayload(amount, content) {
  const fields = {};
  const data = PAYMENT.MOMO_QR;
  for (let i = 0; i + 4 <= data.length; ) {
    const len = Number(data.slice(i + 2, i + 4));
    fields[data.slice(i, i + 2)] = data.slice(i + 4, i + 4 + len);
    i += 4 + len;
  }
  delete fields['63'];
  fields['01'] = '12';
  fields['54'] = String(amount);
  fields['62'] = (fields['62'] || '') + tlv('08', content);
  const body =
    Object.keys(fields)
      .sort()
      .map((id) => tlv(id, fields[id]))
      .join('') + '6304';
  return body + crc16(body);
}

export const paymentLabel = (m) =>
  ({ momo: 'Ví MoMo', banking: 'Chuyển khoản ngân hàng' })[m] || 'Tiền mặt khi nhận hàng (COD)';
