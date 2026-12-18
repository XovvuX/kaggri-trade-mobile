import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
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
import { useAuthStore, mapKaggriUserToAppUser } from "@/stores/auth-store";
import { useCartStore } from "@/stores/cart-store";
import { authService, debtService, orderService } from "@/services";
import { toVndNumber } from "@/services/api";
import {
  countBuyerOrdersByTab,
  formatVNDShort,
  type BuyerOrderTabKey,
} from "@/utils";

export default function BuyerProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const updateUser = useAuthStore((s) => s.updateUser);
  const logout = useAuthStore((s) => s.logout);
  const switchRole = useAuthStore((s) => s.setRole);
  const cartCount = useCartStore((s) => s.totalQty());
  const [orderCounts, setOrderCounts] = useState<Partial<Record<BuyerOrderTabKey, number>>>(
    {}
  );
  const [outstandingDebtVnd, setOutstandingDebtVnd] = useState<number>(0);

  useFocusEffect(
    useCallback(() => {
      if (!isAuthenticated) return;
      let active = true;
      orderService
        .listBuyerOrders({ page: 1, limit: 50 })
        .then((res) => {
          if (active && res.items) {
            setOrderCounts(countBuyerOrdersByTab(res.items));
          }
        })
        .catch(() => {});
      debtService
        .getSummary()
        .then((sum) => {
          if (active) {
            setOutstandingDebtVnd(toVndNumber(sum.totalOutstanding));
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [isAuthenticated])
  );

  useEffect(() => {
    if (!isAuthenticated) return;
    let mounted = true;
    authService
      .getMe()
      .then((me) => {
        if (!mounted) return;
        updateUser(mapKaggriUserToAppUser(me, user?.token, user?.refreshToken));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.siteHeader}>
          <KaggriBrand compact />
          <Pressable
            onPress={() => router.push("/auth/login?role=buyer")}
            style={styles.headerBtn}
          >
            <Text style={styles.headerBtnText}>Đăng nhập</Text>
          </Pressable>
        </View>

        <View style={styles.guestWrap}>
          <View style={styles.guestCard}>
            <View style={styles.guestIcon}>
              <MaterialIcons name="person-outline" size={28} color={colors.green} />
            </View>
            <Text style={styles.guestEyebrow}>TÀI KHOẢN CỦA TÔI</Text>
            <Text style={styles.guestTitle}>Chào mừng đến Kaggri Trade</Text>
            <Text style={styles.guestDesc}>
              Đăng nhập hoặc tạo tài khoản để quản lý hồ sơ thu mua doanh nghiệp, theo dõi đơn hàng và kết nối trực tiếp với nhà vườn, hợp tác xã.
            </Text>
            <View style={styles.guestActions}>
              <Pressable
                onPress={() => router.push("/auth/login?role=buyer&redirect=/(buyer)/profile")}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>Đăng nhập</Text>
                <MaterialIcons name="arrow-forward" size={16} color={colors.white} />
              </Pressable>
              <Pressable
                onPress={() => router.push("/auth/register?role=buyer&redirect=/(buyer)/profile")}
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryBtnText}>Tạo tài khoản mới</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push("/auth/login?role=vendor")}
                style={styles.vendorGuestLink}
                hitSlop={6}
              >
                <MaterialIcons name="storefront" size={16} color={colors.green} />
                <Text style={styles.vendorGuestLinkText}>
                  Dành cho Nhà vườn & HTX: Kênh Nhà cung cấp →
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    );
  }

  const displayName = user?.name || "Nguyễn Minh Anh";
  const buyerTypeLabel =
    user?.buyerType === "INDIVIDUAL" ? "Cá nhân" : "Doanh nghiệp / Đại lý";

  const handleLogout = () => {
    Alert.alert("Đăng xuất", "Bạn chắc chắn muốn đăng xuất khỏi tài khoản này?", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Đăng xuất",
        style: "destructive",
        onPress: async () => {
          await authService.logout();
          logout();
          router.replace("/auth/login");
        },
      },
    ]);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Compact Header */}
      <View style={styles.siteHeader}>
        <KaggriBrand compact />
        <Pressable
          onPress={() => router.push("/buyer/cart")}
          style={styles.iconBtn}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel="Giỏ hàng"
        >
          <MaterialIcons name="shopping-bag" size={20} color={colors.dark} />
          {cartCount > 0 && (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{cartCount}</Text>
            </View>
          )}
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 90 },
        ]}
      >
        {/* User Summary Card (Tap to edit profile) */}
        <Pressable
          onPress={() => router.push("/buyer/profile-edit" as any)}
          accessibilityRole="button"
          accessibilityLabel="Xem và chỉnh sửa hồ sơ cá nhân"
          style={({ pressed }) => [styles.userCard, pressed && { opacity: 0.92 }]}
        >
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {displayName.slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.userName} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.userMeta} numberOfLines={1}>
              {buyerTypeLabel} · {user?.company || user?.email}
            </Text>
          </View>
          <View style={styles.editIconPill}>
            <MaterialIcons name="edit" size={16} color={colors.green} />
          </View>
        </Pressable>

        {/* Order Quick Shortcuts (Shopee-style 4 icons) */}
        <View style={styles.panel}>
          <View style={styles.panelHeadBetween}>
            <Text style={styles.panelTitle}>Đơn mua của tôi</Text>
            <Pressable
              onPress={() => router.push("/(buyer)/orders")}
              hitSlop={6}
              style={styles.seeAllBtn}
            >
              <Text style={styles.seeAllText}>Xem tất cả</Text>
              <MaterialIcons name="chevron-right" size={16} color={colors.muted} />
            </Pressable>
          </View>

          <View style={styles.shortcutWrap}>
            <View style={styles.shortcutConnector} />
            <View style={styles.shortcutRow}>
              {[
                {
                  icon: "payments" as const,
                  label: "Chờ thanh toán",
                  tab: "AWAITING_PAYMENT" as BuyerOrderTabKey,
                  urgent: true,
                },
                {
                  icon: "inventory-2" as const,
                  label: "Đang chuẩn bị",
                  tab: "PREPARING" as BuyerOrderTabKey,
                  urgent: false,
                },
                {
                  icon: "local-shipping" as const,
                  label: "Đang giao",
                  tab: "SHIPPING" as BuyerOrderTabKey,
                  urgent: false,
                },
                {
                  icon: "check-circle-outline" as const,
                  label: "Hoàn tất",
                  tab: "COMPLETED" as BuyerOrderTabKey,
                  urgent: false,
                },
              ].map((item, idx) => {
                const count = orderCounts[item.tab] ?? 0;
                const badgeText = count > 99 ? "99+" : String(count);
                return (
                  <Pressable
                    key={idx}
                    onPress={() => router.push(`/(buyer)/orders?tab=${item.tab}` as any)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      count > 0 ? `${item.label}, ${count} đơn` : item.label
                    }
                    style={({ pressed }) => [
                      styles.shortcutItem,
                      pressed && { opacity: 0.75 },
                    ]}
                  >
                    <View style={styles.shortcutIconBox}>
                      <MaterialIcons name={item.icon} size={22} color={colors.green} />
                      {count > 0 && (
                        <View
                          style={[
                            styles.shortcutBadge,
                            item.urgent && { backgroundColor: colors.danger },
                          ]}
                        >
                          <Text style={styles.shortcutBadgeText}>{badgeText}</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.shortcutLabel} numberOfLines={2}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* 2x2 Utility Icon Grid */}
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Tiện ích thu mua</Text>
          <View style={styles.grid2x2}>
            <Pressable
              onPress={() => router.push("/buyer/cart")}
              style={styles.gridTile}
              accessibilityRole="button"
            >
              <View style={styles.tileIconBox}>
                <MaterialIcons name="shopping-bag" size={20} color={colors.green} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.tileTitle}>Giỏ hàng</Text>
                <Text style={styles.tileSub}>
                  {cartCount > 0 ? `${cartCount} sản phẩm` : "Đang trống"}
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => router.push("/buyer/subscriptions" as any)}
              style={styles.gridTile}
              accessibilityRole="button"
            >
              <View style={styles.tileIconBox}>
                <MaterialIcons name="event-repeat" size={20} color={colors.green} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.tileTitle}>Đơn định kỳ</Text>
                <Text style={styles.tileSub}>Lịch giao tuần</Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => router.push("/buyer/dispute" as any)}
              style={styles.gridTile}
              accessibilityRole="button"
            >
              <View style={[styles.tileIconBox, { backgroundColor: colors.badgeAmberBg }]}>
                <MaterialIcons name="report-problem" size={20} color={colors.amber} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.tileTitle}>Khiếu nại</Text>
                <Text style={styles.tileSub}>Xử lý sự cố</Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => router.push("/buyer/profile-edit" as any)}
              style={styles.gridTile}
              accessibilityRole="button"
            >
              <View style={styles.tileIconBox}>
                <MaterialIcons name="business" size={20} color={colors.green} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.tileTitle}>Hồ sơ DN</Text>
                <Text style={styles.tileSub}>MST & VAT</Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => router.push("/buyer/debts" as any)}
              style={styles.gridTile}
              accessibilityRole="button"
            >
              <View style={[styles.tileIconBox, { backgroundColor: colors.greenSoft }]}>
                <MaterialIcons name="account-balance-wallet" size={20} color={colors.green} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.tileTitle}>Công nợ</Text>
                <Text style={styles.tileSub}>
                  {outstandingDebtVnd > 0
                    ? `Dư nợ ${formatVNDShort(outstandingDebtVnd)}`
                    : "Hạn mức & trả nợ"}
                </Text>
              </View>
            </Pressable>
          </View>
        </View>

        {/* Vendor Workspace Banner */}
        <Pressable
          onPress={() => {
            if (user?.role === "vendor") {
              switchRole("vendor");
              router.replace("/(vendor)");
              return;
            }
            Alert.alert(
              "Chuyển sang Kênh Nhà cung cấp",
              "Tài khoản hiện tại đang ở vai trò Người mua. Vui lòng đăng nhập hoặc đăng ký tài khoản Nhà cung cấp (Nhà vườn / HTX) để quản lý bán hàng.",
              [
                { text: "Đóng", style: "cancel" },
                {
                  text: "Đăng ký NCC",
                  onPress: () => router.push("/auth/register?role=vendor"),
                },
                {
                  text: "Đăng nhập NCC",
                  onPress: () => router.push("/auth/login?role=vendor"),
                },
              ]
            );
          }}
          accessibilityRole="button"
          style={({ pressed }) => [styles.vendorBanner, pressed && { opacity: 0.92 }]}
        >
          <View style={styles.vendorIconBox}>
            <MaterialIcons name="storefront" size={22} color={colors.badgeAmberText} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text style={styles.vendorTitle}>Kênh Nhà cung cấp</Text>
              <StatusBadge status="ACTIVE" label="BÁN HÀNG" />
            </View>
            <Text style={styles.vendorSub}>
              Đăng bán nông sản và quản lý tồn kho từ vườn trên Kaggri
            </Text>
          </View>
          <MaterialIcons name="chevron-right" size={22} color={colors.muted} />
        </Pressable>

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
  siteHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.gutter,
    paddingVertical: 11,
    backgroundColor: colors.panel,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  headerBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
  },
  headerBtnText: {
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.bold,
    color: colors.text,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  cartBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  cartBadgeText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: fontWeight.bold,
  },
  scrollContent: {
    padding: spacing.gutter,
    gap: 14,
  },
  userCard: {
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
  avatarText: {
    fontSize: 20,
    fontWeight: fontWeight.extrabold,
    color: colors.dark,
  },
  userName: {
    fontFamily: serifFont,
    fontSize: 19,
    color: colors.white,
  },
  userMeta: {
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
    gap: 12,
  },
  panelHeadBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  panelTitle: {
    fontSize: fontSize["title-sm"],
    fontWeight: fontWeight.extrabold,
    color: colors.dark,
  },
  seeAllBtn: {
    flexDirection: "row",
    alignItems: "center",
  },
  seeAllText: {
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.semibold,
    color: colors.muted,
  },
  shortcutWrap: {
    position: "relative",
  },
  shortcutConnector: {
    position: "absolute",
    top: 22,
    left: "12%",
    right: "12%",
    height: 1.5,
    backgroundColor: colors.line,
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
    borderWidth: 2,
    borderColor: colors.panel,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  shortcutBadge: {
    position: "absolute",
    top: -6,
    right: -6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.green,
    borderWidth: 1.5,
    borderColor: colors.panel,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  shortcutBadgeText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: fontWeight.extrabold,
  },
  shortcutLabel: {
    fontSize: fontSize["label-sm"],
    fontWeight: fontWeight.semibold,
    color: colors.text,
    textAlign: "center",
    lineHeight: 15,
  },
  grid2x2: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  gridTile: {
    width: "48%",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.bg,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 11,
  },
  tileIconBox: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.md,
    backgroundColor: colors.greenSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  tileTitle: {
    fontSize: fontSize["label-lg"],
    fontWeight: fontWeight.bold,
    color: colors.dark,
  },
  tileSub: {
    fontSize: fontSize["label-sm"],
    color: colors.muted,
    marginTop: 1,
  },
  vendorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
  },
  vendorIconBox: {
    width: 42,
    height: 42,
    borderRadius: borderRadius.md,
    backgroundColor: colors.badgeAmberBg,
    alignItems: "center",
    justifyContent: "center",
  },
  vendorTitle: {
    fontSize: fontSize["title-sm"],
    fontWeight: fontWeight.extrabold,
    color: colors.dark,
  },
  vendorSub: {
    fontSize: fontSize["body-sm"],
    color: colors.muted,
    marginTop: 2,
    lineHeight: 17,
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
  guestWrap: {
    flex: 1,
    justifyContent: "center",
    padding: spacing.gutter,
  },
  guestCard: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 24,
    alignItems: "center",
    gap: 10,
  },
  guestIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.greenSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  guestEyebrow: {
    fontSize: fontSize["label-sm"],
    fontWeight: fontWeight.bold,
    color: colors.eyebrow,
    letterSpacing: 1.4,
  },
  guestTitle: {
    fontFamily: serifFont,
    fontSize: 22,
    color: colors.dark,
    textAlign: "center",
  },
  guestDesc: {
    fontSize: fontSize["body-sm"],
    color: colors.muted,
    textAlign: "center",
    lineHeight: 19,
  },
  guestActions: {
    width: "100%",
    gap: 10,
    marginTop: 8,
  },
  primaryBtn: {
    minHeight: 46,
    backgroundColor: colors.green,
    borderRadius: borderRadius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryBtnText: {
    color: colors.white,
    fontSize: fontSize["label-lg"],
    fontWeight: fontWeight.bold,
  },
  secondaryBtn: {
    minHeight: 46,
    backgroundColor: colors.panel,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    color: colors.text,
    fontSize: fontSize["label-lg"],
    fontWeight: fontWeight.bold,
  },
  vendorGuestLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
    marginTop: 2,
  },
  vendorGuestLinkText: {
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.bold,
    color: colors.green,
  },
});
