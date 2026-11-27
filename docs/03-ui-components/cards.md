# Cards — Thẻ nội dung

> **Nguồn / Sources:** Material Design 3 (Cards), Apple HIG (Materials, Lists & tables, Collections), Mobbin (e-commerce/dashboard card patterns), Figma Community.
> **Cập nhật / Updated:** 2026-11-18

---

## 1. Khi nào dùng Card
- Gom **một đơn vị nội dung** có nhiều thành phần (ảnh + tiêu đề + meta + action): sản phẩm, bài viết, giao dịch, KPI.
- Không dùng card cho mọi thứ; list đơn giản nên dùng **list item** (divider hoặc grouped list).
- Card là **lớp content** → *không* áp dụng Liquid Glass (iOS 26).

---

## 2. Loại card MD3

| Loại | Nền | Elevation | Dùng khi |
|---|---|---|---|
| **Elevated** | `surfaceContainerLow` | Level 1 | Cần tách khỏi nền nhiều thông tin |
| **Filled** | `surfaceContainerHighest` | Level 0 | Nhấn nhẹ, ít bóng |
| **Outlined** | `surface` + viền 1dp `outlineVariant` | Level 0 | Danh sách dày, nền đơn sắc |

| Thuộc tính | Giá trị |
|---|---|
| Corner radius | **12 dp** (M); Expressive dùng nhiều radius lớn hơn (L 16 / XL 28) |
| Padding | **16 dp** |
| Khoảng cách giữa card | 8–16 dp |
| Card tương tác | Có state layer (hover/press 8–10%), `onPress` cho cả card |

---

## 3. Tương đương trên iOS
- iOS không có “Card” component riêng → dùng **rounded rectangle** (nền `secondarySystemGroupedBackground`) hoặc **inset grouped list**.
- Bo góc **continuous**, thường 12–20 pt; nên **concentric** với container cha.
- Ít shadow; tách lớp bằng màu nền (grouped background) và spacing.
- Card tương tác: highlight/scale nhẹ khi nhấn.

---

## 4. Anatomy gợi ý (card sản phẩm)

```
┌────────────────────────┐
│  [Media 4:3 / 1:1]     │  ← ảnh bo góc trên, aspectRatio cố định
│  ♡ (icon button)       │
├────────────────────────┤
│ Title (Title Medium)   │  ← tối đa 2 dòng, ellipsize
│ Subtitle (Body Small)  │
│ $120  ★4.8 (Label)     │
│ [ Add to cart ]        │  ← action tối đa 1–2
└────────────────────────┘
```

---

## 5. React Native

```tsx
import { Pressable, View, Text, Image, StyleSheet, Platform } from 'react-native';

export function ProductCard({ item, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${item.price}`}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
      android_ripple={{ color: 'rgba(0,0,0,0.08)' }}
    >
      <Image source={{ uri: item.image }} style={styles.media} resizeMode="cover" />
      <View style={styles.body}>
        <Text numberOfLines={2} style={styles.title}>{item.title}</Text>
        <Text style={styles.price}>{item.price}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    // @ts-ignore — iOS 'continuous' corner
    borderCurve: 'continuous',
    backgroundColor: '#F7F2FA',     // surfaceContainerLow
    overflow: 'hidden',
    ...Platform.select({
      android: { elevation: 1 },
      ios: { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
    }),
  },
  media: { width: '100%', aspectRatio: 4 / 3 },
  body: { padding: 16, gap: 4 },
  title: { fontSize: 16, lineHeight: 24, fontWeight: '500', color: '#1D1B20' },
  price: { fontSize: 14, lineHeight: 20, color: '#49454F' },
});
```

> Lưu ý: `overflow: 'hidden'` trên iOS làm **mất shadow** — tách thành 2 view (wrapper shadow + inner clip) nếu cần bóng.

---

## 6. Hiệu năng & UX
- Dùng `FlatList`/`FlashList` + `keyExtractor`; tránh render lại card (memo).
- Ảnh: kích thước phù hợp, placeholder/blur-hash, `expo-image` để cache.
- **Skeleton** cho trạng thái loading; **empty state** khi không có dữ liệu.
- Swipe actions (xóa/lưu) cần phương án thay thế cho a11y (menu “…”).

---

## 7. Checklist
- [ ] Đúng loại card theo mức nhấn; không lạm dụng elevation.
- [ ] Radius & padding theo token; tối đa 2 action.
- [ ] Toàn card nhấn được + label a11y gộp đầy đủ.
- [ ] Text cắt dòng có kiểm soát (`numberOfLines`).
- [ ] Không áp glass lên card.
- [ ] Có skeleton/empty/error state.
