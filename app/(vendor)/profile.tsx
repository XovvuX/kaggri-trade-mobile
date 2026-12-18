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

export default function VendorProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const logout = useAuthStore((s) => s.logout);
  const switchRole = useAuthStore((s) => s.setRole);

  const [displayName, setDisplayName] = useState("HTX Nông Nghiệp Lạc Dương");
  const [province, setProvince] = useState("Lâm Đồng");
  const [appStatus, setAppStatus] = useState<string>("APPROVED");
  const [agreementSigned, setAgreementSigned] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      onboardingService.getProgress().catch(() => null),
      onboardingService.listAgreements().catch(() => null),
    ]).then(([prog, ags]) => {
      if (!mounted) return;
      const app = prog?.application;
      if (app) {
        if (app.displayName) setDisplayName(app.displayName);
        if (app.province) setProvince(app.province);
        if (app.status) setAppStatus(app.status);
      }
      if (ags && ags.length > 0) {
        setAgreementSigned(ags[0].status === "ACTIVE" || ags[0].status === "SIGNED");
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
          label={appStatus === "APPROVED" ? "ĐÃ XÁC MINH" : appStatus}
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
              Vùng trồng: {province} · Nhà cung cấp B2B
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
                icon: "request-quote" as const,
                label: "Báo giá sỉ",
                route: "/vendor/quotes",
              },
              {
                icon: "agriculture" as const,
                label: "Thu hoạch",
                route: "/vendor/supply-plan",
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
            <StatusBadge status={agreementSigned ? "SIGNED" : "DRAFT"} />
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
              icon: "event-repeat" as const,
              title: "Đề xuất đơn định kỳ",
              desc: "Phê duyệt hoặc đề xuất lại giá cho lịch giao lặp lại",
              onPress: () => router.push("/vendor/subscriptions" as any),
            },
            {
              icon: "gavel" as const,
              title: "Tranh chấp & Bồi hoàn",
              desc: "Xử lý khiếu nại hàng hóa từ khách thu mua",
              onPress: () => router.push("/vendor/disputes" as any),
            },
            {
              icon: "chat" as const,
              title: "Phòng đàm phán khách sỉ",
              desc: "Trao đổi trực tiếp với Trưởng ban thu mua siêu thị",
              onPress: () => router.push("/vendor/chat/buyer-green-food" as any),
            },
            {
              icon: "shopping-bag" as const,
              title: "Chuyển sang giao diện Người mua",
              desc: "Xem Chợ Nông Sản Kaggri dưới góc nhìn đối tác thu mua",
              onPress: () => {
                switchRole("buyer");
                router.replace("/(buyer)");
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
