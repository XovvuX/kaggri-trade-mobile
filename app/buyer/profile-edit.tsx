import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import {
  colors,
  fontSize,
  fontWeight,
  spacing,
  borderRadius,
} from "@/theme";
import { Header } from "@/components/Header";
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";
import { useAuthStore, mapKaggriUserToAppUser } from "@/stores/auth-store";
import { authService } from "@/services";
import { ApiError } from "@/services/api";
import { normalizeVnPhone } from "@/utils";
import { getStatusLabelVi } from "@/utils/labels";

export default function BuyerProfileEditScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const updateUser = useAuthStore((s) => s.updateUser);

  const [fullName, setFullName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [accountStatus, setAccountStatus] = useState(user?.accountStatus || "ACTIVE");
  const [buyerType, setBuyerType] = useState<"INDIVIDUAL" | "BUSINESS">(
    user?.buyerType || "INDIVIDUAL"
  );
  const [businessName, setBusinessName] = useState(user?.company || "");
  const [taxCode, setTaxCode] = useState(user?.taxCode || "");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!isAuthenticated) return;
    let mounted = true;
    authService
      .getMe()
      .then((me) => {
        if (!mounted) return;
        const mapped = mapKaggriUserToAppUser(me, user?.token, user?.refreshToken);
        updateUser(mapped);
        setFullName(mapped.name);
        setEmail(mapped.email);
        setPhone(mapped.phone || "");
        setAccountStatus(mapped.accountStatus || "ACTIVE");
        setBuyerType(mapped.buyerType || "INDIVIDUAL");
        setBusinessName(mapped.company || "");
        setTaxCode(mapped.taxCode || "");
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [isAuthenticated]);

  const handleSave = async () => {
    if (!fullName.trim()) {
      setErrorMsg("Vui lòng nhập họ và tên.");
      return;
    }
    const normalizedPhone = normalizeVnPhone(phone);
    if (normalizedPhone === null) {
      setErrorMsg("Số điện thoại không hợp lệ. Ví dụ: 0912345678.");
      return;
    }
    setSaving(true);
    setErrorMsg("");
    setSavedNotice("");
    try {
      // Single request: Backend only accepts companyName/taxCode for BUSINESS buyers.
      await authService.updateMe({
        fullName: fullName.trim(),
        ...(normalizedPhone ? { phone: normalizedPhone } : {}),
        ...(buyerType === "BUSINESS"
          ? {
              ...(businessName.trim() ? { companyName: businessName.trim() } : {}),
              ...(taxCode.trim() ? { taxCode: taxCode.trim() } : {}),
            }
          : {}),
      });
      const me = await authService.getMe();
      updateUser(mapKaggriUserToAppUser(me, user?.token, user?.refreshToken));
      setSavedNotice("Đã lưu thông tin hồ sơ lên hệ thống Kaggri.");
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Không thể cập nhật hồ sơ. Vui lòng thử lại.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Header
        eyebrow="TÀI KHOẢN CỦA TÔI"
        title="Chỉnh sửa hồ sơ"
        subtitle="Thông tin liên hệ và pháp nhân xuất hóa đơn VAT"
        leftIcon="arrow-back"
        onLeftPress={() => router.back()}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 100 },
        ]}
      >
        {savedNotice ? (
          <View style={styles.noticeBox}>
            <MaterialIcons name="check-circle" size={18} color={colors.green} />
            <Text style={styles.noticeText}>{savedNotice}</Text>
          </View>
        ) : null}

        {errorMsg ? (
          <View style={[styles.noticeBox, styles.errorBox]}>
            <MaterialIcons name="error-outline" size={18} color={colors.danger} />
            <Text style={[styles.noticeText, { color: colors.danger }]}>{errorMsg}</Text>
          </View>
        ) : null}

        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Thông tin cá nhân</Text>
          <Input
            label="Họ và tên"
            required
            value={fullName}
            onChangeText={setFullName}
            autoComplete="name"
            textContentType="name"
          />
          <Input
            label="Email"
            value={email}
            editable={false}
            style={{ backgroundColor: colors.bg, color: colors.muted }}
          />
          <Input
            label="Số điện thoại"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
          />
          <Input
            label="Trạng thái tài khoản"
            value={getStatusLabelVi(accountStatus)}
            editable={false}
            style={{
              backgroundColor: colors.bg,
              color: colors.badgeGreenText,
              fontWeight: "700",
            }}
          />
        </View>

        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Thông tin thu mua & Hóa đơn VAT</Text>
          <View>
            <Text style={styles.fieldLabel}>Hình thức mua hàng</Text>
            <View style={styles.buyerTypeRow}>
              <Pressable
                disabled
                accessibilityRole="button"
                accessibilityState={{ selected: buyerType === "INDIVIDUAL", disabled: true }}
                style={[
                  styles.buyerTypeBtn,
                  buyerType === "INDIVIDUAL" && styles.buyerTypeBtnActive,
                ]}
              >
                <Text
                  style={[
                    styles.buyerTypeText,
                    buyerType === "INDIVIDUAL" && styles.buyerTypeTextActive,
                  ]}
                >
                  Cá nhân
                </Text>
              </Pressable>
              <Pressable
                disabled
                accessibilityRole="button"
                accessibilityState={{ selected: buyerType === "BUSINESS", disabled: true }}
                style={[
                  styles.buyerTypeBtn,
                  buyerType === "BUSINESS" && styles.buyerTypeBtnActive,
                ]}
              >
                <Text
                  style={[
                    styles.buyerTypeText,
                    buyerType === "BUSINESS" && styles.buyerTypeTextActive,
                  ]}
                >
                  Doanh nghiệp / Đại lý
                </Text>
              </Pressable>
            </View>
            <Text style={styles.buyerTypeHint}>
              Hình thức mua hàng được xác định khi đăng ký tài khoản.
            </Text>
          </View>

          {buyerType === "BUSINESS" && (
            <>
              <Input
                label="Tên doanh nghiệp"
                value={businessName}
                onChangeText={setBusinessName}
                placeholder="Công ty / đại lý thu mua"
              />
              <Input
                label="Mã số thuế"
                value={taxCode}
                onChangeText={setTaxCode}
                placeholder="0312345678"
                keyboardType="numeric"
              />
            </>
          )}
        </View>
      </ScrollView>

      <View
        style={[
          styles.stickyBottomBar,
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
      >
        <Button
          title="Cập nhật hồ sơ"
          onPress={handleSave}
          loading={saving}
          fullWidth
          size="lg"
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { padding: spacing.gutter, gap: 14 },
  noticeBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
    backgroundColor: colors.greenSoft,
    borderWidth: 1,
    borderColor: colors.primaryFixedDim,
  },
  errorBox: {
    backgroundColor: colors.badgeRedBg,
    borderColor: colors.errorContainer,
  },
  noticeText: {
    flex: 1,
    fontSize: fontSize["body-sm"],
    fontWeight: fontWeight.semibold,
    color: colors.dark,
  },
  panel: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 12,
  },
  sectionTitle: {
    fontSize: fontSize["title-sm"],
    fontWeight: fontWeight.extrabold,
    color: colors.dark,
  },
  fieldLabel: {
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.bold,
    color: colors.textSecondary,
    marginBottom: 6,
  },
  buyerTypeRow: { flexDirection: "row", gap: 8 },
  buyerTypeHint: {
    fontSize: fontSize["label-sm"],
    color: colors.muted,
    marginTop: 6,
  },
  buyerTypeBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  buyerTypeBtnActive: {
    backgroundColor: colors.greenSoft,
    borderColor: colors.green,
  },
  buyerTypeText: {
    fontSize: fontSize["body-sm"],
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
  },
  buyerTypeTextActive: {
    color: colors.green,
    fontWeight: fontWeight.bold,
  },
  stickyBottomBar: {
    paddingHorizontal: spacing.gutter,
    paddingTop: 10,
    backgroundColor: colors.panel,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
});
