export const BOOK_CATEGORIES = [
  'Văn học',
  'Kinh tế',
  'Tâm lý',
  'Kỹ năng sống',
  'Thiếu nhi',
  'Ngoại ngữ',
  'Truyện tranh',
  'Khác',
];

export const FREE_SHIPPING_THRESHOLD = 500_000;
export const STANDARD_SHIPPING_FEE = 30_000;

export const UserRole = {
  USER: 'USER',
  PENDING_SELLER: 'PENDING_SELLER',
  SELLER: 'SELLER',
  ADMIN: 'ADMIN',
};

export const OrderStatus = {
  PENDING_PAYMENT: 'Chờ thanh toán',
  PENDING: 'Chờ xác nhận',
  SHIPPING: 'Đang giao',
  COMPLETED: 'Đã giao',
  CANCELLED: 'Hủy',
  ALL: ['Chờ thanh toán', 'Chờ xác nhận', 'Đang giao', 'Đã giao', 'Hủy'],
};

export function calculateShippingFee(subtotal) {
  if (!subtotal || subtotal <= 0 || subtotal >= FREE_SHIPPING_THRESHOLD) return 0;
  return STANDARD_SHIPPING_FEE;
}

export function calculateShippingFeeForItems(items) {
  if (!items || items.length === 0) return 0;
  const groups = new Map();
  for (const item of items) {
    const ownerKey = (item.ownerId || '').trim() || '__unknown__';
    if (!groups.has(ownerKey)) groups.set(ownerKey, []);
    groups.get(ownerKey).push(item);
  }
  let totalShipping = 0;
  for (const shopItems of groups.values()) {
    const shopSubtotal = shopItems.reduce((sum, i) => sum + Number(i.price || 0) * Number(i.quantity || 0), 0);
    totalShipping += calculateShippingFee(shopSubtotal);
  }
  return totalShipping;
}

export function isCancelledStatus(status = '') {
  const normalized = status.trim().toLowerCase();
  return normalized === 'hủy' || normalized === 'đã hủy';
}

export function isCompletedStatus(status = '') {
  const normalized = status.trim().toLowerCase();
  return normalized === 'đã giao' || normalized === 'hoàn thành' || normalized === 'thành công';
}

export function allowedNextOrderStatuses(currentStatus = '') {
  const normalized = currentStatus.trim().toLowerCase();
  if (isCancelledStatus(normalized) || isCompletedStatus(normalized)) return [];
  if (normalized === OrderStatus.PENDING_PAYMENT.toLowerCase()) {
    return [OrderStatus.PENDING, OrderStatus.CANCELLED];
  }
  if (normalized === OrderStatus.SHIPPING.toLowerCase()) {
    return [OrderStatus.COMPLETED, OrderStatus.CANCELLED];
  }
  return [OrderStatus.SHIPPING, OrderStatus.CANCELLED];
}

export function getRoleLabel(role) {
  switch (role) {
    case UserRole.ADMIN:
      return 'Quản trị viên';
    case UserRole.SELLER:
      return 'Người bán';
    case UserRole.PENDING_SELLER:
      return 'Chờ duyệt bán hàng';
    default:
      return 'Người mua';
  }
}
