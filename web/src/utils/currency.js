const viFormatter = new Intl.NumberFormat('vi-VN');

export function formatPrice(price) {
  const safe = Number.isFinite(Number(price)) ? Number(price) : 0;
  return `${viFormatter.format(safe)}đ`;
}

export function formatDateTime(timestamp) {
  if (!timestamp) return '';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}
