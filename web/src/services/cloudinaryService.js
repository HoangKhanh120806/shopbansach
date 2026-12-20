import { CLOUDINARY_CONFIG } from '../config/cloudinary';

async function uploadImage(file, uploadPreset, folder) {
  if (!file) throw new Error('Vui lòng chọn tệp ảnh');
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);
  if (folder) {
    formData.append('folder', folder);
  }

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CONFIG.CLOUD_NAME}/image/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData?.error?.message || 'Tải ảnh lên Cloudinary thất bại');
  }

  const data = await response.json();
  if (!data.secure_url) {
    throw new Error('Không nhận được đường dẫn ảnh từ Cloudinary');
  }
  return data.secure_url;
}

export const cloudinaryService = {
  uploadAvatar(file) {
    return uploadImage(file, CLOUDINARY_CONFIG.UPLOAD_PRESET_AVATAR, CLOUDINARY_CONFIG.FOLDER_AVATAR);
  },
  uploadShopAvatar(file) {
    return uploadImage(file, CLOUDINARY_CONFIG.UPLOAD_PRESET_SHOP, CLOUDINARY_CONFIG.FOLDER_SHOP);
  },
  uploadBookCover(file) {
    return uploadImage(file, CLOUDINARY_CONFIG.UPLOAD_PRESET_BOOK, CLOUDINARY_CONFIG.FOLDER_BOOKS);
  },
};
