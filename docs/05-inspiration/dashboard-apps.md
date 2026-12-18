# Dashboard Apps — Pattern tham khảo

> **Nguồn / Sources:** Mobbin (flow/screen Finance, Health & Fitness, Productivity — dùng để **nghiên cứu pattern**), Figma Community (dashboard/chart UI kit, M3 Design Kit), Material Design 3 & Apple HIG.
> **Cập nhật / Updated:** 2026-11-18
> **Lưu ý bản quyền:** Tổng hợp pattern chung, không sao chép giao diện/nội dung của app cụ thể. Hãy tự đối chiếu ví dụ trên Mobbin.

---

## 1. Các loại dashboard mobile

| Loại | Mục tiêu người dùng | Chỉ số điển hình |
|---|---|---|
| **Finance / Banking** | Biết số dư, chi tiêu, thực hiện giao dịch | Số dư, thu/chi, danh mục, ngân sách |
| **Health / Fitness** | Theo dõi tiến độ, duy trì thói quen | Bước chân, calo, giấc ngủ, streak |
| **Analytics / Admin** | Theo dõi KPI kinh doanh | Doanh thu, đơn hàng, DAU, tỉ lệ chuyển đổi |
| **Smart home / IoT** | Giám sát & điều khiển thiết bị | Trạng thái thiết bị, năng lượng |
| **Productivity** | Tổng quan công việc | Task hôm nay, deadline, tiến độ |

**Mobbin — từ khóa:** `Dashboard`, `Home`, `Insights`, `Analytics`, `Charts`, `Activity`, `Transactions`, `Goals`, `Widget`, `Empty state`.

---

## 2. Anatomy màn dashboard

```
┌──────────────────────────────┐
│ Greeting / Account switcher  │  ← app bar, avatar, thông báo
├──────────────────────────────┤
│ HERO METRIC (số lớn)         │  ← 1 con số quan trọng nhất + delta ▲ 4.2%
│ [Day | Week | Month | Year]  │  ← bộ chọn khoảng thời gian
├──────────────────────────────┤
│ Chart chính (line/bar)       │
├──────────────────────────────┤
│ KPI cards (lưới 2 cột)       │
├──────────────────────────────┤
│ Quick actions (3–4 nút)      │
├──────────────────────────────┤
│ Recent activity / list       │
├──────────────────────────────┤
│ Bottom navigation            │
└──────────────────────────────┘
```

**Nguyên tắc:** *glanceable* — trả lời “mọi thứ ổn không?” trong **~3 giây**; chi tiết nằm ở màn con.

---

## 3. Pattern thành phần

### 3.1 Hero metric & KPI card
- Số lớn (Display/Headline), nhãn nhỏ phía trên, **delta** so kỳ trước.
- Delta = **icon ▲▼ + màu + dấu +/−** (không chỉ màu).
- Dùng **tabular numbers**; định dạng theo locale (1.234,56 vs 1,234.56); đơn vị rõ ràng.
- Mỗi KPI card: 1 số + 1 sparkline (tùy chọn); chạm → màn chi tiết.

### 3.2 Bộ chọn thời gian
- **Segmented button (MD3) / Segmented control (iOS)**: `7D · 1M · 3M · 1Y`.
- Giữ lựa chọn khi chuyển màn; chart cập nhật có animation ngắn.

### 3.3 Biểu đồ / Charts
| Loại | Khi dùng | Lưu ý |
|---|---|---|
| **Line / Area** | Xu hướng theo thời gian | Tối đa 3 series; đánh dấu điểm chọn |
| **Bar** | So sánh danh mục/kỳ | Bắt đầu từ 0; sắp xếp có ý nghĩa |
| **Donut / Ring progress** | Tiến độ mục tiêu, tỉ trọng ≤ 5 phần | Số % ở giữa |
| **Sparkline** | Xu hướng nhỏ trong card | Không trục, không nhãn |
| **Heatmap/Calendar** | Thói quen theo ngày | Chú giải rõ |

**Quy tắc data-viz:**
1. **Một thông điệp / chart**, tiêu đề nêu insight (“Chi tiêu tăng 12% tuần này”).
2. **Ít màu** (≤ 5), nhất quán ngữ nghĩa; thêm pattern/nhãn trực tiếp (không chỉ legend).
3. Tương tác chạm: **tooltip** giá trị + haptic nhẹ khi di chuyển.
4. **Accessible:** có tóm tắt text / bảng dữ liệu thay thế cho screen reader.
5. Contrast đường/cột ≥ 3:1 với nền; hỗ trợ Dark mode.

### 3.4 Danh sách hoạt động (Recent activity)
- Dòng: icon danh mục, tiêu đề, thời gian, **số tiền căn phải** (tabular, màu theo +/−).
- Nhóm theo ngày (sticky header); “See all” → màn đầy đủ + filter.

### 3.5 Quick actions
- 3–4 hành động hay dùng nhất (Transfer, Pay, Scan…), icon + label, lưới đều; hoặc FAB (Android).

### 3.6 Trạng thái dữ liệu
| State | Xử lý |
|---|---|
| Loading | **Skeleton** đúng hình dạng card/chart |
| Empty | Giải thích + CTA (“Add your first account”) |
| Error | Thông báo + **Retry**, giữ dữ liệu cũ nếu có |
| Stale/offline | Hiển thị “Updated 5 min ago”; cache cục bộ |
| Pull-to-refresh | Chuẩn trên cả hai nền tảng |

---

## 4. Ánh xạ MD3 / HIG

| Nhu cầu | Material 3 | iOS (HIG) |
|---|---|---|
| Điều hướng | Navigation bar (3–5) | Tab bar |
| KPI card | Filled / Elevated card | Rounded rect trên grouped background |
| Chọn khoảng thời gian | Segmented button | Segmented control |
| Chi tiết khi chạm | Navigate / Bottom sheet | Navigation push / Sheet |
| Thông báo | Snackbar / Badge | Banner / Badge |
| Ngoài app | **Live Updates**, Widgets | **Live Activities**, Widgets |
| Lọc | Filter chips + sheet | Menu / sheet |

---

## 5. React Native — công nghệ gợi ý

| Nhu cầu | Gợi ý |
|---|---|
| Chart | `victory-native` (Skia), `react-native-gifted-charts`, hoặc `react-native-svg` + `d3-shape` |
| Vẽ tùy biến hiệu năng cao | `@shopify/react-native-skia` |
| Animation số/chart | `react-native-reanimated` |
| Dữ liệu từ server | TanStack Query (cache, refetch, stale time) |
| Định dạng số/tiền | `Intl.NumberFormat` (đảm bảo Hermes hỗ trợ locale) |
| Skeleton | `moti` / tự dựng với Reanimated |

```tsx
// KPI card tối giản
import { View, Text } from 'react-native';

type Props = { label: string; value: string; delta: number };

export function KpiCard({ label, value, delta }: Props) {
  const up = delta >= 0;
  const color = up ? '#2E7D32' : '#B3261E';
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}, ${up ? 'tăng' : 'giảm'} ${Math.abs(delta)} phần trăm`}
      style={{ flex: 1, padding: 16, borderRadius: 12, backgroundColor: '#F3EDF7', gap: 4 }}
    >
      <Text style={{ fontSize: 12, lineHeight: 16, color: '#49454F' }}>{label}</Text>
      <Text style={{ fontSize: 28, lineHeight: 36, fontWeight: '600', color: '#1D1B20', fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
      <Text style={{ fontSize: 12, lineHeight: 16, color }}>
        {up ? '▲' : '▼'} {up ? '+' : '−'}{Math.abs(delta)}%
      </Text>
    </View>
  );
}
```

---

## 6. Sai lầm thường gặp
- **Quá nhiều chỉ số** trên một màn → không có điểm nhấn.
- Chart 3D/hiệu ứng thừa; trục cắt sai gây hiểu nhầm.
- Màu đỏ/xanh là **cách duy nhất** thể hiện tăng/giảm.
- Số không căn thẳng; không đơn vị/khoảng thời gian.
- Chart không thân thiện screen reader; tooltip khó chạm.
- Không có trạng thái loading/empty/offline.

---

## 7. Checklist
- [ ] 1 hero metric + ≤ 4–6 KPI; trả lời “ổn không?” trong 3 giây.
- [ ] Delta có icon + dấu + màu.
- [ ] Chart: 1 thông điệp, ≤ 5 màu, có nhãn trực tiếp, đạt contrast 3:1.
- [ ] Có skeleton / empty / error / stale indicator + pull-to-refresh.
- [ ] Tabular numbers; format theo locale; đơn vị rõ ràng.
- [ ] Chart có mô tả/bảng thay thế cho a11y; Dark mode đã test.
- [ ] Gợi ý mở rộng: Widget (Android/iOS) và Live Updates/Live Activities cho dữ liệu thời gian thực.
