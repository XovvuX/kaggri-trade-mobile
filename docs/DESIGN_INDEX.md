# DESIGN INDEX — Mobile Design Knowledge Base

> **Dự án / Project:** `mobile/` (React Native)
> **Cập nhật / Updated:** 2026-11-18
> **Ngôn ngữ / Language:** Song ngữ — tiêu đề & thuật ngữ **EN**, giải thích **VI**
> **Mức chi tiết / Depth:** Trung bình — nguyên tắc + giá trị cụ thể + ví dụ React Native

Bộ tài liệu này là **nguồn tham chiếu thiết kế** cho đội dev/design khi xây dựng UI mobile, tổng hợp từ **Material Design 3 (kèm M3 Expressive)**, **Apple HIG (iOS 26 – Liquid Glass)**, **Mobbin** (nghiên cứu pattern) và **Figma Community** (UI kit).

---

## 1. Cấu trúc / Structure

```
docs/design-knowledge/
├── 01-design-guidelines/
│   ├── material-design-3.md
│   └── apple-human-interface.md
├── 02-layout-patterns/
│   ├── mobile-layout.md
│   ├── navigation-patterns.md
│   └── responsive-layout.md
├── 03-ui-components/
│   ├── buttons.md
│   ├── cards.md
│   ├── forms.md
│   ├── app-bars.md
│   └── bottom-navigation.md
├── 04-design-system/
│   ├── typography.md
│   ├── color-system.md
│   ├── spacing.md
│   └── accessibility.md
├── 05-inspiration/
│   ├── ecommerce-apps.md
│   └── dashboard-apps.md
└── DESIGN_INDEX.md   ← (file này)
```

---

## 2. Mục lục / Table of contents

### 01 — Design Guidelines
| File | Nội dung | Đọc khi |
|---|---|---|
| [material-design-3.md](./01-design-guidelines/material-design-3.md) | Triết lý, M3 Expressive, color/type/shape/elevation/motion, window size classes | Bắt đầu dự án; thiết kế cho Android |
| [apple-human-interface.md](./01-design-guidelines/apple-human-interface.md) | Hierarchy/Harmony/Consistency, Liquid Glass, Dynamic Type, patterns iOS | Thiết kế cho iOS 26 |

### 02 — Layout Patterns
| File | Nội dung | Đọc khi |
|---|---|---|
| [mobile-layout.md](./02-layout-patterns/mobile-layout.md) | Anatomy màn hình, safe area, thumb zone, hierarchy, pattern bố cục | Dựng màn hình mới |
| [navigation-patterns.md](./02-layout-patterns/navigation-patterns.md) | Tab/Stack/Modal/Search, MD3 vs HIG, cấu trúc React Navigation | Thiết kế luồng điều hướng |
| [responsive-layout.md](./02-layout-patterns/responsive-layout.md) | Window size classes, canonical layouts, hook & kỹ thuật RN | Hỗ trợ tablet/foldable/xoay màn |

### 03 — UI Components
| File | Nội dung | Đọc khi |
|---|---|---|
| [buttons.md](./03-ui-components/buttons.md) | Phân cấp nút, spec MD3/iOS, component RN | Làm CTA/actions |
| [cards.md](./03-ui-components/cards.md) | Loại card, radius/padding, ví dụ RN | Làm list/grid nội dung |
| [forms.md](./03-ui-components/forms.md) | Text field, keyboard/autofill, validation, RHF + Zod | Làm form/nhập liệu |
| [app-bars.md](./03-ui-components/app-bars.md) | Top app bar vs Navigation bar/Toolbar, Liquid Glass | Làm header |
| [bottom-navigation.md](./03-ui-components/bottom-navigation.md) | Navigation bar vs Tab bar, iOS 26 floating tab | Làm điều hướng chính |

### 04 — Design System
| File | Nội dung | Đọc khi |
|---|---|---|
| [typography.md](./04-design-system/typography.md) | Type scale MD3 & Dynamic Type, ánh xạ hợp nhất, token RN | Định nghĩa chữ |
| [color-system.md](./04-design-system/color-system.md) | Color roles, baseline palette, system colors iOS, token RN | Định nghĩa theme Light/Dark |
| [spacing.md](./04-design-system/spacing.md) | Spacing/radius/elevation/motion tokens | Định nghĩa layout token |
| [accessibility.md](./04-design-system/accessibility.md) | WCAG, screen reader, Reduce Motion/Transparency, kiểm thử | Trước mỗi lần release |

### 05 — Inspiration
| File | Nội dung | Đọc khi |
|---|---|---|
| [ecommerce-apps.md](./05-inspiration/ecommerce-apps.md) | Flow & pattern mua sắm: Home → PDP → Cart → Checkout | Làm app thương mại |
| [dashboard-apps.md](./05-inspiration/dashboard-apps.md) | KPI, chart, activity, trạng thái dữ liệu | Làm app theo dõi/phân tích |

---

## 3. Lộ trình đọc / Reading paths

| Vai trò | Thứ tự đề xuất |
|---|---|
| **Designer mới vào dự án** | 01 → 04 (color, typography, spacing) → 02 → 03 → 05 |
| **Dev React Native** | 04 (token) → 03 (component) → 02 (navigation, responsive) → 04/accessibility |
| **Làm một màn hình cụ thể** | `mobile-layout` → component liên quan → `accessibility` checklist |
| **Review UI/PR** | Checklist cuối mỗi file + `accessibility.md` |

---

## 4. Quyết định nhanh / Quick decisions — MD3 vs HIG

| Vấn đề | Quy ước đề xuất |
|---|---|
| **Một codebase RN, hai nền tảng** | Dùng **token chung** (04-design-system), component tự dựng; *chỉ* khác biệt theo `Platform` ở: navigation chrome, haptics, font hệ thống, back behavior |
| Điều hướng chính | Bottom bar 3–5; ưu tiên **tab native** trên iOS 26 để nhận Liquid Glass |
| Header | `native-stack` header (iOS large title) / `Appbar` MD3 (Android) |
| Nút Primary | Filled, pill; touch target ≥ 48 (Android) / 44 (iOS) |
| Font | Hệ thống (SF Pro / Roboto) trừ khi có font brand đủ glyph tiếng Việt |
| Màu | Color roles + Dark mode; Dynamic Color (Android) là tùy chọn |
| Glass / blur | Chỉ cho lớp điều khiển iOS 26; **không** cho card/content |
| Màn lớn | Window size class: bottom bar → rail/sidebar |

---

## 5. Công nghệ tham chiếu (React Native)

| Mục đích | Thư viện gợi ý |
|---|---|
| Điều hướng | `@react-navigation/native`, `native-stack`, `bottom-tabs` (hoặc Expo Router) |
| Safe area | `react-native-safe-area-context` |
| UI MD3 | `react-native-paper` |
| Animation | `react-native-reanimated`, `react-native-gesture-handler` |
| Form | `react-hook-form` + `zod` |
| Danh sách / ảnh | `@shopify/flash-list`, `expo-image` |
| Haptics / Icon iOS | `expo-haptics`, `expo-symbols` |
| Chart | `victory-native`, `react-native-skia`, `react-native-svg` |

> Phiên bản thư viện và API tab native / glass effect **thay đổi nhanh** — luôn kiểm tra tài liệu chính thức theo phiên bản đang dùng.

---

## 6. Nguồn & ghi chú / Sources & notes

| Nguồn | Vai trò | Link |
|---|---|---|
| **Material Design 3** | Spec chính cho Android/cross-platform | https://m3.material.io |
| **Apple HIG** | Spec chính cho iOS | https://developer.apple.com/design/human-interface-guidelines |
| **Mobbin** | Thư viện screen/flow thực tế — *nghiên cứu pattern* | https://mobbin.com |
| **Figma Community** | UI kit: *Material 3 Design Kit*, *Apple Design Resources (iOS 26)* | https://www.figma.com/community |

**Ghi chú quan trọng**
- Mobbin và Figma Community là **kho ví dụ/kit**, không phải tài liệu spec; nội dung trong thư viện thuộc về chủ sở hữu. Bộ docs này chỉ **tổng hợp pattern chung**, không sao chép giao diện cụ thể.
- Giá trị số (dp/pt/sp) lấy theo spec công khai tại thời điểm cập nhật; khi có mâu thuẫn, **spec chính thức thắng**.
- **Material 3 Expressive** (2025–2026) và **Liquid Glass (iOS 26)** là hai thay đổi lớn nhất hiện tại; chúng được ghi chú ở `01-design-guidelines/`, `app-bars.md`, `bottom-navigation.md`.

---

## 7. Quy ước tài liệu / Conventions

- Mỗi file có: **header nguồn/ngày cập nhật → nguyên tắc → spec giá trị → so sánh MD3 vs HIG → ví dụ React Native → checklist**.
- Đơn vị: **dp/sp** (Android), **pt** (iOS); trong RN cả hai là đơn vị logic.
- Token đặt tên: `space-*`, `radius-*`, `type.*`, color role theo MD3.
- Khi thêm tài liệu mới: đặt đúng thư mục, dùng cùng cấu trúc, cập nhật mục lục này.

---

## 8. Bảo trì / Maintenance

| Việc | Tần suất |
|---|---|
| Rà soát M3 Expressive & HIG (release OS mới: WWDC, Google I/O) | 6 tháng / lần |
| Cập nhật thư viện & API RN nêu trong docs | Mỗi release RN/Expo lớn |
| Kiểm tra lại giá trị token với Figma file của dự án | Mỗi quý |
| Cập nhật 05-inspiration bằng flow mới từ Mobbin | Khi bắt đầu feature mới |

---

## 9. Gợi ý dùng với AI assistant / Prompt tip

```
Hãy đọc docs/design-knowledge/DESIGN_INDEX.md, sau đó đọc các file liên quan đến [component/màn hình].
Tạo component React Native tuân theo token trong 04-design-system/ và checklist trong file component tương ứng.
```
