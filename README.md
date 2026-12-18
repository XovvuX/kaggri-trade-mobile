# Kaggri-Trade Mobile

Ứng dụng di động sàn thương mại nông sản B2B **Kaggri-Trade** — kết nối trực tiếp nhà vườn, hợp tác xã (Vendor) với đối tác thu mua (Buyer).

---

## 1. Công nghệ sử dụng

- **Expo SDK 58** + **Expo Router** (file-based routing)
- **React 19.3** + **React Native 0.88.1** + **TypeScript**
- **Zustand** (quản lý state giỏ hàng, checkout, xác thực)
- **react-native-webview** (tích hợp cổng thanh toán PayOS ngay trong ứng dụng)
- **expo-document-picker** & **expo-image-picker** (tải lên tài liệu pháp lý và chữ ký điện tử)

---

## 2. Cấu trúc thư mục

```text
apps/mobile/
├── app/
│   ├── _layout.tsx                 # Root Stack Navigator
│   ├── index.tsx                   # Điều hướng thẳng vào Chợ Nông Sản
│   ├── auth/
│   │   ├── login.tsx               # Đăng nhập (Buyer / Vendor)
│   │   └── register.tsx            # Đăng ký tài khoản
│   ├── (buyer)/                    # Luồng Người mua (Bottom Tabs)
│   │   ├── _layout.tsx
│   │   ├── index.tsx               # Chợ Nông Sản (Tìm kiếm, Bộ lọc Sheet, FlatList 2 cột)
│   │   ├── orders.tsx              # Đơn mua của tôi (Underline Tabs + Badge đếm đơn)
│   │   └── profile.tsx             # Trung tâm tài khoản Buyer (Account Hub)
│   ├── buyer/
│   │   ├── product/[id].tsx        # Chi tiết nông sản (Gallery, Bảng giá sỉ, Snackbar)
│   │   ├── cart.tsx                # Giỏ hàng thu mua (đồng bộ API Backend)
│   │   ├── checkout.tsx            # Thông tin giao nhận, VAT & Báo giá (15 phút)
│   │   ├── payment.tsx             # Thanh toán PayOS in-app WebView
│   │   ├── order-success.tsx       # Xác nhận đặt hàng / thanh toán thành công
│   │   ├── order/[id].tsx          # Chi tiết đơn hàng & Tiến độ 4 bước
│   │   ├── profile-edit.tsx        # Chỉnh sửa hồ sơ & thông tin xuất hóa đơn
│   │   ├── dispute.tsx             # Khiếu nại & Tranh chấp (UI mô phỏng cục bộ)
│   │   └── subscriptions.tsx       # Đơn giao định kỳ (UI mô phỏng cục bộ)
│   ├── (vendor)/                   # Luồng Nhà cung cấp (Bottom Tabs)
│   │   ├── _layout.tsx
│   │   ├── index.tsx               # Tổng quan KPI & Vận hành nhanh
│   │   ├── orders.tsx              # Quản lý đơn hàng B2B (Tabs + Badge)
│   │   ├── products.tsx            # Danh sách nông sản của tôi + FAB Đăng bán
│   │   └── profile.tsx             # Trung tâm tài khoản Vendor
│   └── vendor/
│       ├── order/[id].tsx          # Chi tiết & xử lý đơn (Preorder, Kho, Giao hàng)
│       ├── product-edit.tsx        # Tạo / Sửa sản phẩm & gửi xét duyệt
│       ├── inventory.tsx           # Quản lý tồn kho & cấu hình đặt trước
│       ├── onboarding-form.tsx     # Hồ sơ pháp lý, upload/xóa tài liệu & lịch sử duyệt
│       ├── agreement.tsx           # Thỏa thuận hợp tác & ký số điện tử
│       ├── supply-plan.tsx         # Kế hoạch thu hoạch (UI mô phỏng cục bộ)
│       ├── subscriptions.tsx       # Đề xuất đơn định kỳ (UI mô phỏng cục bộ)
│       ├── disputes.tsx            # Tranh chấp & Bồi hoàn (UI mô phỏng cục bộ)
│       ├── settlement.tsx          # Ví & Đối soát (UI mô phỏng cục bộ)
│       ├── quotes.tsx              # Tạo báo giá sỉ (UI mô phỏng cục bộ)
│       └── chat/[id].tsx           # Phòng đàm phán khách sỉ (UI mô phỏng cục bộ)
└── src/
    ├── components/                 # UI Components dùng chung (Button, Input, Header, ProductCard...)
    ├── services/                   # API client (`api.ts`) & Service layer
    ├── stores/                     # Zustand stores (`auth-store`, `cart-store`, `checkout-store`)
    ├── theme/                      # Design tokens (màu sắc, typography, spacing, tabularNums)
    ├── types/                      # TypeScript types
    └── utils/                      # Helpers (định dạng tiền tệ, ngày, trạng thái đơn)
```

---

## 3. Yêu cầu môi trường

- **Node.js** (>= 18 khuyến nghị) và **npm**
- **Backend Kaggri-Trade** đang chạy (mặc định tại cổng `3000`, prefix `/api/v1`)
- Trên điện thoại thật: cài ứng dụng **Expo Go** (từ App Store hoặc Google Play)

---

## 4. Cài đặt & Chạy dự án

### Bước 1: Cài đặt thư viện
```powershell
cd apps/mobile
npm install
```

### Bước 2: Cấu hình biến môi trường (`.env`)
Tạo file `.env` ngay trong thư mục `apps/mobile/` (nếu chưa có):

```env
EXPO_PUBLIC_API_BASE_URL=http://localhost:3000/api/v1
```

> **Cơ chế tự động nhận IP LAN trên Expo Go:**  
> Khi chạy trên điện thoại thật qua cùng mạng Wi-Fi, `src/services/api.ts` sẽ tự động đọc IP LAN của máy tính đang chạy Metro (`Constants.expoConfig.hostUri`) để kết nối tới cổng `3000` của Backend (nếu `EXPO_PUBLIC_API_BASE_URL` đang là `localhost` hoặc IP nội bộ).  
> Nếu deploy lên server công khai (`https://...`), app sẽ ưu tiên dùng nguyên URL trong `EXPO_PUBLIC_API_BASE_URL`.

### Bước 3: Khởi động ứng dụng
```powershell
npx expo start -c
```

Sau khi Metro Bundler khởi động, bạn có thể:
- **Điện thoại thật (Android / iOS):** Mở **Expo Go** và quét mã QR hiển thị trên terminal (đảm bảo điện thoại và máy tính dùng **chung một mạng Wi-Fi**).
- **Trình duyệt Web:** Nhấn phím `w`.
- **Android Emulator:** Nhấn phím `a`.
- **iOS Simulator (macOS):** Nhấn phím `i`.

### Bước 4: Kiểm tra TypeScript
```powershell
npx tsc --noEmit
```

---

## 5. Khắc phục lỗi kết nối Backend trên Expo Go

Nếu bản Web chạy bình thường nhưng điện thoại dùng Expo Go không gọi được API Backend:

1. **Mở cổng `3000` trên Windows Firewall** (mở PowerShell với quyền **Administrator**):
   ```powershell
   New-NetFirewallRule -DisplayName "Kaggri Backend 3000" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow
   ```
2. **Kiểm tra cấu hình `HOST` của Backend:** Đảm bảo Backend lắng nghe trên `0.0.0.0` (không phải `127.0.0.1`).
3. **Kiểm tra mạng Wi-Fi:** Điện thoại và máy tính phải cùng mạng Wi-Fi (tránh Wi-Fi công cộng có bật *Client Isolation*).
4. **Kiểm tra nhanh từ trình duyệt điện thoại:** Mở `http://<IP_MAY_TINH>:3000/api/docs` trên Safari/Chrome của điện thoại. Nếu mở được Swagger nghĩa là kết nối LAN đã thông, hãy chạy lại `npx expo start -c`.
