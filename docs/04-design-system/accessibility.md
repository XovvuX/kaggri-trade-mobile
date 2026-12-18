# Accessibility — Khả năng tiếp cận

> **Nguồn / Sources:** WCAG 2.2, Material Design 3 (Accessibility), Apple HIG (Accessibility), React Native Accessibility docs.
> **Cập nhật / Updated:** 2026-11-18

---

## 1. Nguyên tắc POUR
- **Perceivable** — thấy/nghe được (contrast, alt text, không chỉ dựa vào màu).
- **Operable** — thao tác được (touch target, cử chỉ thay thế, focus).
- **Understandable** — dễ hiểu (nhãn rõ, lỗi cụ thể, nhất quán).
- **Robust** — tương thích assistive tech (VoiceOver, TalkBack, Switch Control).

---

## 2. Ngưỡng bắt buộc tối thiểu

| Hạng mục | Yêu cầu |
|---|---|
| Contrast text thường | **≥ 4.5 : 1** |
| Contrast text lớn / icon / viền control | **≥ 3 : 1** |
| Touch target | **≥ 48 dp (Android) · ≥ 44 pt (iOS)** (WCAG 2.2 AA tối thiểu 24 px kèm khoảng đệm) |
| Font scaling | Dùng được đến **200%** không mất nội dung |
| Màu | Không là cách duy nhất truyền thông tin |
| Cử chỉ phức tạp (kéo, nhiều ngón) | Có phương án thay thế bằng chạm đơn |
| Animation nhấp nháy | Không quá 3 lần/giây |

---

## 3. Screen reader (VoiceOver / TalkBack)

| Prop RN | Tác dụng |
|---|---|
| `accessible` | Gom view thành một đơn vị đọc |
| `accessibilityLabel` | Nhãn đọc (bắt buộc cho icon button, ảnh có ý nghĩa) |
| `accessibilityHint` | Kết quả của hành động (ngắn, tùy chọn) |
| `accessibilityRole` | `button`, `header`, `link`, `tab`, `switch`, `image`… |
| `accessibilityState` | `{ selected, checked, disabled, busy, expanded }` |
| `accessibilityValue` | Giá trị slider/progress |
| `accessibilityLiveRegion` | Android: thông báo thay đổi động (`polite`) |
| `importantForAccessibility` / `accessibilityElementsHidden` | Ẩn phần trang trí |
| `accessibilityActions` | Hành động tùy chỉnh (thay swipe action) |

```tsx
<Pressable
  accessibilityRole="button"
  accessibilityLabel="Add to favorites"
  accessibilityState={{ selected: isFav }}
  onPress={toggleFav}
  hitSlop={8}
>
  <HeartIcon filled={isFav} />
</Pressable>
```

**Quy tắc đọc:**
- Thứ tự đọc = thứ tự logic (trên → dưới, trái → phải).
- Gộp card thành **một** target đọc: “Giày Nike, 1.200.000₫, còn hàng”.
- Tiêu đề section dùng `accessibilityRole="header"` để điều hướng nhanh.
- Ảnh trang trí: ẩn khỏi screen reader.

---

## 4. Hệ thống tùy chọn người dùng

| Tùy chọn | Cách xử lý |
|---|---|
| **Dynamic Type / Font size** | `allowFontScaling` bật; layout linh hoạt; `maxFontSizeMultiplier` khi cần |
| **Bold Text** (iOS) | `AccessibilityInfo.isBoldTextEnabled()` |
| **Reduce Motion** | `AccessibilityInfo.isReduceMotionEnabled()` / `useReducedMotion()` (Reanimated) → giảm/bỏ animation lớn, parallax |
| **Reduce Transparency / Increase Contrast** (iOS) | Giảm/bỏ glass, blur; dùng nền đặc; tăng viền |
| **Dark Mode** | Đủ token + contrast riêng |
| **Screen reader on** | `AccessibilityInfo.isScreenReaderEnabled()` — tránh timeout tự đóng |

```tsx
import { AccessibilityInfo } from 'react-native';
import { useEffect, useState } from 'react';

export function useReduceMotion() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setOn);
    const s = AccessibilityInfo.addEventListener('reduceMotionChanged', setOn);
    return () => s.remove();
  }, []);
  return on;
}
```

---

## 5. Component-level

| Component | Lưu ý a11y |
|---|---|
| Button | Label rõ, role `button`, trạng thái disabled/busy |
| Form | Label hiển thị, lỗi gắn với field, live region khi lỗi, đúng keyboard type |
| Tab bar | `role="tab"`, `selected`, badge đọc được (“3 thông báo”) |
| Modal/Sheet | Focus chuyển vào modal, trả focus khi đóng, nút đóng rõ |
| Toast/Snackbar | Live region; đủ thời gian đọc (≥ 5s) hoặc có hành động giữ lại |
| List swipe action | Cung cấp `accessibilityActions` hoặc menu thay thế |
| Biểu đồ | Cung cấp tóm tắt text/bảng dữ liệu |
| Video/Audio | Phụ đề, transcript, không tự phát âm thanh |

---

## 6. Quy trình kiểm thử
1. **Thủ công:** bật VoiceOver (iOS) / TalkBack (Android) và hoàn thành các luồng chính bằng cử chỉ screen reader.
2. **Font scale:** đặt cỡ lớn nhất; kiểm tra vỡ layout, cắt chữ.
3. **Contrast:** kiểm tra bằng công cụ (Figma plugin Stark/Contrast; Android Accessibility Scanner; Xcode Accessibility Inspector).
4. **Reduce Motion / Transparency / Increase Contrast / Dark Mode** — bật từng cái và rà soát.
5. **Bàn phím/Switch Control** nếu app hỗ trợ bàn phím ngoài.
6. **Tự động:** lint a11y (`eslint-plugin-react-native-a11y`), test với `@testing-library/react-native` (`getByRole`, `getByLabelText`).

---

## 7. Checklist
- [ ] Mọi icon button có `accessibilityLabel`.
- [ ] Contrast AA; không dựa vào màu đơn thuần.
- [ ] Touch target ≥ 48/44; khoảng đệm ≥ 8.
- [ ] Font scale 200% không vỡ; Dynamic Type Accessibility đã test.
- [ ] Reduce Motion / Transparency / Increase Contrast được xử lý.
- [ ] Thứ tự đọc & focus hợp lý; modal quản lý focus.
- [ ] Lỗi form được thông báo; cử chỉ phức tạp có phương án thay thế.
- [ ] Đã test thực tế bằng VoiceOver và TalkBack.
