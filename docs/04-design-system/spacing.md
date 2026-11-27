# Spacing, Shape & Elevation — Khoảng cách, bo góc, độ nổi

> **Nguồn / Sources:** Material Design 3 (Layout, Shape, Elevation), Apple HIG (Layout, Spacing), Figma Community (auto-layout kits), Mobbin.
> **Cập nhật / Updated:** 2026-11-18

---

## 1. Spacing scale (base 4)

| Token | Giá trị | Dùng cho |
|---|---|---|
| `space-0` | 0 | — |
| `space-1` | 4 | Icon ↔ text nhỏ, chi tiết tinh |
| `space-2` | 8 | Giữa item liên quan, icon ↔ label |
| `space-3` | 12 | Padding trong chip, khoảng item list |
| `space-4` | **16** | **Lề màn hình**, padding card, giữa field |
| `space-5` | 20 | — |
| `space-6` | 24 | Giữa nhóm; lề tablet |
| `space-8` | 32 | Giữa section |
| `space-10` | 40 | Khoảng lớn |
| `space-12` | 48 | Touch target Android, khoảng hero |
| `space-16` | 64 | Khoảng rất lớn |

**Quy tắc:** mọi khoảng cách là bội số của **4**; layout chính theo **8**. Không dùng giá trị lẻ (13, 17…).

---

## 2. Cách áp dụng

| Ngữ cảnh | Giá trị |
|---|---|
| Lề ngang màn hình | 16 (phone) · 24 (tablet) |
| Padding card | 16 |
| Khoảng giữa các card | 8–16 |
| Giữa section (title ↔ nội dung) | 8–12 |
| Giữa 2 section | 24–32 |
| Giữa label ↔ input | 4–8 |
| Giữa 2 input | 16 |
| Icon ↔ label | 8 |
| Khoảng tối thiểu giữa 2 touch target | 8 |

**Proximity:** các phần liên quan gần nhau hơn các phần không liên quan (khoảng nhỏ trong nhóm, lớn giữa nhóm).

---

## 3. Touch target & icon

| Thành phần | Giá trị |
|---|---|
| Touch target | **≥ 48 dp (MD3) · ≥ 44 pt (iOS)** |
| Icon chuẩn | **24** (nhỏ 20 · lớn 32) |
| Icon trong button | 18 (MD3) |
| Avatar | 24 / 32 / 40 / 56 |

Icon nhỏ hơn target → mở rộng vùng nhấn bằng `hitSlop` hoặc padding.

---

## 4. Shape — Bo góc

| Token | Giá trị | Dùng cho |
|---|---|---|
| `radius-none` | 0 | Full-bleed |
| `radius-xs` | 4 | Text field outlined, snackbar |
| `radius-sm` | 8 | Chip |
| `radius-md` | **12** | **Card** |
| `radius-lg` | 16 | FAB, dialog nhỏ |
| `radius-xl` | 28 | Sheet, dialog, FAB lớn |
| `radius-full` | 999 | Button, pill, avatar |

- **iOS:** dùng *continuous corners* (`borderCurve: 'continuous'`) và **concentric radius**: `radius con = radius cha − padding`.

---

## 5. Elevation

| Level | dp | Dùng cho |
|---|---|---|
| 0 | 0 | Surface, filled/outlined card |
| 1 | 1 | Elevated card, nav bar |
| 2 | 3 | Menu, app bar khi cuộn |
| 3 | 6 | FAB |
| 4 | 8 | Hover/Drag |
| 5 | 12 | Dialog cao nhất |

- MD3 ưu tiên **tonal elevation** (đổi màu surface) hơn shadow.
- iOS: ít shadow; phân tầng bằng **màu nền** và **material/glass** (chỉ cho lớp điều khiển).
- RN: Android `elevation`; iOS `shadow*` (`shadowOpacity` thấp 0.05–0.15).

---

## 6. Motion durations (tham khảo)

| Loại | Thời lượng |
|---|---|
| Micro (ripple, toggle) | 100–150 ms |
| Small (chip, icon) | 150–200 ms |
| Medium (card expand, sheet) | 250–350 ms |
| Large (chuyển màn) | 300–500 ms |

Dùng *spring* (Expressive/iOS) cho cảm giác tự nhiên; tôn trọng Reduce Motion.

---

## 7. Token trong React Native

```ts
// theme/spacing.ts
export const space = { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48, 16: 64 } as const;
export const radius = { none: 0, xs: 4, sm: 8, md: 12, lg: 16, xl: 28, full: 999 } as const;
export const elevation = {
  0: {},
  1: { elevation: 1, shadowOpacity: 0.08, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } },
  2: { elevation: 3, shadowOpacity: 0.10, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  3: { elevation: 6, shadowOpacity: 0.14, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
} as const;

// Ví dụ dùng
// <View style={{ padding: space[4], gap: space[2], borderRadius: radius.md }} />
```

Dùng `gap`, `rowGap`, `columnGap` (RN ≥ 0.71) thay cho margin lẻ.

---

## 8. Checklist
- [ ] Chỉ dùng token spacing (bội số 4).
- [ ] Lề màn 16; không trộn nhiều lề khác nhau.
- [ ] Radius theo scale; concentric khi lồng nhau.
- [ ] Touch target ≥ 48/44; khoảng giữa target ≥ 8.
- [ ] Không phụ thuộc shadow để phân cấp trên iOS.
