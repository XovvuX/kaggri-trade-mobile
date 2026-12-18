# Responsive & Adaptive Layout — Bố cục thích ứng

> **Nguồn / Sources:** Material Design 3 (Window size classes, Canonical layouts), Apple HIG (Layout, iPad multitasking), Figma Community (frame/auto-layout templates).
> **Cập nhật / Updated:** 2026-11-18

---

## 1. Khái niệm / Concepts

- **Responsive:** layout co giãn liên tục theo kích thước.
- **Adaptive:** layout **đổi cấu trúc** tại các breakpoint (ví dụ 1 pane → 2 pane).
- Thiết kế theo **window size**, không theo loại thiết bị (foldable, split-screen, iPad Stage Manager, xoay màn).

---

## 2. Breakpoints (MD3 Window Size Classes)

| Class | Width (dp) | Thiết bị điển hình | Columns | Margin | Navigation |
|---|---|---|---|---|---|
| **Compact** | < 600 | Phone dọc | 4 | 16 | Bottom bar |
| **Medium** | 600–839 | Foldable mở, tablet dọc | 8 | 24 | Rail |
| **Expanded** | 840–1199 | Tablet ngang | 12 | 24 | Rail / Sidebar |
| **Large** | 1200–1599 | Desktop/tablet lớn | 12 | 24 | Sidebar |
| **Extra-large** | ≥ 1600 | Màn rất lớn | 12 | 24 | Sidebar |

Chiều cao cũng có class: Compact < 480, Medium 480–899, Expanded ≥ 900 dp.

**iOS (tham khảo):** *size classes* `compact/regular` theo từng trục; iPad hỗ trợ Split View/Slide Over/Stage Manager → không giả định full-screen.

---

## 3. Canonical layouts

| Layout | Mô tả | Compact → Expanded |
|---|---|---|
| **List-detail** | Danh sách + chi tiết | 1 pane (push) → 2 pane song song |
| **Supporting pane** | Nội dung chính + panel phụ | Panel phụ thành bottom sheet → cột bên |
| **Feed** | Lưới card tự co giãn | 1 cột → 2–4 cột |

---

## 4. Kỹ thuật trong React Native

### 4.1 Hook lấy size class

```tsx
import { useWindowDimensions } from 'react-native';

export type WindowClass = 'compact' | 'medium' | 'expanded';

export function useWindowClass(): WindowClass {
  const { width } = useWindowDimensions();
  if (width < 600) return 'compact';
  if (width < 840) return 'medium';
  return 'expanded';
}
```

### 4.2 List-detail thích ứng

```tsx
function Inbox() {
  const cls = useWindowClass();
  const [selected, setSelected] = React.useState<string | null>(null);

  if (cls === 'compact') {
    return selected ? <Detail id={selected} onBack={() => setSelected(null)} />
                    : <List onSelect={setSelected} />;
  }
  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <View style={{ width: 360 }}><List onSelect={setSelected} /></View>
      <View style={{ flex: 1 }}>{selected ? <Detail id={selected} /> : <EmptyDetail />}</View>
    </View>
  );
}
```

### 4.3 Lưới số cột động

```tsx
const { width } = useWindowDimensions();
const numColumns = width < 600 ? 2 : width < 840 ? 3 : 4;
// <FlatList key={numColumns} numColumns={numColumns} ... />   // đổi key khi đổi cột
```

---

## 5. Nguyên tắc thực hành

1. **Flex first:** dùng `flex`, `%`, `maxWidth` thay vì width cố định.
2. **Giới hạn độ rộng đọc:** text dài ≤ ~600–680 dp; trên màn lớn căn giữa nội dung.
3. **Đổi cấu trúc, không chỉ phóng to:** thêm pane/cột thay vì kéo giãn một cột.
4. **Hỗ trợ xoay màn & multi-window** (đừng khóa orientation nếu không có lý do).
5. **Ảnh:** dùng `aspectRatio`, `resizeMode`, nhiều độ phân giải (`@2x/@3x`).
6. **Font scale:** layout phải chịu được 200% chữ (không fix height cho text).
7. **Foldable:** tránh đặt thành phần quan trọng trên bản lề (hinge).
8. **Test ma trận:** 360×640dp, 390×844pt, 430×932pt, tablet 768/1024pt, xoay ngang, font lớn.

---

## 6. Checklist
- [ ] Không giá trị px/width cố định cho container chính.
- [ ] Có ít nhất layout cho Compact và Expanded.
- [ ] Navigation đổi theo size class (bottom bar → rail).
- [ ] Text/ảnh không vỡ ở font scale lớn và xoay ngang.
- [ ] Safe area được tôn trọng ở mọi hướng (cả cạnh trái/phải khi landscape).
