# Kaggri-Trade Mobile

Ứng dụng di động sàn thương mại nông sản B2B **Kaggri-Trade** — kết nối trực tiếp nhà vườn, hợp tác xã (Vendor) với đối tác thu mua (Buyer) trên cùng hệ thống Backend với bản Web.

---

## 1. Công nghệ sử dụng

- **Expo SDK 58** + **Expo Router** (file-based routing)
- **React 19.3** + **React Native 0.88.1** + **TypeScript (strict)**
- **Zustand** (quản lý state xác thực, giỏ hàng, checkout)
- **expo-file-system** (tải & lưu cache ảnh cục bộ trên thiết bị cho Expo Go)
- **react-native-webview** (tích hợp thanh toán PayOS ngay trong ứng dụng)
- **expo-document-picker** & **expo-image-picker** (tải lên hồ sơ pháp lý và chữ ký điện tử)

---

## 2. Tính năng chính

### Luồng Người mua (Buyer)
- **Chợ nông sản & Chi tiết sản phẩm:** tìm kiếm, lọc theo danh mục / vùng trồng / tình trạng hàng / khoảng giá, xem bảng giá sỉ theo số lượng (MOQ) và gallery ảnh.
- **Giỏ hàng, Báo giá & Đặt đơn:** đồng bộ giỏ hàng với Backend, tạo báo giá checkout (có hiệu lực 15 phút), chọn phương thức thanh toán theo từng nhà cung cấp (`FULL_PAYMENT`, `DEPOSIT_ON_RECEIPT`, `PARTIAL_CREDIT`, `FULL_CREDIT`).
- **Thanh toán & Theo dõi đơn hàng:** thanh toán PayOS in-app WebView hoặc mô phỏng, theo dõi tiến độ đơn, lịch sử trạng thái và xác nhận nghiệm thu hàng.
- **Tín dụng & Công nợ:** nộp hồ sơ xin hạn mức mua chịu theo nhà cung cấp, theo dõi tổng công nợ / khoản phải trả / quá hạn, xin gia hạn và thanh toán công nợ.

### Luồng Nhà cung cấp (Vendor)
- **Tổng quan & Quản lý sản phẩm:** xem trạng thái đủ điều kiện bán hàng, tạo/sửa sản phẩm, gửi duyệt, bật/tắt hiển thị, điều chỉnh tồn kho & cấu hình đặt trước (preorder).
- **Quản lý đơn hàng B2B:** xác nhận/từ chối đơn đặt trước, chuẩn bị hàng, phân bổ tồn kho, sẵn sàng giao và cập nhật giao hàng.
- **Onboarding & Hợp đồng điện tử:** lưu nháp, upload/xóa tài liệu pháp lý, nộp hồ sơ xét duyệt, theo dõi lịch sử duyệt và ký thỏa thuận hợp tác điện tử.
- **Chính sách thanh toán, Tín dụng & Đối soát:** cấu hình chính sách bán hàng/tín dụng gian hàng, duyệt hồ sơ mua chịu của Buyer, theo dõi công nợ phải thu, kỳ đối soát (settlement) và lịch sử chi trả (payout).

> **Lưu ý:** Một số màn hình phụ trợ (`buyer/dispute`, `buyer/subscriptions`, `vendor/supply-plan`, `vendor/subscriptions`, `vendor/disputes`, `vendor/quotes`, `vendor/chat/[id]`) hiện dùng dữ liệu/trạng thái cục bộ để mô phỏng luồng UI.

---

## 3. Cấu trúc thư mục

```text
apps/mobile/
├── app/
│   ├── _layout.tsx                 # Root Stack Navigator
│   ├── index.tsx                   # Điều hướng vào Chợ Nông Sản
│   ├── auth/
│   │   ├── login.tsx               # Đăng nhập (Buyer / Vendor)
│   │   └── register.tsx            # Đăng ký tài khoản
│   ├── (buyer)/                    # Luồng Người mua (Bottom Tabs)
│   │   ├── _layout.tsx
│   │   ├── index.tsx               # Chợ Nông Sản (Tìm kiếm, Bộ lọc Sheet, FlatList 2 cột)
│   │   ├── orders.tsx              # Đơn mua của tôi (Tabs + Badge đếm đơn)
│   │   └── profile.tsx             # Trung tâm tài khoản Buyer
│   ├── buyer/
│   │   ├── product/[id].tsx        # Chi tiết nông sản (Gallery, Bảng giá sỉ)
│   │   ├── cart.tsx                # Giỏ hàng thu mua (đồng bộ API Backend)
│   │   ├── checkout.tsx            # Địa chỉ giao nhận, báo giá & chọn phương thức TT/công nợ
│   │   ├── payment.tsx             # Thanh toán đơn hàng (PayOS WebView / Mock)
│   │   ├── order-success.tsx       # Xác nhận đặt hàng / thanh toán thành công
│   │   ├── order/[id].tsx          # Chi tiết đơn hàng, lịch sử trạng thái & nghiệm thu
│   │   ├── credit-application.tsx  # Đăng ký hạn mức tín dụng mua chịu
│   │   ├── debts.tsx               # Tổng quan công nợ, khoản phải trả & xin gia hạn
│   │   ├── debt-payment.tsx        # Thanh toán công nợ (PayOS / Mock)
│   │   ├── profile-edit.tsx        # Chỉnh sửa hồ sơ cá nhân & doanh nghiệp
│   │   ├── dispute.tsx             # Khiếu nại & Tranh chấp (UI mô phỏng cục bộ)
│   │   └── subscriptions.tsx       # Đơn giao định kỳ (UI mô phỏng cục bộ)
│   ├── (vendor)/                   # Luồng Nhà cung cấp (Bottom Tabs)
│   │   ├── _layout.tsx
│   │   ├── index.tsx               # Tổng quan KPI & Vận hành nhanh
│   │   ├── orders.tsx              # Quản lý đơn bán B2B
│   │   ├── products.tsx            # Danh sách nông sản của tôi + FAB Đăng bán
│   │   └── profile.tsx             # Trung tâm tài khoản Vendor
│   └── vendor/
│       ├── order/[id].tsx          # Xử lý đơn bán (Preorder, Kho, Giao hàng)
│       ├── product-edit.tsx        # Tạo / Sửa sản phẩm & gửi xét duyệt
│       ├── inventory.tsx           # Điều chỉnh tồn kho & cấu hình đặt trước
│       ├── onboarding-form.tsx     # Hồ sơ pháp lý, upload/xóa tài liệu & lịch sử duyệt
│       ├── agreement.tsx           # Thỏa thuận hợp tác & ký số điện tử
│       ├── payment-policy.tsx      # Cấu hình chính sách thanh toán gian hàng
│       ├── credit.tsx              # Duyệt hồ sơ tín dụng & quản lý tài khoản công nợ Buyer
│       ├── settlement.tsx          # Công nợ phải thu, kỳ đối soát & chi trả (Payout)
│       ├── supply-plan.tsx         # Kế hoạch thu hoạch (UI mô phỏng cục bộ)
│       ├── subscriptions.tsx       # Đề xuất đơn định kỳ (UI mô phỏng cục bộ)
│       ├── disputes.tsx            # Tranh chấp & Bồi hoàn (UI mô phỏng cục bộ)
│       ├── quotes.tsx              # Tạo báo giá sỉ (UI mô phỏng cục bộ)
│       └── chat/[id].tsx           # Phòng đàm phán khách sỉ (UI mô phỏng cục bộ)
├── scripts/
│   └── start-pbl6.mjs              # TCP proxy 3101 -> 3100 + khởi động Expo cho PBL6 Demo
└── src/
    ├── components/                 # UI Components dùng chung (RemoteImage, ProductCard, OrderCard...)
    ├── data/                       # Dữ liệu dự phòng khi Backend offline
    ├── services/                   # API client (`api.ts`) & Service layer (`index.ts`)
    ├── stores/                     # Zustand stores (`auth-store`, `cart-store`, `checkout-store`)
    ├── theme/                      # Design tokens (màu sắc, typography, spacing, tabularNums)
    ├── types/                      # TypeScript types
    └── utils/                      # Helpers (`index.ts`, `image-cache.ts`, `product-image-map.ts`)
```

---

## 4. Yêu cầu môi trường

- **Node.js** `>= 18` và **npm**
- **Backend Kaggri-Trade** đang chạy (mặc định tại cổng `3000`, prefix `/api/v1`)
- Trên điện thoại thật: ứng dụng **Expo Go** (App Store / Google Play)

---

## 5. Cài đặt & Chạy dự án

### Bước 1: Cài đặt thư viện
```powershell
cd apps/mobile
npm install
```

### Bước 2: Cấu hình biến môi trường (`.env`)
Tạo file `.env` trong thư mục `apps/mobile/` (không commit file `.env` lên Git):

```env
EXPO_PUBLIC_API_BASE_URL=http://localhost:3000/api/v1
```

> **Cơ chế tự động nhận IP LAN trên Expo Go & Web:**  
> - **Trên Web:** Ứng dụng ưu tiên sử dụng giá trị trong `EXPO_PUBLIC_API_BASE_URL` (mặc định `http://localhost:3000/api/v1`).
> - **Trên Expo Go (điện thoại thật qua cùng mạng Wi-Fi):** `src/services/api.ts` tự động đọc IP LAN của máy tính đang chạy Metro (`Constants.expoConfig.hostUri`) kết hợp cổng trong `EXPO_PUBLIC_API_BASE_URL` (mặc định `3000`) nếu URL đang trỏ `localhost` hoặc IP nội bộ.
> - Nếu cấu hình domain công khai (`https://...`), ứng dụng ưu tiên dùng trực tiếp URL trong `EXPO_PUBLIC_API_BASE_URL`.

### Bước 3: Khởi động ứng dụng

#### Cách A — Chạy với Backend Dev thông thường (cổng `3000`)
```powershell
npx expo start -c
```

#### Cách B — Chạy với Backend Demo PBL6 (cổng `3100`, DB cục bộ)
Backend Demo PBL6 (`npm run pbl6:start` ở `be/`) chỉ lắng nghe `127.0.0.1:3100`. Để chạy Mobile cho cả **Web** và **Expo Go qua LAN**, dùng lệnh:
```powershell
npm run start:pbl6
```
Script `scripts/start-pbl6.mjs` sẽ tự động:
1. Mở TCP proxy `0.0.0.0:3101 -> 127.0.0.1:3100` để điện thoại trong mạng LAN kết nối được Backend Demo.
2. Đặt `EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:3101/api/v1` và khởi động Expo Metro.

> **Tài khoản demo PBL6:**
> - **Buyer:** `buyer1@pbl6.example`
> - **Vendor:** `vendor001@example.com`
> - Mật khẩu lấy từ biến `DEMO_PASSWORD` trong file `.env.pbl6-demo` của Backend (không commit file môi trường lên Git).

Sau khi Metro Bundler khởi động:
- **Điện thoại thật (Android / iOS):** Mở **Expo Go** và quét mã QR trên terminal (điện thoại và máy tính dùng **chung mạng Wi-Fi**).
- **Trình duyệt Web:** Nhấn phím `w` (hoặc `npm run web`).
- **Android Emulator:** Nhấn phím `a` (hoặc `npm run android`).
- **iOS Simulator (macOS):** Nhấn phím `i` (hoặc `npm run ios`).

### Bước 4: Kiểm tra TypeScript
```powershell
npx tsc --noEmit
```

---

## 6. Cơ chế tải & cache ảnh sản phẩm trên Expo Go

Ứng dụng dùng component dùng chung `src/components/RemoteImage.tsx` kết hợp bộ tải/cache `src/utils/image-cache.ts` và bảng tra cứu `src/utils/product-image-map.ts`:

- **Trên Web:** Render trực tiếp thẻ `<Image>` qua trình duyệt.
- **Trên Native (Expo Go Android / iOS):**
  - Tải ảnh qua `expo-file-system` (`File.downloadFileAsync`) lưu vào thư mục cache cục bộ của thiết bị (`kaggri-img-cache`), tránh lỗi React Native Fabric `<Image>` bỏ qua custom `headers` trên Android.
  - Tự động gửi `User-Agent` tuân thủ chuẩn Wikimedia Policy cho cả URL Wikimedia Commons lẫn endpoint `/api/v1/products/:id/images/:imageId` có `302 Redirect` (bỏ qua custom header nếu phát hiện presigned Cloud URL).
  - Hàng đợi giới hạn đồng thời tối đa 3 request, gộp trùng URL đang tải, giảm bậc kích thước thumbnail cho danh sách (`330px` / `500px`) và retry 1 lần có backoff khi gặp `429`/`503`.
  - Tự động hiển thị fallback (emoji/placeholder) khi đang tải hoặc ảnh lỗi.
- **Đồng bộ ảnh đa màn hình (`product-image-map.ts`):** Tự động lưu map `productId -> imageUrl` khi tải catalog, chi tiết sản phẩm, giỏ hàng hoặc danh sách sản phẩm Vendor, giúp các màn hình Đơn hàng (Buyer/Vendor) và Thanh toán hiển thị đúng ảnh sản phẩm dù API đơn hàng chỉ trả về `productId`.

---

## 7. Khắc phục lỗi thường gặp trên Expo Go

### Không kết nối được Backend qua LAN
1. **Mở cổng `3000` (hoặc `3101` khi chạy `npm run start:pbl6`) trên Windows Firewall** (PowerShell quyền **Administrator**):
   ```powershell
   New-NetFirewallRule -DisplayName "Kaggri Backend 3000" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow
   New-NetFirewallRule -DisplayName "Kaggri PBL6 Proxy 3101" -Direction Inbound -Protocol TCP -LocalPort 3101 -Action Allow
   ```
2. **Kiểm tra `HOST` của Backend:** Đảm bảo Backend lắng nghe trên `0.0.0.0` (hoặc dùng `npm run start:pbl6` cho Backend Demo PBL6).
3. **Kiểm tra Wi-Fi:** Điện thoại và máy tính phải cùng mạng Wi-Fi (tránh Wi-Fi công cộng bật *Client Isolation*).
4. **Kiểm tra nhanh từ trình duyệt điện thoại:** Mở `http://<IP_MAY_TINH>:3000/api/docs` (hoặc `:3101/api/docs` với chế độ PBL6). Nếu mở được Swagger nghĩa là mạng LAN đã thông.

### Ảnh sản phẩm chưa cập nhật sau khi cài gói mới
- Chạy lại `npx expo start -c` để xóa cache Metro và reload ứng dụng trên Expo Go.
