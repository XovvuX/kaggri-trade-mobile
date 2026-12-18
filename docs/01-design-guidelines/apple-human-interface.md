# Apple Human Interface Guidelines (HIG) — iOS Design Guidelines

> **Phạm vi / Scope:** Nguyên tắc & giá trị cốt lõi của Apple HIG cho iPhone (iOS 26, **Liquid Glass**) áp dụng cho app **React Native**.
> **Cập nhật / Updated:** 2026-11-18
> **Nguồn / Sources:** developer.apple.com/design/human-interface-guidelines, WWDC25 (session *Get to know the new design system*), Figma Community – *Apple Design Resources (iOS 26 UI Kit)*, Mobbin (tham khảo pattern).
> **Lưu ý:** Apple điều chỉnh kích thước theo thiết bị/OS; ưu tiên dùng **system component** và đối chiếu HIG khi triển khai.

---

## 1. Nguyên tắc / Principles

Thế hệ thiết kế mới (iOS 26) xoay quanh ba ý:

| Nguyên tắc | Giải thích |
|---|---|
| **Hierarchy** | Tách rõ lớp *content* và lớp *controls/navigation* (nổi phía trên content). |
| **Harmony** | Hình khối, độ cong khớp với phần cứng và hệ thống (corner *concentric*). |
| **Consistency** | Theo quy ước nền tảng, dùng component hệ thống để tự động đồng bộ. |

Các nguyên tắc nền tảng lâu năm vẫn đúng: **Clarity, Deference (content first), Depth**.

---

## 2. Liquid Glass (iOS 26)

- **Liquid Glass** là vật liệu trong suốt, phản chiếu/khúc xạ nội dung phía sau, dùng cho **lớp điều khiển & điều hướng** (tab bar, navigation bar, toolbar, sidebar, menu, sheet).
- **Quy tắc vàng:** *glass cho controls, KHÔNG cho content.* Dùng glass trên card/nội dung gây nhiễu thị giác.
- **Tab bar** nổi (floating), dạng capsule, **thu nhỏ khi cuộn** xuống và mở rộng khi cuộn lên.
- **Navigation bar/Toolbar** trong suốt, nổi trên content; bỏ nền đặc và đường kẻ phân tách; nhóm action vào một “bubble” hoặc tách riêng.
- **Search tab:** có thể tách tab cuối thành vai trò *search*, mở thẳng trải nghiệm tìm kiếm.
- Nội dung (ảnh, map, gradient) nên **kéo dài xuống phía sau** thanh glass để hiệu ứng có ý nghĩa (*scroll edge effect*).
- **Biến thể:** `Regular` (mặc định, dễ đọc) và `Clear` (trong hơn, cần nền sáng/giàu hình ảnh).
- Hạn chế tùy biến: không tự đặt màu nền glass; chỉ đổi tint icon/label.
- **Accessibility:** tôn trọng *Reduce Transparency*, *Increase Contrast*, *Reduce Motion* (hệ thống tự điều chỉnh nếu dùng component chuẩn).
- Build bằng Xcode 26 → system component tự nhận glass. App cũ có thể tạm tắt qua key `UIDesignRequiresCompatibility` (chỉ là giải pháp chuyển tiếp).

---

## 3. Foundations (giá trị cụ thể)

### 3.1 Layout
- **Touch target tối thiểu 44×44 pt.**
- Lề ngang chuẩn **16 pt** (một số máy lớn 20 pt) — dùng *layout margins*/safe area thay vì hard-code.
- **Safe area:** top (status bar/Dynamic Island, ~47–62 pt tùy máy), bottom (home indicator ~34 pt). Luôn dùng `react-native-safe-area-context`.
- Corner **continuous** (squircle) và **concentric** với bo góc màn hình/container cha.

### 3.2 Typography — Dynamic Type (font: SF Pro)
| Style | Size / Line height (pt) | Weight |
|---|---|---|
| Large Title | 34 / 41 | Regular |
| Title 1 | 28 / 34 | Regular |
| Title 2 | 22 / 28 | Regular |
| Title 3 | 20 / 25 | Regular |
| Headline | 17 / 22 | Semibold |
| Body | 17 / 22 | Regular |
| Callout | 16 / 21 | Regular |
| Subhead | 15 / 20 | Regular |
| Footnote | 13 / 18 | Regular |
| Caption 1 | 12 / 16 | Regular |
| Caption 2 | 11 / 13 | Regular |

(Giá trị tại cỡ chữ mặc định *Large*; người dùng có thể phóng to tới các cỡ Accessibility.)

### 3.3 Color
- Dùng **semantic/system colors**: `label`, `secondaryLabel`, `systemBackground`, `secondarySystemBackground`, `systemGroupedBackground`, `separator`, `tintColor`…
- Tự động thích ứng Light/Dark/Increased Contrast.
- Một **accent color** nhất quán cho thành phần tương tác.

### 3.4 SF Symbols
- Thư viện icon hệ thống, tự khớp weight với text, có multicolor/hierarchical; ưu tiên hơn icon tự vẽ cho điều hướng.

### 3.5 Motion & Haptics
- Chuyển động mượt, có ý nghĩa, ngắt được (interruptible); tôn trọng Reduce Motion.
- **Haptics** (impact/selection/notification) dùng tiết chế, phản hồi đúng hành động.

---

## 4. Patterns

| Pattern | Quy tắc chính |
|---|---|
| **Navigation** | Tab bar cho section cấp cao (3–5 tab); *navigation stack* cho đi sâu; nút Back kiểu chevron + swipe-back từ cạnh trái. |
| **Modality** | *Sheet* với detent `medium/large`; có cách đóng rõ ràng; tránh modal chồng modal. |
| **Search** | Đặt trong nav bar/tab Search; gợi ý theo ngữ cảnh. |
| **Onboarding** | Ngắn gọn; xin quyền (permission) **đúng thời điểm, có ngữ cảnh**. |
| **Feedback** | Trạng thái loading/progress rõ; xác nhận hành động phá hủy (destructive). |

---

## 5. Components (tổng quan)

| Nhóm | Component | Ghi chú |
|---|---|---|
| Content | List/Table (inset grouped), Collection, Image view | `forms.md`, `cards.md` |
| Navigation | Tab bar, Navigation bar, Toolbar, Sidebar (iPad) | `bottom-navigation.md`, `app-bars.md` |
| Controls | Button (plain/gray/tinted/filled/**glass**), Toggle, Slider, Stepper, Picker, Segmented control | `buttons.md` |
| Presentation | Sheet, Alert, Action sheet, Popover, Context menu | |
| Input | Text field, Search field | `forms.md` |

---

## 6. Accessibility (tối thiểu)
- Hỗ trợ **Dynamic Type** (không cắt chữ, layout co giãn).
- **VoiceOver**: label/hint/trait đầy đủ; thứ tự đọc hợp lý.
- Contrast ≥ 4.5:1; hỗ trợ Increase Contrast, Reduce Transparency, Reduce Motion, Bold Text.
- Không dựa vào màu đơn thuần.
- Chi tiết: `04-design-system/accessibility.md`.

---

## 7. Áp dụng React Native

```tsx
import { Platform, PlatformColor, DynamicColorIOS, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const labelColor = Platform.select({
  ios: PlatformColor('label'),
  default: '#1C1B1F',
});

const tint = Platform.OS === 'ios'
  ? DynamicColorIOS({ light: '#007AFF', dark: '#0A84FF' })
  : '#6750A4';

export default function Screen() {
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 16 }}>
        <Text style={{ color: labelColor, fontSize: 34, fontWeight: '700' }}>Title</Text>
      </View>
    </SafeAreaView>
  );
}
```

- **Navigation native:** `@react-navigation/native-stack` (nav bar/large title native); với Expo Router có *native tabs* để nhận tab bar Liquid Glass thật — *kiểm tra tài liệu phiên bản đang dùng*.
- **Glass effect:** thư viện/module native (ví dụ `expo-glass-effect`) — *xác nhận hỗ trợ theo SDK*; `expo-blur` chỉ là blur, **không phải** Liquid Glass.
- **Icon:** `expo-symbols` (SF Symbols); **Haptics:** `expo-haptics`.
- Chữ: để `allowFontScaling` mặc định (bật) và test với Dynamic Type lớn.

---

## 8. Checklist nhanh
- [ ] Dùng system component/semantic color để tự nhận Light/Dark/Liquid Glass.
- [ ] Touch target ≥ 44pt; tôn trọng safe area.
- [ ] Glass chỉ ở lớp điều khiển; content bleed dưới thanh nổi.
- [ ] Dynamic Type đến cỡ Accessibility không vỡ layout.
- [ ] Back gesture hoạt động; không chặn swipe-back.
- [ ] Test Reduce Transparency / Increase Contrast / Reduce Motion.
