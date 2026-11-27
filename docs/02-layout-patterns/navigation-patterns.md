# Navigation Patterns — Mô hình điều hướng

> **Nguồn / Sources:** Material Design 3 (Navigation bar, rail, tabs), Apple HIG (Tab bars, Navigation bars, Modality), Mobbin (flow tham khảo).
> **Cập nhật / Updated:** 2026-11-18

---

## 1. Chọn pattern theo cấu trúc app

| Số mục cấp cao | Pattern đề xuất | Ghi chú |
|---|---|---|
| 2 | Segmented control / Tabs trên cùng | Không đáng dùng bottom bar |
| **3–5** | **Bottom navigation (Tab bar / Navigation bar)** | Pattern chuẩn cho mobile |
| > 5 | Gộp bớt; hoặc “More/Profile”; (tablet) Navigation rail | iOS tự tạo tab *More* khi > 5 |
| Nhiều cấp sâu | Stack navigation + (tablet) sidebar/rail | |

> **Material 3 Expressive:** *Navigation drawer* không còn được khuyến nghị cho phone → dùng **bottom bar** (phone) và **navigation rail** (màn lớn).

---

## 2. Các mô hình chính / Core models

### 2.1 Tab-based (flat)
- Các tab là **ngang hàng**, mỗi tab giữ stack/trạng thái riêng.
- Chạm lại tab đang chọn → **về đầu màn / scroll to top**.
- Không dùng tab bar để chứa *action* (chỉ điều hướng).

### 2.2 Stack (hierarchical / drill-down)
- Đi sâu: List → Detail → Sub-detail; nút **Back** luôn khả dụng.
- iOS: **swipe-back** từ cạnh trái; Android: **predictive back gesture**. Không chặn các cử chỉ này.

### 2.3 Modal / Sheet
- Dùng cho tác vụ độc lập, ngắn (tạo mới, lọc, chọn).
- iOS: sheet có **detents** (`medium`, `large`); Android: **bottom sheet** (standard/modal).
- Có nút đóng/Done rõ ràng; không chồng nhiều modal.

### 2.4 Search
- Android/MD3: *Search bar → Search view*; iOS: *search field* trong nav bar hoặc **Search tab** (iOS 26).

### 2.5 Adaptive navigation
| Window class | Navigation |
|---|---|
| Compact | Bottom bar |
| Medium | Navigation rail |
| Expanded+ | Rail (expanded) / Sidebar (iPad) |

---

## 3. So sánh MD3 vs HIG

| Khía cạnh | Material 3 | Apple HIG |
|---|---|---|
| Điều hướng chính | Navigation bar (dưới), 3–5 | Tab bar (dưới), 3–5 |
| Indicator tab chọn | Pill 64×32dp quanh icon | Tint icon+label (iOS 26: nền capsule cho tab active) |
| Back | System back / predictive back | Nút Back chevron + swipe-back |
| Hành động chính | FAB / Extended FAB | Nút trong nav bar/toolbar, hoặc tab/nút tách riêng (iOS 26) |
| Menu phụ | Overflow menu (⋮), Menu | Context menu, nút “…” |
| Màn lớn | Rail / drawer (cũ) | Sidebar |

---

## 4. React Native — cấu trúc đề xuất (React Navigation)

```tsx
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

const Tabs = createBottomTabNavigator();
const HomeStack = createNativeStackNavigator();

function HomeStackScreen() {
  return (
    <HomeStack.Navigator>
      <HomeStack.Screen name="Feed" component={Feed} />
      <HomeStack.Screen name="Detail" component={Detail} />
    </HomeStack.Navigator>
  );
}

export default function Root() {
  return (
    <NavigationContainer>
      <Tabs.Navigator screenOptions={{ headerShown: false }}>
        <Tabs.Screen name="Home" component={HomeStackScreen} />
        <Tabs.Screen name="Search" component={SearchScreen} />
        <Tabs.Screen name="Profile" component={ProfileScreen} />
      </Tabs.Navigator>
    </NavigationContainer>
  );
}
```

- Mỗi tab = **một stack riêng** để giữ trạng thái.
- Dùng `native-stack` để có nav bar/animation native từng nền tảng.
- Với Expo Router: cấu trúc thư mục `app/(tabs)/…`; xem tab native cho iOS 26.
- **Deep link:** khai báo `linking` để mở thẳng màn Detail.

---

## 5. Quy tắc vàng
1. Tối đa **5** đích đến cấp cao; tên **1 từ**, có icon + label.
2. Luôn cho người dùng biết **họ đang ở đâu** (tab active, title).
3. Mọi màn sâu phải **quay lại được** (nút + cử chỉ).
4. Giữ **state** khi chuyển tab; không reset scroll bất ngờ.
5. Không giấu điều hướng chính sau hamburger trên phone.
6. Hành động phá hủy cần xác nhận; có **Undo** (snackbar/toast) khi phù hợp.

---

## 6. Checklist
- [ ] Bottom bar 3–5 mục, label ngắn.
- [ ] Back hoạt động (nút + gesture) trên cả iOS và Android.
- [ ] Deep link & state restoration.
- [ ] Màn lớn có rail/sidebar.
- [ ] Badge chỉ dùng cho thông tin thật sự cần chú ý.
