# App Bars — Top App Bar / Navigation Bar / Toolbar

> **Nguồn / Sources:** Material Design 3 (App bars, Toolbars – Expressive), Apple HIG (Navigation bars, Toolbars), WWDC25 (Liquid Glass), Mobbin, Figma Community.
> **Cập nhật / Updated:** 2026-11-18

---

## 1. Vai trò
Thanh phía trên màn hình hiển thị **tiêu đề, nút Back/Menu, và 1–3 action** chính. Giúp người dùng biết *mình đang ở đâu* và *làm gì tiếp*.

---

## 2. Material 3 — Top app bar

| Biến thể | Chiều cao | Title style | Dùng khi |
|---|---|---|---|
| **Center-aligned** | 64 dp | Title Large (22 sp) | Màn gốc đơn giản, ít action |
| **Small** | 64 dp | Title Large | Mặc định, màn con |
| **Medium** | 112 dp | Headline Small (24 sp) | Cần title lớn, collapse khi cuộn |
| **Large** | 152 dp | Headline Medium (28 sp) | Màn gốc nổi bật, title dài |
| **Search app bar** (Expressive) | — | — | Tìm kiếm là hành động trung tâm |

- **Slot:** Leading icon (Back/Menu, 24 dp, target 48) · Title · Trailing icons (**tối đa 3**; dư → overflow ⋮).
- **Scroll behavior:** *Collapse* (Medium/Large thu về Small), *Elevate on scroll* (đổi màu nền sang `surfaceContainer` khi nội dung cuộn dưới).
- **Bottom app bar** (80 dp) hoặc **Toolbar** (Expressive: docked/floating) cho action theo ngữ cảnh ở cuối màn.
- Màu nền mặc định: `surface`; icon `onSurface` / `onSurfaceVariant`.

---

## 3. Apple — Navigation bar & Toolbar

| Thuộc tính | Giá trị |
|---|---|
| Chiều cao chuẩn | ~**44 pt** (+ status bar) |
| Large title | Title 34 pt bold, tổng ~96 pt (44 + 52); thu về inline khi cuộn |
| Inline title | **Headline 17 pt semibold**, căn giữa |
| Leading | **Back** (chevron + tên màn trước, hoặc chỉ chevron) |
| Trailing | 1–2 action (text hoặc SF Symbol) |
| Touch target | ≥ 44×44 pt |

**iOS 26 (Liquid Glass):**
- Nav bar/toolbar **trong suốt, nổi trên content**; không nền đặc, không đường kẻ.
- Nhóm nút trong **một “bubble” glass**, hoặc tách thành nhóm riêng theo mức liên quan.
- Content nên **kéo dài phía sau** thanh (scroll edge effect giữ độ đọc).
- Dùng **system toolbar item** để tự nhận glass; không tự vẽ nền cho bar.
- Nút xác nhận chính (Done/Save) có thể dùng style **prominent/tinted**.

---

## 4. So sánh nhanh

| | Material 3 | iOS (HIG) |
|---|---|---|
| Title | Căn trái (small/medium/large), center-aligned tùy chọn | Căn giữa (inline) hoặc Large Title trái |
| Back | Mũi tên ← (leading) | Chevron `<` + swipe-back |
| Action tối đa | 3 + overflow | 1–2 (+ menu “…”) |
| Nền | `surface` → đổi tone khi cuộn | Trong suốt/glass |
| Tìm kiếm | Search bar / Search app bar | Search field trong bar / Search tab |

---

## 5. React Native

### 5.1 React Navigation (native-stack)
```tsx
<Stack.Screen
  name="Orders"
  component={Orders}
  options={{
    title: 'Orders',
    headerLargeTitle: true,              // iOS large title
    headerTransparent: Platform.OS === 'ios',
    headerBlurEffect: 'regular',         // iOS
    headerSearchBarOptions: { placeholder: 'Search orders' },
    headerRight: () => <IconButton icon="filter" onPress={openFilter} />,
  }}
/>
```
- `native-stack` dùng nav bar **native** → tự nhận kiểu iOS mới khi build bằng SDK mới.
- Tránh header tự vẽ nếu không cần; nếu tự vẽ phải xử lý safe area & back gesture.

### 5.2 Material (react-native-paper)
```tsx
import { Appbar } from 'react-native-paper';

<Appbar.Header>
  <Appbar.BackAction onPress={goBack} />
  <Appbar.Content title="Orders" />
  <Appbar.Action icon="magnify" onPress={openSearch} />
  <Appbar.Action icon="dots-vertical" onPress={openMenu} />
</Appbar.Header>
```
`Appbar.Header` mặc định 64 dp (MD3); có mode `small | medium | large | center-aligned`.

---

## 6. Quy tắc nội dung
- **Title ngắn** (≤ ~20 ký tự), mô tả màn hình, không lặp tên app ở màn con.
- Icon action phải **hiểu ngay** (ưu tiên icon chuẩn); icon lạ → thêm label/tooltip hoặc đưa vào menu.
- Action phá hủy (Delete) đặt trong menu/overflow + xác nhận.
- Tránh nhồi > 3 action; dùng menu “…”.

---

## 7. Checklist
- [ ] Title rõ ràng; Back luôn có ở màn con.
- [ ] ≤ 3 action (MD3) / ≤ 2 (iOS) + overflow.
- [ ] Hoạt động đúng safe area/Dynamic Island.
- [ ] Hành vi cuộn nhất quán (collapse/elevate/transparent).
- [ ] Touch target ≥ 48/44; `accessibilityLabel` cho icon button.
- [ ] iOS 26: không tự vẽ nền cho bar; content đọc được dưới glass.
