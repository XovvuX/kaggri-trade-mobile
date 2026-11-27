# Forms & Inputs — Biểu mẫu & nhập liệu

> **Nguồn / Sources:** Material Design 3 (Text fields, Selection controls), Apple HIG (Text fields, Pickers, Toggles, Lists), Mobbin (checkout/sign-up flows), Figma Community.
> **Cập nhật / Updated:** 2026-11-18

---

## 1. Nguyên tắc / Principles
1. **Ít field nhất có thể**; chỉ hỏi điều cần thiết.
2. **Một cột**, label rõ ràng, nhóm field liên quan.
3. **Đúng bàn phím** cho đúng dữ liệu; hỗ trợ **autofill**.
4. **Validate sớm, nhắc cụ thể**, không phạt người dùng khi chưa gõ xong.
5. Chia nhỏ form dài thành **bước (wizard)** + progress.
6. Giữ dữ liệu khi lỗi/quay lại; **không mất input**.

---

## 2. Text field

### MD3
| Thuộc tính | Giá trị |
|---|---|
| Biến thể | **Filled**, **Outlined** |
| Chiều cao | **56 dp** |
| Label | Floating label (Body Large → Body Small khi focus) |
| Viền Outlined | 1 dp `outline` → focus **2 dp `primary`** |
| Supporting text | Body Small 12 sp, dưới field; lỗi dùng `error` |
| Icon | Leading/Trailing 24 dp (clear, show password) |
| Counter | “12/50” khi có giới hạn |

### iOS (HIG)
- Field thường nằm trong **grouped/inset list** (label trái, input phải) hoặc field bo góc.
- **Placeholder** chỉ là gợi ý, *không thay label*.
- Nút **clear (×)**; `returnKeyType` hợp ngữ cảnh (Next/Done/Search).
- Chữ theo Dynamic Type; chiều cao ≥ 44 pt.

---

## 3. Bàn phím & autofill (React Native)

| Dữ liệu | `keyboardType` | `autoComplete` (Android) | `textContentType` (iOS) | Khác |
|---|---|---|---|---|
| Email | `email-address` | `email` | `emailAddress` | `autoCapitalize="none"` |
| Mật khẩu | `default` | `password` | `password` / `newPassword` | `secureTextEntry` |
| OTP | `number-pad` | `sms-otp` | `oneTimeCode` | `maxLength={6}` |
| Điện thoại | `phone-pad` | `tel` | `telephoneNumber` | |
| Họ tên | `default` | `name` | `name` | `autoCapitalize="words"` |
| Số tiền | `decimal-pad` | — | — | Format theo locale |
| Tìm kiếm | `default` | — | — | `returnKeyType="search"` |

---

## 4. Selection controls

| Control | Dùng khi | MD3 | iOS |
|---|---|---|---|
| **Switch/Toggle** | Bật/tắt có hiệu lực ngay | Switch (track 52×32 dp) | Toggle (UISwitch) |
| **Checkbox** | Chọn nhiều/đồng ý | Checkbox 18 dp (target 48) | Dùng toggle/checkmark trong list |
| **Radio** | Chọn 1 trong ít lựa chọn | Radio button | Danh sách với checkmark |
| **Segmented** | 2–4 lựa chọn ngắn | Segmented button | Segmented control |
| **Chips** | Lọc/nhập tag | Filter/Input chip | — |
| **Picker** | Ngày/giờ/danh sách | Date/Time picker (Expressive: time picker cuộn) | Wheel/Inline date picker, Menu picker |
| **Slider** | Giá trị liên tục | Slider | Slider |

---

## 5. Validation & lỗi
- **Khi nào:** *on blur* hoặc khi submit; sau lần lỗi đầu có thể validate *on change*.
- **Thông điệp:** nói **cách sửa**, ví dụ “Password needs at least 8 characters”.
- **Hiển thị:** dưới field + màu `error` + **icon** (không chỉ dựa vào màu); focus vào field lỗi đầu tiên.
- **Thông báo a11y:** `accessibilityLiveRegion="polite"` (Android) / announce (iOS) khi lỗi xuất hiện.
- **Disable nút Submit?** Ưu tiên để bật và hiển thị lỗi, thay vì nút xám không giải thích.

---

## 6. Ví dụ React Native (React Hook Form + Zod)

```tsx
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { TextInput, Text, View, KeyboardAvoidingView, Platform } from 'react-native';

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(8, 'At least 8 characters'),
});
type FormData = z.infer<typeof schema>;

export function SignInForm({ onSubmit }: { onSubmit: (d: FormData) => void }) {
  const { control, handleSubmit, formState: { errors } } =
    useForm<FormData>({ resolver: zodResolver(schema), mode: 'onBlur' });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <View style={{ padding: 16, gap: 16 }}>
        <Controller control={control} name="email" render={({ field }) => (
          <View>
            <Text accessibilityRole="header">Email</Text>
            <TextInput
              value={field.value} onChangeText={field.onChange} onBlur={field.onBlur}
              keyboardType="email-address" autoCapitalize="none"
              autoComplete="email" textContentType="emailAddress"
              returnKeyType="next"
              style={{ minHeight: 56, borderWidth: 1, borderRadius: 4, paddingHorizontal: 16 }}
            />
            {errors.email && <Text style={{ color: '#B3261E', fontSize: 12 }}>{errors.email.message}</Text>}
          </View>
        )} />
        {/* password tương tự: secureTextEntry, textContentType="password" */}
      </View>
    </KeyboardAvoidingView>
  );
}
```

---

## 7. Checklist
- [ ] Mỗi field có **label hiển thị** (không chỉ placeholder).
- [ ] Đúng `keyboardType`, `autoComplete`/`textContentType`, `returnKeyType`.
- [ ] Bàn phím không che field (KeyboardAvoidingView/scroll-to-focus).
- [ ] Lỗi có text + icon + vị trí rõ; focus field lỗi đầu tiên.
- [ ] Touch target ≥ 48/44; khoảng cách field ≥ 16.
- [ ] Hỗ trợ show/hide password, paste OTP, password manager.
- [ ] Không mất dữ liệu khi quay lại.
