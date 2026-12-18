# Mobile Layout — Bố cục màn hình di động

> **Nguồn / Sources:** Material Design 3 (Layout), Apple HIG (Layout, Safe areas), Mobbin & Figma Community (tham khảo pattern).
> **Cập nhật / Updated:** 2026-11-18

---

## 1. Anatomy của một màn hình / Screen anatomy

```
┌──────────────────────────┐
│ Status bar (system)      │  ← safe area top
├──────────────────────────┤
│ App bar / Navigation bar │  ← 44–64 pt/dp (+ large title nếu cần)
├──────────────────────────┤
│                          │
│   Content (scrollable)   │  ← margin ngang 16
│                          │
├──────────────────────────┤
│ Bottom nav / Tab bar     │  ← 3–5 destinations
├──────────────────────────┤
│ Home indicator / gesture │  ← safe area bottom
└──────────────────────────┘
```

---

## 2. Spacing & Grid

| Quy tắc | Giá trị |
|---|---|
| Baseline grid | **8 pt/dp** (4 cho chi tiết nhỏ) |
| Lề ngang màn hình | **16** (phone), 24 (tablet) |
| Khoảng cách giữa item trong list | 8–12 |
| Khoảng cách giữa section | 24–32 |
| Padding trong card | 16 |
| Touch target | **≥ 44 (iOS) / ≥ 48 (Android)** |
| Khoảng cách tối thiểu giữa 2 target | 8 |

Chi tiết token: `04-design-system/spacing.md`.

---

## 3. Safe Area & System UI

- Luôn bọc nội dung bằng **safe area insets**; không để text/nút dưới notch, Dynamic Island, home indicator hay gesture bar.
- Android edge-to-edge (Android 15+ mặc định): vẽ nội dung dưới system bars nhưng **pad theo inset**.
- Với thanh nổi (iOS 26 tab bar / Android bottom bar): cộng thêm inset dưới cho list để item cuối không bị che (`contentInset`/`paddingBottom`).

```tsx
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FlatList } from 'react-native';

function Feed({ data, renderItem }) {
  const insets = useSafeAreaInsets();
  return (
    <FlatList
      data={data}
      renderItem={renderItem}
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingTop: 8,
        paddingBottom: insets.bottom + 72, // chừa chỗ cho bottom bar
      }}
    />
  );
}
```

---

## 4. Thumb Zone / Vùng ngón cái

- Hành động **chính** và điều hướng đặt ở nửa **dưới** màn hình (dễ với tới bằng một tay).
- Hành động **phá hủy/ít dùng** đặt xa vùng dễ chạm hoặc yêu cầu xác nhận.
- Trên màn hình lớn, ưu tiên *bottom sheet*, *bottom bar*, FAB hơn nút ở góc trên.

---

## 4b. Visual Hierarchy / Thứ bậc thị giác

1. **Một hành động chính** mỗi màn hình (filled button / FAB).
2. Dùng **size, weight, màu** để phân cấp, không dùng quá 3 mức nhấn.
3. **Proximity & grouping:** gom nội dung liên quan bằng spacing/card, hạn chế đường kẻ.
4. **Alignment:** căn trái nhất quán; số liệu căn phải/tabular.
5. **Whitespace** là công cụ, không phải lãng phí.

---

## 5. Pattern bố cục phổ biến / Common layout patterns

| Pattern | Dùng khi | Lưu ý |
|---|---|---|
| **Feed / List** | Nội dung dạng dòng liên tục | Virtualize (`FlatList`), skeleton loading, pull-to-refresh |
| **Grid** | Ảnh, sản phẩm | 2 cột phone, 3–4 cột tablet; gutter 8–16 |
| **Detail** | Xem chi tiết 1 item | Hero image + sticky CTA ở dưới |
| **Form / Wizard** | Nhập liệu | Một cột, chia bước, progress rõ ràng (`forms.md`) |
| **Dashboard** | Tổng quan số liệu | Card/KPI trên cùng, biểu đồ, list chi tiết (`dashboard-apps.md`) |
| **Onboarding** | Giới thiệu/permission | ≤ 3–4 bước, có Skip |
| **Empty / Error / Loading** | Mọi list/màn dữ liệu | Luôn thiết kế 3 trạng thái này |

---

## 6. Quy tắc scroll & sticky
- App bar có thể **collapse/hide on scroll**; tab bar iOS 26 **thu nhỏ khi cuộn**.
- CTA quan trọng (Checkout, Save) dùng **sticky bottom bar**, tôn trọng safe area.
- Tránh nested scroll cùng hướng.

---

## 7. Checklist
- [ ] Mọi màn dùng safe area insets.
- [ ] Margin 16, spacing theo bội số 4/8.
- [ ] Một CTA chính rõ ràng, trong thumb zone.
- [ ] Đủ 3 state: loading / empty / error.
- [ ] List cuối không bị che bởi bottom bar.
- [ ] Test màn nhỏ (iPhone SE / 360dp) và màn lớn.
