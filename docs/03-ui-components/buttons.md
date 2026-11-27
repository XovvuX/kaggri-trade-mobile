# Buttons — Nút bấm

> **Nguồn / Sources:** Material Design 3 (Buttons, FAB, Button groups – Expressive), Apple HIG (Buttons), Figma Community (M3 Design Kit, iOS 26 UI Kit), Mobbin (pattern CTA).
> **Cập nhật / Updated:** 2026-11-18

---

## 1. Phân cấp nút / Button hierarchy

| Cấp | Mục đích | MD3 | iOS (HIG) |
|---|---|---|---|
| **Primary** | 1 hành động chính/màn | **Filled** | **Filled** (prominent) |
| **Secondary** | Hành động quan trọng, phụ | **Filled Tonal** / Elevated | **Tinted** / Gray |
| **Tertiary** | Ít quan trọng | **Outlined** | **Plain** (có viền/không) |
| **Low emphasis** | Hủy, link, hành động nhẹ | **Text** | **Plain** |
| **Floating action** | Hành động chính nổi | **FAB / Extended FAB** | Nút trong toolbar / nút glass nổi (iOS 26) |

> **Quy tắc:** mỗi màn **chỉ 1** nút Primary. Cặp hành động: Primary (phải/trên) + Text/Outlined (trái/dưới).

---

## 2. Spec MD3

| Thuộc tính | Giá trị |
|---|---|
| Chiều cao | **40 dp** (touch target **48 dp**) |
| Shape | **Full** (pill) — Expressive cho phép chọn Round/Square |
| Padding ngang | 24 dp (16 dp nếu có icon đầu) |
| Icon | 18 dp, cách label 8 dp |
| Label | Label Large — 14 sp / 500 |
| Disabled | Container 12% onSurface · content 38% onSurface |
| State layer | Hover 8% · Focus 10% · Pressed 10% |

**Kích thước Expressive:** XS 32 · S 40 · M 56 · L 96 · XL 136 dp *(đối chiếu spec hiện hành)*.

**FAB:** Small 40 · Regular 56 · Large 96 dp; Extended FAB cao 56 dp (icon + label). **FAB menu** (Expressive) mở rộng thành nhiều action.

**Button group / Split button (Expressive):** gom nút liên quan; nút kề nhau co/giãn khi nhấn; split button = hành động chính + menu thả.

---

## 3. Spec iOS

| Thuộc tính | Giá trị |
|---|---|
| Touch target | **≥ 44 × 44 pt** |
| Styles | `plain`, `gray`, `tinted`, `filled`; iOS 26 thêm **glass / prominentGlass** |
| Control size | mini / small / medium / large |
| Shape | Capsule (iOS 26 ưu tiên) hoặc bo góc theo size |
| Label | Dùng Headline/Body (17 pt) · động từ ngắn |
| Feedback | Highlight/scale nhẹ khi nhấn, haptic tiết chế |

- Nút phá hủy dùng role **destructive** (đỏ), kèm xác nhận.
- Glass button dành cho **lớp điều khiển nổi trên content** (toolbar, floating), không dùng làm CTA trong form thông thường.

---

## 4. Nội dung nút / Content rules
- Dùng **động từ + đối tượng**: “Add to cart”, “Save changes”. Tránh “OK/Submit” mơ hồ.
- Sentence case (MD3) / Title Case tùy ngôn ngữ app — **giữ nhất quán**.
- Tối đa 1–2 từ trên mobile cho nút nhỏ; không xuống dòng.
- Loading: thay label bằng spinner, **giữ nguyên kích thước**, vô hiệu hóa nhấn lặp.

---

## 5. React Native

```tsx
import { Pressable, Text, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

type Props = {
  title: string;
  onPress: () => void;
  variant?: 'filled' | 'tonal' | 'outlined' | 'text';
  loading?: boolean;
  disabled?: boolean;
};

export function AppButton({ title, onPress, variant = 'filled', loading, disabled }: Props) {
  const isOff = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isOff, busy: loading }}
      disabled={isOff}
      onPress={() => {
        if (Platform.OS === 'ios') Haptics.selectionAsync();
        onPress();
      }}
      android_ripple={{ color: 'rgba(0,0,0,0.12)' }}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && Platform.OS === 'ios' && { opacity: 0.7 },
        isOff && styles.disabled,
      ]}
      hitSlop={{ top: 4, bottom: 4 }} // đảm bảo ≥ 48
    >
      {loading ? <ActivityIndicator /> : <Text style={[styles.label, labelColor[variant]]}>{title}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 48, paddingHorizontal: 24, borderRadius: 999, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  filled: { backgroundColor: '#6750A4' },
  tonal: { backgroundColor: '#E8DEF8' },
  outlined: { borderWidth: 1, borderColor: '#79747E' },
  text: { paddingHorizontal: 12 },
  disabled: { opacity: 0.38 },
  label: { fontSize: 14, fontWeight: '500', letterSpacing: 0.1 },
});
const labelColor = {
  filled: { color: '#FFFFFF' }, tonal: { color: '#1D192B' },
  outlined: { color: '#6750A4' }, text: { color: '#6750A4' },
};
```

> Trong dự án thật: thay hex bằng **token** từ `04-design-system/color-system.md`. Có thể dùng `Button` của `react-native-paper` (MD3) nếu không cần tùy biến sâu.

---

## 6. Checklist
- [ ] Chỉ 1 Primary / màn.
- [ ] Touch target ≥ 48dp (Android) / 44pt (iOS).
- [ ] Đủ state: default, pressed, focused, disabled, loading.
- [ ] Label rõ ràng bằng động từ; contrast ≥ 4.5:1.
- [ ] `accessibilityRole="button"` + trạng thái disabled/busy.
- [ ] Không dùng nút glass làm CTA nội dung.
