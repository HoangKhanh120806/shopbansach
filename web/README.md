# Cozy Reads Web (React + Vite)

Bản web của ứng dụng **Cozy Reads (`shopbansach`)**, dùng chung dữ liệu với app Android trên **Firebase (Auth + Cloud Firestore)** và **Cloudinary**.

- **URL đang chạy trên Cloudflare:** `https://cozy.hoangkhanh.workers.dev`

## Chạy ở máy cá nhân (Local)

*(Lưu ý: nếu dự án đang nằm trên ổ Google Drive `G:\`, hãy copy thư mục `web/` sang ổ cục bộ như `C:\` trước khi chạy `npm install` để tránh lỗi khóa file của Google Drive.)*

```bash
npm install
npm run dev
```

## Build & Deploy bằng lệnh (Cloudflare Workers Static Assets)

Dự án đã có sẵn cấu hình SPA trong `wrangler.jsonc` (`"not_found_handling": "single-page-application"`).

```bash
npm run build
npx wrangler deploy
```

## Lưu ý cấu hình Firebase Console
1. Trong **Firebase Console → Authentication → Settings → Authorized domains**, thêm domain `cozy.hoangkhanh.workers.dev` (hoặc tên miền riêng của bạn).
2. Nếu muốn ghi đè cấu hình Firebase Web SDK, có thể cấu hình các biến môi trường `VITE_FIREBASE_*` theo `.env.example`.
