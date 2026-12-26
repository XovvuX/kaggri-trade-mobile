import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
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
  serifFont,
} from "@/theme";
import { KaggriBrand } from "@/components/Header";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuthStore } from "@/stores/auth-store";
import { authService, onboardingService } from "@/services";
import { getStatusLabelVi } from "@/utils/labels";

export default function VendorProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const [displayName, setDisplayName] = useState(
    user?.company || user?.name || "Nhà cung cấp Kaggri"
  );
  const [province, setProvince] = useState("");
  const [appStatus, setAppStatus] = useState<string>(
    user?.vendorApprovalStatus || "NOT_SUBMITTED"
  );
  const [agreementStatus, setAgreementStatus] = useState<string>("NOT_SUBMITTED");

  useEffect(() => {
    let mounted = true;
    Promise.allSettled([
      onboardingService.getProgress(),
      onboardingService.listAgreements(),
    ]).then(([progRes, agsRes]) => {
      if (!mounted) return;
      const app = progRes.status === "fulfilled" ? progRes.value?.application : null;
      if (app) {
        if (app.displayName) setDisplayName(app.displayName);
        if (app.province) setProvince(app.province);
        if (app.status) setAppStatus(app.status);
      }
      const ags = agsRes.status === "fulfilled" ? agsRes.value : null;
      if (ags && ags.length > 0 && ags[0].status) {
        setAgreementStatus(ags[0].status);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleLogout = () => {
    Alert.alert("Đăng xuất", "Bạn chắc chắn muốn đăng xuất khỏi kênh Nhà cung cấp?", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Đăng xuất",
        style: "destructive",
        onPress: async () => {
          await authService.logout();
          logout();
          router.replace("/auth/login?role=vendor");
        },
      },
    ]);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.topHeader}>
        <KaggriBrand compact />
        <StatusBadge
          status={appStatus}
          label={appStatus === "APPROVED" ? "ĐÃ XÁC MINH" : getStatusLabelVi(appStatus)}
        />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 90 },
        ]}
      >
        {/* Vendor Summary Card */}
        <Pressable
          onPress={() => router.push("/vendor/onboarding-form" as any)}
          accessibilityRole="button"
          accessibilityLabel="Mở hồ sơ nhà cung cấp"
          style={({ pressed }) => [styles.vendorCard, pressed && { opacity: 0.92 }]}
        >
          <View style={styles.avatar}>
            <MaterialIcons name="storefront" size={26} color={colors.dark} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.vendorName} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.vendorMeta} numberOfLines={1}>
              {province
                ? `Vùng trồng: ${province} · Nhà cung cấp nông sản`
                : user?.email || "Nhà cung cấp nông sản trên Kaggri"}
            </Text>
          </View>
          <View style={styles.editIconPill}>
            <MaterialIcons name="edit" size={16} color={colors.green} />
          </View>
        </Pressable>

        {/* 4 Quick Operation Icons */}
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Vận hành nhanh</Text>
          <View style={styles.shortcutRow}>
            {[
              {
                icon: "inventory" as const,
                label: "Tồn kho",
                route: "/vendor/inventory",
              },
              {
                icon: "account-balance-wallet" as const,
                label: "Ví & Đối soát",
                route: "/vendor/settlement",
              },
              {
                icon: "credit-score" as const,
                label: "Tín dụng",
                route: "/vendor/credit",
              },
              {
                icon: "tune" as const,
                label: "Chính sách TT",
                route: "/vendor/payment-policy",
              },
            ].map((item, idx) => (
              <Pressable
                key={idx}
                onPress={() => router.push(item.route as any)}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                style={({ pressed }) => [
                  styles.shortcutItem,
                  pressed && { opacity: 0.75 },
                ]}
              >
                <View style={styles.shortcutIconBox}>
                  <MaterialIcons name={item.icon} size={22} color={colors.green} />
                </View>
                <Text style={styles.shortcutLabel} numberOfLines={2}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Hồ sơ & Pháp lý (Grouped List) */}
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Hồ sơ & Pháp lý</Text>

          <Pressable
            onPress={() => router.push("/vendor/onboarding-form" as any)}
            style={styles.menuRow}
            accessibilityRole="button"
          >
            <View style={styles.menuIconBox}>
              <MaterialIcons name="fact-check" size={18} color={colors.green} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>Hồ sơ nhà cung cấp & Chứng nhận</Text>
              <Text style={styles.menuDesc}>
                Thông tin pháp lý, tài khoản ngân hàng, tài liệu VietGAP/OCOP
              </Text>
            </View>
            <StatusBadge status={appStatus} />
            <MaterialIcons name="chevron-right" size={20} color={colors.muted} />
          </Pressable>

          <Pressable
            onPress={() => router.push("/vendor/agreement" as any)}
            style={[styles.menuRow, styles.rowBorder]}
            accessibilityRole="button"
          >
            <View style={styles.menuIconBox}>
              <MaterialIcons name="draw" size={18} color={colors.green} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>Thỏa thuận hợp tác</Text>
              <Text style={styles.menuDesc}>
                Ký xác nhận điện tử và xem nhật ký kiểm toán hợp đồng
              </Text>
            </View>
            <StatusBadge status={agreementStatus} />
            <MaterialIcons name="chevron-right" size={20} color={colors.muted} />
          </Pressable>
        </View>

        {/* Tiện ích mở rộng */}
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Tiện ích mở rộng</Text>
          {[
            {
              icon: "credit-score" as const,
              title: "Tín dụng & Gia hạn khách mua",
              desc: "Duyệt hồ sơ hạn mức, khóa/mở hạn mức và xử lý gia hạn công nợ",
              onPress: () => router.push("/vendor/credit" as any),
            },
            {
              icon: "tune" as const,
              title: "Chính sách thanh toán công nợ",
              desc: "Cấu hình đặt cọc, mua chịu một phần và mua chịu toàn bộ",
              onPress: () => router.push("/vendor/payment-policy" as any),
            },
            {
              icon: "shopping-bag" as const,
              title: "Xem Chợ Nông Sản",
              desc: "Xem danh mục công khai (giữ nguyên phiên Nhà cung cấp)",
              onPress: () => {
                router.push("/(buyer)");
              },
            },
          ].map((item, idx) => (
            <Pressable
              key={idx}
              onPress={item.onPress}
              style={[styles.menuRow, idx > 0 && styles.rowBorder]}
              accessibilityRole="button"
            >
              <View style={styles.menuIconBox}>
                <MaterialIcons name={item.icon} size={18} color={colors.green} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuTitle}>{item.title}</Text>
                <Text style={styles.menuDesc}>{item.desc}</Text>
              </View>
              <MaterialIcons name="chevron-right" size={20} color={colors.muted} />
            </Pressable>
          ))}
        </View>

        {/* Logout Row */}
        <Pressable
          onPress={handleLogout}
          accessibilityRole="button"
          style={({ pressed }) => [styles.logoutRow, pressed && { opacity: 0.85 }]}
        >
          <MaterialIcons name="logout" size={18} color={colors.danger} />
          <Text style={styles.logoutRowText}>Đăng xuất tài khoản</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.gutter,
    paddingVertical: 11,
    backgroundColor: colors.panel,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  scrollContent: {
    padding: spacing.gutter,
    gap: 14,
  },
  vendorCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.dark,
    borderRadius: borderRadius.lg,
    padding: 16,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.greenSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  vendorName: {
    fontFamily: serifFont,
    fontSize: 18,
    color: colors.white,
  },
  vendorMeta: {
    fontSize: fontSize["body-sm"],
    color: colors.primaryFixedDim,
    marginTop: 2,
  },
  editIconPill: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.greenSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  panel: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 10,
  },
  panelTitle: {
    fontSize: fontSize["title-sm"],
    fontWeight: fontWeight.extrabold,
    color: colors.dark,
  },
  shortcutRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 6,
  },
  shortcutItem: {
    flex: 1,
    alignItems: "center",
    gap: 6,
  },
  shortcutIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.greenSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  shortcutLabel: {
    fontSize: fontSize["label-sm"],
    fontWeight: fontWeight.semibold,
    color: colors.text,
    textAlign: "center",
    lineHeight: 15,
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  menuIconBox: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.md,
    backgroundColor: colors.greenSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  menuTitle: {
    fontSize: fontSize["body-sm"] + 1,
    fontWeight: fontWeight.bold,
    color: colors.dark,
  },
  menuDesc: {
    fontSize: fontSize["label-sm"],
    color: colors.muted,
    marginTop: 2,
  },
  logoutRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 46,
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.errorContainer,
  },
  logoutRowText: {
    fontSize: fontSize["label-lg"],
    fontWeight: fontWeight.bold,
    color: colors.danger,
  },
});
