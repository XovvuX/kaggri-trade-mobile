# Bottom Navigation — Navigation Bar (Android) / Tab Bar (iOS)

> **Nguồn / Sources:** Material Design 3 (Navigation bar), Apple HIG (Tab bars), WWDC25 (Liquid Glass tab bar), Mobbin (pattern tab), Figma Community.
> **Cập nhật / Updated:** 2026-11-18

---

## 1. Khi dùng
- Điều hướng **3–5 đích đến cấp cao**, ngang hàng, thường xuyên dùng.
- **Không** dùng cho action (ví dụ “Tạo mới”) trừ khi platform định nghĩa vai trò riêng (FAB, search tab).
- Màn lớn → chuyển sang **Navigation rail / Sidebar** (`responsive-layout.md`).

---

## 2. Material 3 — Navigation bar

| Thuộc tính | Giá trị |
|---|---|
| Số đích đến | **3–5** |
| Chiều cao | **80 dp** (Expressive có biến thể thấp/*short* hơn cho phone) |
| Icon | 24 dp |
| Active indicator | Pill **64 × 32 dp**, màu `secondaryContainer` |
| Label | Label Medium — 12 sp / 500 (luôn hiển thị) |
| Icon active/inactive | Filled / Outlined |
| Màu | Active: `onSecondaryContainer` (icon), `onSurface` (label); Inactive: `onSurfaceVariant` |
| Badge | Dot nhỏ 6 dp; badge số lớn 16 dp (hiển thị “999+” khi > 999) |
| Nền | `surfaceContainer` |

---

## 3. Apple — Tab bar

| Thuộc tính | Giá trị |
|---|---|
| Số tab | **3–5** trên iPhone (hơn 5 → tab “More”) |
| Nội dung | Icon (SF Symbols) + **label 1 từ** |
| Touch target | ≥ 44 pt |
| Trạng thái | Tab chọn dùng tint color + icon filled |
| Badge | Số hoặc chấm đỏ — dùng tiết chế |

**iOS 26 (Liquid Glass):**
- Tab bar **nổi** phía trên content, dạng capsule, inset khỏi cạnh màn hình; nền glass cho content hiện xuyên qua.
- **Thu nhỏ khi cuộn xuống**, mở rộng khi cuộn lên (có thể cấu hình hành vi minimize).
- Tab active có **nền riêng**; chỉ tuỳ chỉnh được màu icon/label.
- Tab cuối có thể là **Search role** tách riêng — mở thẳng trải nghiệm tìm kiếm.
- Chiều cao thay đổi theo hệ thống → **không hard-code**; dùng inset hệ thống.

---

## 4. So sánh

| | Material 3 | iOS 26 |
|---|---|---|
| Hình dạng | Thanh full-width | Capsule nổi, inset |
| Indicator | Pill quanh icon | Nền capsule quanh tab active |
| Nền | Tonal surface | Liquid Glass |
| Khi cuộn | Có thể ẩn (hide on scroll) | Thu nhỏ (minimize) |
| Label | Luôn hiện | Luôn hiện (1 từ) |
| Action chính | FAB phía trên bar | Search tab / nút tách riêng |

---

## 5. Quy tắc thiết kế
1. **3–5 mục**; thứ tự theo tần suất; mục quan trọng nhất bên trái.
2. **Icon + label** luôn đi cùng nhau; label ≤ 1–2 từ, không cắt.
3. Chạm tab đang chọn → **scroll to top / pop to root**.
4. Mỗi tab **giữ stack & scroll position** riêng.
5. Badge: chỉ cho thông tin cần hành động; xóa khi đã xem.
6. Ẩn tab bar khi: bàn phím mở, màn nhập liệu toàn màn, flow modal/checkout.
7. Chừa **padding cuối list** để không bị bar che.

---

## 6. React Native

### 6.1 Tab cơ bản
```tsx
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';

const Tab = createBottomTabNavigator();

<Tab.Navigator
  screenOptions={({ route }) => ({
    headerShown: false,
    tabBarHideOnKeyboard: true,
    tabBarLabelStyle: { fontSize: 12, fontWeight: '500' },
    tabBarIcon: ({ focused, color, size }) => {
      const map = { Home: 'home', Search: 'search', Cart: 'cart', Profile: 'person' } as const;
      const base = map[route.name as keyof typeof map];
      return <Ionicons name={(focused ? base : `${base}-outline`) as any} size={24} color={color} />;
    },
    tabBarBadgeStyle: { fontSize: 10 },
  })}
>
  <Tab.Screen name="Home" component={Home} />
  <Tab.Screen name="Search" component={Search} />
  <Tab.Screen name="Cart" component={Cart} options={{ tabBarBadge: 3 }} />
  <Tab.Screen name="Profile" component={Profile} />
</Tab.Navigator>
```

### 6.2 Material 3 bar (react-native-paper)
```tsx
import { BottomNavigation } from 'react-native-paper';
// Dùng <BottomNavigation navigationState={...} onIndexChange={...} renderScene={...} />
// hoặc BottomNavigation.Bar kết hợp với React Navigation (custom tabBar).
```

### 6.3 iOS 26 native tab bar
- Để nhận tab bar **Liquid Glass thật** (floating, minimize on scroll, search role), dùng tab **native** (ví dụ *native tabs* của Expo Router hoặc native bottom tabs của React Navigation) thay vì tab bar JS tự vẽ — *kiểm tra tài liệu theo phiên bản đang dùng*.
- Tab bar JS tùy biến chạy được, nhưng sẽ **không** tự có hiệu ứng glass/minimize.

---

## 7. Checklist
- [ ] 3–5 tab, icon + label, label ngắn.
- [ ] Active/inactive phân biệt bằng **hình dạng + màu**, không chỉ màu.
- [ ] Tab giữ state; tap lại → về đầu.
- [ ] Safe area dưới + padding cuối list.
- [ ] Ẩn khi bàn phím / flow toàn màn.
- [ ] `accessibilityRole="tab"` + `accessibilityState.selected`.
- [ ] iOS 26: ưu tiên tab native; không hard-code chiều cao.
