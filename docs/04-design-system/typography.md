# Typography — Hệ thống chữ

> **Nguồn / Sources:** Material Design 3 (Type scale, Expressive emphasized styles), Apple HIG (Typography, Dynamic Type), Figma Community (M3 Design Kit, iOS 26 UI Kit).
> **Cập nhật / Updated:** 2026-11-18

---

## 1. Nguyên tắc
1. Dùng **type scale có tên (role)**, không tự chế font-size lẻ.
2. Tối đa **2 font family** (thường chỉ 1) và 3–4 weight.
3. **Phân cấp bằng size + weight + màu**, không chỉ size.
4. Hỗ trợ **font scaling** của hệ điều hành (sp / Dynamic Type).
5. Line height ≈ 1.3–1.5 × size cho body; độ dài dòng ~40–75 ký tự.

---

## 2. Font mặc định theo nền tảng

| Platform | Font | Ghi chú |
|---|---|---|
| iOS | **SF Pro** (system) | Tự đổi Text/Display optical size |
| Android | **Roboto / Roboto Flex** | MD3 Expressive dùng variable font linh hoạt hơn |
| Cross-platform (brand) | Inter, Manrope, v.v. | Cần nhúng font, kiểm tra hỗ trợ tiếng Việt (dấu) |

React Native: dùng `fontFamily: undefined` (hoặc `'System'`) để lấy font hệ thống. Nếu dùng font brand → **kiểm tra đủ glyph tiếng Việt** và khả năng cắt dấu (line height đủ lớn).

---

## 3. Type scale — MD3 (sp)

| Role | Size | Line height | Weight | Tracking |
|---|---|---|---|---|
| Display Large | 57 | 64 | 400 | −0.25 |
| Display Medium | 45 | 52 | 400 | 0 |
| Display Small | 36 | 44 | 400 | 0 |
| Headline Large | 32 | 40 | 400 | 0 |
| Headline Medium | 28 | 36 | 400 | 0 |
| Headline Small | 24 | 32 | 400 | 0 |
| Title Large | 22 | 28 | 400 | 0 |
| Title Medium | 16 | 24 | 500 | 0.15 |
| Title Small | 14 | 20 | 500 | 0.1 |
| Body Large | 16 | 24 | 400 | 0.5 |
| Body Medium | 14 | 20 | 400 | 0.25 |
| Body Small | 12 | 16 | 400 | 0.4 |
| Label Large | 14 | 20 | 500 | 0.1 |
| Label Medium | 12 | 16 | 500 | 0.5 |
| Label Small | 11 | 16 | 500 | 0.5 |

**Expressive:** mỗi role có thêm biến thể **emphasized** (weight đậm hơn) để nhấn hành động/tiêu đề quan trọng.

---

## 4. Type scale — iOS Dynamic Type (pt, cỡ mặc định *Large*)

| Style | Size | Line height | Weight |
|---|---|---|---|
| Large Title | 34 | 41 | Regular (thường dùng Bold ở nav bar) |
| Title 1 | 28 | 34 | Regular |
| Title 2 | 22 | 28 | Regular |
| Title 3 | 20 | 25 | Regular |
| Headline | 17 | 22 | Semibold |
| Body | 17 | 22 | Regular |
| Callout | 16 | 21 | Regular |
| Subhead | 15 | 20 | Regular |
| Footnote | 13 | 18 | Regular |
| Caption 1 | 12 | 16 | Regular |
| Caption 2 | 11 | 13 | Regular |

---

## 5. Bảng ánh xạ hợp nhất / Unified mapping (đề xuất)

| Token (app) | MD3 | iOS | Dùng cho |
|---|---|---|---|
| `display` | Display Small (36) | Large Title (34) | Số liệu lớn, hero |
| `headline` | Headline Small (24) | Title 1 (28) / Title 2 (22) | Tiêu đề màn/section |
| `title` | Title Large (22) / Medium (16) | Title 3 (20) / Headline (17) | Tiêu đề card, app bar |
| `body` | Body Large (16) | Body (17) | Nội dung chính |
| `bodySmall` | Body Medium (14) | Subhead (15) | Mô tả phụ |
| `label` | Label Large (14) | Callout (16) / Subhead | Nút, tab |
| `caption` | Body Small (12) | Caption 1 (12) | Meta, chú thích |

> Chọn **một** hệ cơ sở (thường MD3 token) rồi cho phép override theo `Platform` nếu cần “native feel”.

---

## 6. Token trong React Native

```ts
// theme/typography.ts
import { Platform, TextStyle } from 'react-native';

const font = Platform.select({ ios: 'System', android: 'Roboto', default: 'System' });

export const type = {
  display:   { fontFamily: font, fontSize: 36, lineHeight: 44, fontWeight: '400', letterSpacing: 0 },
  headline:  { fontFamily: font, fontSize: 24, lineHeight: 32, fontWeight: '400', letterSpacing: 0 },
  title:     { fontFamily: font, fontSize: 18, lineHeight: 24, fontWeight: '600', letterSpacing: 0.1 },
  body:      { fontFamily: font, fontSize: 16, lineHeight: 24, fontWeight: '400', letterSpacing: 0.3 },
  bodySmall: { fontFamily: font, fontSize: 14, lineHeight: 20, fontWeight: '400', letterSpacing: 0.25 },
  label:     { fontFamily: font, fontSize: 14, lineHeight: 20, fontWeight: '500', letterSpacing: 0.1 },
  caption:   { fontFamily: font, fontSize: 12, lineHeight: 16, fontWeight: '400', letterSpacing: 0.4 },
} satisfies Record<string, TextStyle>;
```

```tsx
// Component Text có kiểm soát font scale
import { Text as RNText, TextProps } from 'react-native';
import { type } from './typography';

export function AppText({ variant = 'body', style, ...rest }:
  TextProps & { variant?: keyof typeof type }) {
  return <RNText allowFontScaling maxFontSizeMultiplier={1.6} style={[type[variant], style]} {...rest} />;
}
```

---

## 7. Font scaling & tiếng Việt
- **Không** tắt `allowFontScaling`; chỉ giới hạn bằng `maxFontSizeMultiplier` (≈ 1.5–2.0) ở nơi layout hẹp (tab label, badge).
- Layout phải chịu **200%**: không fix `height` cho text; dùng `minHeight`, `flexShrink`, `numberOfLines` có chủ đích.
- Tiếng Việt có nhiều dấu: tăng `lineHeight` ≥ 1.4× cho body; tránh `lineHeight` quá sát với chữ in hoa có dấu.
- Số liệu/giá tiền: dùng `fontVariant: ['tabular-nums']` để thẳng cột.

---

## 8. Checklist
- [ ] Chỉ dùng token type; không size lẻ.
- [ ] Body ≥ 14–16, caption ≥ 12.
- [ ] Hỗ trợ font scale (test 200% / Dynamic Type Accessibility).
- [ ] Contrast chữ ≥ 4.5:1.
- [ ] Font brand có đủ glyph tiếng Việt.
- [ ] Phân cấp rõ: 1 tiêu đề chính / màn.
