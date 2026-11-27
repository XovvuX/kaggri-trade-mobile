# E-commerce Apps — Pattern tham khảo

> **Nguồn / Sources:** Mobbin (thư viện flow/screen, dùng để **nghiên cứu pattern**), Figma Community (UI kit e-commerce, M3 Design Kit, iOS 26 UI Kit), Material Design 3 & Apple HIG.
> **Cập nhật / Updated:** 2026-11-18
> **Lưu ý bản quyền:** File này **tổng hợp pattern chung** quan sát được ở nhiều app mua sắm; không sao chép giao diện/nội dung của app cụ thể nào. Hãy tự đối chiếu ví dụ thực tế trên Mobbin.

---

## 1. Cách nghiên cứu trên Mobbin / Figma Community

**Mobbin — từ khóa tìm kiếm (Screens/Flows):**
`Home`, `Product detail`, `Search`, `Filter & sort`, `Cart`, `Checkout`, `Payment`, `Order tracking`, `Wishlist`, `Reviews`, `Empty state`, `Onboarding`, `Sign up`.
Lọc theo **Category: Shopping / Fashion / Food & Drink**, và theo **Platform: iOS / Android** để so sánh cách mỗi nền tảng xử lý cùng một flow.

**Quy trình đề xuất:**
1. Chọn 5–8 app cùng ngành → xem **flow** (không chỉ screen đơn lẻ).
2. Ghi lại: số bước, vị trí CTA, cách xử lý lỗi/empty/loading.
3. Lập bảng pattern → chọn component MD3/HIG tương ứng.
4. Dựng lại trong Figma (dùng **M3 Design Kit** / **iOS 26 UI Kit** từ Figma Community) rồi mới code.

---

## 2. Flow chính / Core flow

```
Onboarding → Sign in → Home → Search / Category → PLP → PDP → Cart → Checkout → Confirmation → Order tracking
                                       ↑ Wishlist / Profile / Notifications (tab phụ)
```

**Bottom navigation điển hình (4–5 tab):** `Home` · `Categories/Search` · `Wishlist` · `Cart` (badge số lượng) · `Profile`.

---

## 3. Pattern theo màn hình

### 3.1 Home
| Thành phần | Pattern | Component gợi ý |
|---|---|---|
| Search bar | Cố định trên cùng, nhấn mở màn Search | Search bar (MD3) / Search field (iOS) |
| Banner/Promo | Carousel tự động, dot indicator, ≤ 5 slide | Carousel |
| Category | Hàng icon tròn cuộn ngang hoặc lưới 4–5 cột | Chips / Icon grid |
| Flash sale | Countdown + card ngang | Card + Label |
| Gợi ý cho bạn | Lưới 2 cột, infinite scroll | Product card |

### 3.2 Product List (PLP)
- **Filter & Sort** ở thanh sticky: chip nhanh (Brand, Price, Rating) + nút “Filters” mở **bottom sheet** (modal) với nút **Apply / Clear**.
- Hiển thị **số kết quả**, chip filter đang bật (có nút xóa).
- Toggle **grid / list**; ảnh tỉ lệ cố định (4:5 hoặc 1:1).
- Infinite scroll + skeleton; giữ vị trí cuộn khi quay lại từ PDP.

### 3.3 Product Detail (PDP)
| Khối | Pattern |
|---|---|
| Gallery | Ảnh full-width, swipe, số trang (1/6), zoom khi chạm |
| Thông tin | Tên (≤ 2 dòng), giá (to, nổi), giá gốc gạch + % giảm, rating |
| Biến thể | Chip/ swatch cho màu, size; trạng thái hết hàng bị mờ + gạch |
| Giao hàng | Dòng ước tính giao, phí, đổi trả (icon + text ngắn) |
| Nội dung | Accordion: Mô tả, Thông số, Đánh giá |
| **CTA** | **Sticky bottom bar**: [Yêu thích] [Add to cart] (Secondary) + [Buy now] (Primary) |
| Social proof | Review tóm tắt + ảnh người mua |

### 3.4 Cart
- Mỗi dòng: ảnh, tên, biến thể, **stepper số lượng**, giá, xóa (swipe hoặc nút “…”).
- Mã giảm giá: ô nhập + chip gợi ý; hiển thị tiết kiệm được bao nhiêu.
- **Sticky summary**: Tổng + nút **Checkout**; phí vận chuyển/thuế minh bạch sớm.
- Empty state: minh họa + CTA “Continue shopping”.
- “Save for later” / gợi ý bổ sung (không che CTA chính).

### 3.5 Checkout
- **Ít bước nhất**: Địa chỉ → Vận chuyển → Thanh toán → Xác nhận (accordion hoặc stepper có progress).
- **Guest checkout**; điền sẵn địa chỉ/thanh toán đã lưu.
- **Ví/Pay nhanh** (Apple Pay / Google Pay / ví nội địa) đặt nổi bật.
- Tóm tắt đơn luôn hiển thị (thu gọn được); nút “Place order” sticky, rõ tổng tiền.
- Tín hiệu tin cậy: icon khóa, chính sách đổi trả, không bất ngờ về phí.
- Lỗi thanh toán: nêu nguyên nhân + cách sửa, **giữ nguyên giỏ**.

### 3.6 Order tracking
- **Timeline** dọc (Đã đặt → Đang chuẩn bị → Đang giao → Đã giao), mốc hiện tại nổi bật.
- Thông tin shipper/mã vận đơn có nút Copy/Call; (Android) **Live Updates** / (iOS) **Live Activities** cho trạng thái giao hàng.

---

## 4. Ánh xạ sang MD3 / HIG

| Nhu cầu | Material 3 | iOS (HIG) |
|---|---|---|
| Tab chính | Navigation bar | Tab bar (iOS 26 floating) |
| Tìm kiếm | Search bar → Search view | Search tab / search field |
| Lọc | Filter chips + Modal bottom sheet | Sheet (detent medium/large) + segmented/menu |
| Chọn biến thể | Filter/Choice chips | Segmented control / menu picker |
| Giỏ & thanh toán | Filled button full-width sticky | Filled/prominent button |
| Thông báo nhẹ | Snackbar (“Added to cart · Undo”) | Toast tùy biến / banner |
| Xác nhận phá hủy | Dialog | Alert / action sheet |

---

## 5. React Native — gợi ý công nghệ

| Nhu cầu | Gợi ý |
|---|---|
| Danh sách/lưới hiệu năng | `FlashList` (Shopify) hoặc `FlatList` + memo |
| Ảnh | `expo-image` (cache, placeholder blurhash) |
| Bottom sheet | `@gorhom/bottom-sheet` |
| Carousel | `react-native-reanimated-carousel` |
| Form checkout | `react-hook-form` + `zod` |
| State giỏ hàng | Zustand / Redux Toolkit; đồng bộ server |
| Thanh toán | SDK chính thức (Stripe, Apple Pay, Google Pay…) |

```tsx
// Sticky CTA bar ở PDP (tôn trọng safe area)
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function StickyCTA({ children }: { children: React.ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={{
      position: 'absolute', left: 0, right: 0, bottom: 0,
      flexDirection: 'row', gap: 12,
      paddingHorizontal: 16, paddingTop: 12, paddingBottom: bottom + 12,
      backgroundColor: '#FEF7FF', borderTopWidth: 1, borderTopColor: '#CAC4D0',
    }}>
      {children}
    </View>
  );
}
```

---

## 6. Sai lầm thường gặp
- Ẩn **phí giao hàng/thuế** đến cuối checkout → bỏ giỏ.
- CTA nhỏ, không sticky ở PDP; nhiều CTA cạnh tranh.
- Bắt **tạo tài khoản** trước khi mua.
- Filter không có nút “Clear” hoặc không giữ trạng thái.
- Ảnh nặng, không placeholder → giật/nhảy layout.
- Không có empty/error state cho giỏ, tìm kiếm, đơn hàng.

---

## 7. Checklist
- [ ] Flow Home → PDP → Cart → Checkout ≤ 4–5 chạm cho mua nhanh.
- [ ] CTA chính sticky, trong thumb zone, ≥ 48/44.
- [ ] Giá, phí, thuế hiển thị sớm và nhất quán.
- [ ] Filter/Sort dùng bottom sheet, có Apply/Clear + số kết quả.
- [ ] Đủ skeleton/empty/error cho mọi list.
- [ ] A11y: label cho stepper, badge giỏ hàng (“3 mục trong giỏ”), contrast giá khuyến mãi.
