const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^0\d{9}$/;

export const Validator = {
  validateEmail(email = '') {
    const trimmed = email.trim();
    if (!trimmed) return 'Email không được để trống';
    if (!EMAIL_REGEX.test(trimmed)) return 'Email không đúng định dạng';
    return null;
  },

  validatePassword(password = '') {
    if (!password.trim()) return 'Mật khẩu không được để trống';
    if (password !== password.trim()) return 'Mật khẩu không được chứa khoảng trắng ở đầu hoặc cuối';
    if (password.length < 6) return 'Mật khẩu phải có ít nhất 6 ký tự';
    return null;
  },

  validateName(name = '') {
    const trimmed = name.trim();
    if (!trimmed) return 'Tên không được để trống';
    if (trimmed.length < 2) return 'Tên quá ngắn';
    return null;
  },

  validatePhone(phone = '') {
    const trimmed = phone.trim();
    if (!trimmed) return 'Số điện thoại không được để trống';
    if (!PHONE_REGEX.test(trimmed)) return 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0';
    return null;
  },

  validateBookTitle(title = '') {
    if (!title.trim()) return 'Tên sách không được để trống';
    return null;
  },

  validatePrice(price) {
    if (Number(price) <= 0) return 'Giá sách phải lớn hơn 0';
    return null;
  },

  validateStock(stock) {
    if (Number(stock) < 0) return 'Số lượng tồn kho không được âm';
    return null;
  },

  parsePositivePrice(rawPrice = '') {
    const trimmed = String(rawPrice).trim();
    if (!trimmed) return null;
    const isValid = /^\d+$/.test(trimmed) || /^\d{1,3}([.,]\d{3})+$/.test(trimmed);
    if (!isValid) return null;
    const value = Number(trimmed.replace(/[.,]/g, ''));
    return Number.isInteger(value) && value > 0 ? value : null;
  },
};
