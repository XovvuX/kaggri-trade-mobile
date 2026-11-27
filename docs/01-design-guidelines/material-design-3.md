# Material Design 3 (MD3) — Design Guidelines

> **Phạm vi / Scope:** Tổng hợp nguyên tắc & giá trị cốt lõi của Material Design 3 và bản mở rộng **Material 3 Expressive**, áp dụng cho app mobile **React Native**.
> **Cập nhật / Updated:** 2026-11-18
> **Nguồn / Sources:** m3.material.io, Material 3 Expressive (Google, I/O 2025), Figma Community – *Material 3 Design Kit*, Mobbin (tham khảo pattern).
> **Lưu ý:** Các con số (dp, sp) là giá trị mặc định theo spec; luôn đối chiếu lại tại m3.material.io khi triển khai.

---

## 1. Triết lý / Philosophy

| Nguyên tắc | Giải thích |
|---|---|
| **Personal** | Giao diện thích ứng theo người dùng (Dynamic Color lấy từ hình nền trên Android 12+). |
| **Adaptive** | Layout co giãn theo *window size class* (phone, foldable, tablet). |
| **Expressive** | Dùng màu, hình khối, chuyển động để tạo cảm xúc và dẫn hướng sự chú ý. |
| **Accessible** | Contrast, touch target, và motion phải đáp ứng người dùng khuyết tật. |

---

## 2. Material 3 Expressive (2025–2026)

Expressive là **bản tiến hóa của Material 3, không phải “Material 4”**. Google công bố tháng 5/2025 và triển khai trước trên Pixel (Android 16 QPR1, 9/2025), sau đó lan sang các app Google.

**Điểm mới chính / Key changes**

- **Motion physics:** hệ thống chuyển động dựa trên *spring* (độ cứng/độ nảy), thay cho easing curve + duration cố định; điều khiển bằng token.
- **Shape library mở rộng:** khoảng 35 hình dạng trang trí, có *shape morphing* khi đổi trạng thái.
- **Typography nhấn mạnh:** thêm kiểu chữ *emphasized* để làm nổi bật hành động/thông tin quan trọng.
- **Color:** palette giàu sắc thái hơn, hỗ trợ cá nhân hóa.
- **Component mới/cập nhật (~15):** *Button groups, Split button, FAB menu, Loading indicator, Toolbars*; sau đó cập nhật dần *Menus* (11/2025) và *Time picker* có biến thể cuộn (11/2026).
- **Navigation:** *Navigation drawer* không còn được khuyến nghị cho phone → dùng **Navigation rail** (collapsed/expanded) cho màn lớn; bottom bar dạng thấp (short) quay lại cho phone.
- **Live Updates (Android 16):** thông báo trạng thái theo thời gian thực (giao hàng, gọi xe, điều hướng).

**Áp dụng thực tế:** `react-native-paper` v5 triển khai MD3 chuẩn; các component Expressive mới có thể chưa có sẵn → tự dựng theo spec bằng token (xem `04-design-system/`).

---

## 3. Foundations (giá trị cụ thể)

### 3.1 Color
- **Key colors → Tonal palettes (tone 0–100)** → **Color roles**.
- Roles chính: `primary / onPrimary / primaryContainer / onPrimaryContainer`, `secondary*`, `tertiary*`, `error*`, `surface`, `surfaceContainerLowest…Highest`, `onSurface`, `onSurfaceVariant`, `outline`, `outlineVariant`.
- Light/Dark dùng cùng role, khác tone. Chi tiết: `04-design-system/color-system.md`.

### 3.2 Typography (type scale)
| Role | Size / Line height (sp) | Weight |
|---|---|---|
| Display L / M / S | 57/64 · 45/52 · 36/44 | 400 |
| Headline L / M / S | 32/40 · 28/36 · 24/32 | 400 |
| Title L / M / S | 22/28 · 16/24 · 14/20 | 400 / 500 / 500 |
| Body L / M / S | 16/24 · 14/20 · 12/16 | 400 |
| Label L / M / S | 14/20 · 12/16 · 11/16 | 500 |

### 3.3 Shape (corner radius scale)
`None 0` · `XS 4` · `S 8` · `M 12` · `L 16` · `XL 28` · `Full` (pill/circle) dp.

### 3.4 Elevation
Level 0–5 ≈ `0 / 1 / 3 / 6 / 8 / 12 dp`. MD3 ưu tiên **tonal elevation** (đổi màu surface) hơn shadow nặng.

### 3.5 Motion
- Classic: `standard`, `emphasized` easing; duration 50–1000 ms (nhỏ: 100–200 ms, chuyển màn: 300–500 ms).
- Expressive: *spatial springs* (di chuyển/đổi kích thước) và *effects springs* (màu/opacity).
- Tôn trọng **Reduce Motion** của hệ điều hành.

---

## 4. Layout & Adaptive

| Window size class | Width (dp) | Columns | Margin |
|---|---|---|---|
| Compact (phone dọc) | < 600 | 4 | 16 |
| Medium (foldable/tablet nhỏ) | 600–839 | 8 | 24 |
| Expanded | 840–1199 | 12 | 24 |
| Large | 1200–1599 | 12 | 24 |
| Extra-large | ≥ 1600 | 12 | 24 |

Canonical layouts: **List-detail**, **Supporting pane**, **Feed**. Chi tiết: `02-layout-patterns/responsive-layout.md`.

---

## 5. Components (tổng quan)

| Nhóm | Component | Ghi chú nhanh |
|---|---|---|
| Actions | Button (Elevated/Filled/Tonal/Outlined/Text), FAB, Extended FAB, Icon button, Segmented/Button group | Chi tiết `03-ui-components/buttons.md` |
| Containment | Card (Elevated/Filled/Outlined), Bottom sheet, Dialog | `cards.md` |
| Communication | Snackbar, Badge, Progress, Loading indicator | Snackbar ≤ 1 action |
| Navigation | Navigation bar, Navigation rail, Tabs, Top app bar | `bottom-navigation.md`, `app-bars.md` |
| Selection | Checkbox, Radio, Switch, Chips, Slider, Pickers | |
| Text input | Text field (Filled/Outlined), Search | `forms.md` |

---

## 6. Accessibility (tối thiểu)
- Touch target **≥ 48×48 dp**.
- Contrast text thường **≥ 4.5:1**, text lớn/UI **≥ 3:1**.
- Không chỉ dùng màu để truyền đạt trạng thái.
- Hỗ trợ font scale (sp) và screen reader (TalkBack). Chi tiết: `04-design-system/accessibility.md`.

---

## 7. Áp dụng React Native

```tsx
import { PaperProvider, MD3LightTheme, MD3DarkTheme, Button } from 'react-native-paper';
import { useColorScheme } from 'react-native';

export default function App() {
  const scheme = useColorScheme();
  const theme = scheme === 'dark' ? MD3DarkTheme : MD3LightTheme;
  return (
    <PaperProvider theme={theme}>
      <Button mode="contained" onPress={() => {}}>Continue</Button>
    </PaperProvider>
  );
}
```

- Dynamic Color (Android 12+): dùng thư viện như `@pchmn/expo-material3-theme` để lấy palette hệ thống.
- Điều hướng: `@react-navigation/bottom-tabs` + `react-native-paper` `BottomNavigation.Bar`.

---

## 8. Checklist nhanh
- [ ] Dùng **color roles**, không hard-code hex trong component.
- [ ] Type scale đúng role (Title/Body/Label), không tự chế size.
- [ ] Shape theo scale; nút chính dạng **pill (Full)**.
- [ ] Touch target ≥ 48dp; có state: enabled/hover/focus/pressed/disabled.
- [ ] Hỗ trợ Dark theme + font scale + Reduce Motion.
- [ ] Layout thích ứng theo window size class.
