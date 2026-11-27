# Color System — Hệ thống màu

> **Nguồn / Sources:** Material Design 3 (Color roles, Dynamic color, tonal palettes), Apple HIG (Color, Dark Mode, system colors), Figma Community (M3 Design Kit), Mobbin (tham khảo bảng màu app).
> **Cập nhật / Updated:** 2026-11-18

---

## 1. Kiến trúc màu / Color architecture

```
Brand/Key colors  →  Tonal palettes (tone 0–100)  →  Semantic roles  →  Component tokens
 (primary, ...)       (13 tone mỗi palette)           (primary, surface…)   (button.bg, card.bg…)
```

- **Không** dùng hex trực tiếp trong component → dùng **role/semantic token**.
- Light & Dark dùng **cùng role**, khác giá trị tone.
- Tỉ lệ gợi ý **60 / 30 / 10**: nền (surface) / thành phần phụ / accent.

---

## 2. Roles MD3

| Nhóm | Roles |
|---|---|
| Accent | `primary`, `onPrimary`, `primaryContainer`, `onPrimaryContainer` · `secondary*` · `tertiary*` |
| Feedback | `error`, `onError`, `errorContainer`, `onErrorContainer` |
| Surface | `surface`, `surfaceDim`, `surfaceBright`, `surfaceContainerLowest / Low / (mặc định) / High / Highest` |
| Text/Icon | `onSurface`, `onSurfaceVariant` |
| Line | `outline`, `outlineVariant` |
| Khác | `inverseSurface`, `inverseOnSurface`, `inversePrimary`, `scrim`, `shadow` |

**Baseline scheme (tham khảo, seed `#6750A4`):**

| Role | Light | Dark |
|---|---|---|
| primary | `#6750A4` | `#D0BCFF` |
| onPrimary | `#FFFFFF` | `#381E72` |
| primaryContainer | `#EADDFF` | `#4F378B` |
| onPrimaryContainer | `#21005D` | `#EADDFF` |
| secondaryContainer | `#E8DEF8` | `#4A4458` |
| error | `#B3261E` | `#F2B8B5` |
| surface | `#FEF7FF` | `#141218` |
| surfaceContainerLow | `#F7F2FA` | `#1D1B20` |
| surfaceContainer | `#F3EDF7` | `#211F26` |
| surfaceContainerHighest | `#E6E0E9` | `#36343B` |
| onSurface | `#1D1B20` | `#E6E0E9` |
| onSurfaceVariant | `#49454F` | `#CAC4D0` |
| outline | `#79747E` | `#938F99` |
| outlineVariant | `#CAC4D0` | `#49454F` |

> Sinh palette riêng từ màu thương hiệu bằng **Material Theme Builder** (Figma plugin / web) → xuất token JSON.

**Dynamic Color (Android 12+):** palette lấy từ hình nền người dùng; có thể bật/tắt, luôn có fallback palette thương hiệu.

---

## 3. System colors iOS

| Token | Light | Dark |
|---|---|---|
| `systemBlue` (tint mặc định) | `#007AFF` | `#0A84FF` |
| `systemRed` | `#FF3B30` | `#FF453A` |
| `systemGreen` | `#34C759` | `#30D158` |
| `systemOrange` | `#FF9500` | `#FF9F0A` |
| `systemBackground` | `#FFFFFF` | `#000000` |
| `secondarySystemBackground` | `#F2F2F7` | `#1C1C1E` |
| `systemGroupedBackground` | `#F2F2F7` | `#000000` |
| `secondarySystemGroupedBackground` | `#FFFFFF` | `#1C1C1E` |
| `label` | `#000000` | `#FFFFFF` |
| `secondaryLabel` | 60% | 60% |
| `separator` | ~29% | ~60% |

- Dùng **semantic color** (`label`, `systemBackground`…) → tự đổi Light/Dark/Increased Contrast.
- Dark mode iOS: các lớp “nâng” (elevated) sáng dần; không đảo màu máy móc.
- **Liquid Glass:** glass không nhận màu nền tùy ý; icon/label tint theo accent; tránh lạm dụng màu trên glass (giữ dễ đọc).

---

## 4. Màu ngữ nghĩa ngoài hệ thống / Semantic status

| Trạng thái | Gợi ý Light | Dùng |
|---|---|---|
| Success | `#2E7D32` (nền nhẹ `#E8F5E9`) | Hoàn thành, thanh toán OK |
| Warning | `#ED6C02` (nền `#FFF4E5`) | Cảnh báo |
| Info | `#0288D1` (nền `#E5F6FD`) | Thông tin |
| Error | `#B3261E` | Lỗi, hành động phá hủy |

Luôn đi kèm **icon/text**, không chỉ màu (mù màu ~8% nam).

---

## 5. Contrast
| Thành phần | Tối thiểu (WCAG AA) |
|---|---|
| Text thường (< 18pt / < 14pt bold) | **4.5 : 1** |
| Text lớn, icon, viền control | **3 : 1** |
| Text disabled | Không bắt buộc (nhưng vẫn nên nhận biết được) |

Test cả Light, Dark và **Increase Contrast**.

---

## 6. Triển khai React Native

```ts
// theme/colors.ts
export const light = {
  primary: '#6750A4', onPrimary: '#FFFFFF',
  primaryContainer: '#EADDFF', onPrimaryContainer: '#21005D',
  surface: '#FEF7FF', surfaceContainer: '#F3EDF7',
  onSurface: '#1D1B20', onSurfaceVariant: '#49454F',
  outline: '#79747E', outlineVariant: '#CAC4D0',
  error: '#B3261E', onError: '#FFFFFF',
};
export const dark: typeof light = {
  primary: '#D0BCFF', onPrimary: '#381E72',
  primaryContainer: '#4F378B', onPrimaryContainer: '#EADDFF',
  surface: '#141218', surfaceContainer: '#211F26',
  onSurface: '#E6E0E9', onSurfaceVariant: '#CAC4D0',
  outline: '#938F99', outlineVariant: '#49454F',
  error: '#F2B8B5', onError: '#601410',
};
```

```tsx
// theme/ThemeProvider.tsx
import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import { light, dark } from './colors';

const Ctx = createContext(light);
export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const scheme = useColorScheme();
  return <Ctx.Provider value={scheme === 'dark' ? dark : light}>{children}</Ctx.Provider>;
};
export const useColors = () => useContext(Ctx);
```

iOS native-feel: bổ sung `PlatformColor('label')`, `DynamicColorIOS({light, dark})` cho các màu cần khớp hệ thống.

---

## 7. Checklist
- [ ] Mọi màu đến từ token/role; không hex rải rác.
- [ ] Có đủ bộ Light + Dark; test chuyển theme động.
- [ ] Contrast đạt AA (kiểm tra bằng công cụ).
- [ ] Trạng thái không phụ thuộc màu đơn thuần.
- [ ] Accent dùng tiết chế (~10%); 1 màu primary rõ ràng.
- [ ] Fallback khi không có Dynamic Color.
