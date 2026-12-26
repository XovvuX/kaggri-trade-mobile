import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  Pressable,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import {
  colors,
  fontSize,
  fontWeight,
  spacing,
  borderRadius,
  serifFont,
  tabularNums,
} from "@/theme";
import { EmptyState } from "@/components/EmptyState";
import { RemoteImage } from "@/components/RemoteImage";
import { useAuthStore } from "@/stores/auth-store";
import { useCartStore } from "@/stores/cart-store";
import { orderService, formatSaleUnit } from "@/services";
import type { KaggriParentOrder } from "@/services/api";
import { useProductImageLookup } from "@/utils/product-image-map";
import {
  formatVND,
  formatDateTime,
  getParentOrderStatusText,
  matchesBuyerOrderTab,
  countBuyerOrdersByTab,
  type BuyerOrderTabKey,
} from "@/utils";

type OrderTabKey = BuyerOrderTabKey;

const TABS: Array<{ key: OrderTabKey; label: string }> = [
  { key: "ALL", label: "Tất cả" },
  { key: "AWAITING_PAYMENT", label: "Chờ thanh toán" },
  { key: "PENDING_SUPPLIER_CONFIRMATION", label: "Chờ xác nhận" },
  { key: "PREPARING", label: "Đang chuẩn bị" },
  { key: "SHIPPING", label: "Đang giao" },
  { key: "COMPLETED", label: "Hoàn tất" },
  { key: "CANCELLED", label: "Đã hủy" },
];

const CANCELLABLE_STATUSES = new Set([
  "AWAITING_PAYMENT",
  "PENDING_PAYMENT",
  "READY_FOR_PAYMENT",
  "AWAITING_VENDOR_CONFIRMATION",
  "PENDING_SUPPLIER_CONFIRMATION",
  "PARTIALLY_CONFIRMED",
  "CONFIRMED",
]);

function getBadgeTone(order: KaggriParentOrder): {
  bg: string;
  text: string;
  label: string;
} {
  const vendorStatuses = order.vendorOrders.map((vo) => vo.status);
  if (
    order.status === "CANCELLED" ||
    order.status === "REJECTED" ||
    order.status === "EXPIRED" ||
    order.status === "PAYMENT_EXPIRED" ||
    order.status === "CONFIRMATION_EXPIRED"
  ) {
    return {
      bg: colors.badgeRedBg,
      text: colors.danger,
      label: getParentOrderStatusText(order.status),
    };
  }
  if (
    order.status === "AWAITING_PAYMENT" ||
    order.status === "PENDING_PAYMENT" ||
    order.status === "READY_FOR_PAYMENT" ||
    order.status === "PAYMENT_PROCESSING" ||
    order.status === "AWAITING_VENDOR_CONFIRMATION" ||
    order.status === "PENDING_SUPPLIER_CONFIRMATION" ||
    order.status === "PARTIALLY_CONFIRMED"
  ) {
    return {
      bg: colors.badgeAmberBg,
      text: colors.badgeAmberText,
      label: getParentOrderStatusText(order.status),
    };
  }
  if (vendorStatuses.includes("SHIPPED")) {
    return {
      bg: "#e6f0fa",
      text: "#1d5fa7",
      label: "Đang giao hàng",
    };
  }
  if (vendorStatuses.includes("PREPARING") || vendorStatuses.includes("READY_TO_SHIP")) {
    return {
      bg: "#e6f0fa",
      text: "#1d5fa7",
      label: vendorStatuses.includes("READY_TO_SHIP")
        ? "Sẵn sàng giao"
        : "Đang chuẩn bị",
    };
  }
  if (
    order.status === "COMPLETED" ||
    (vendorStatuses.length > 0 &&
      vendorStatuses.every((s) => s === "DELIVERED" || s === "COMPLETED"))
  ) {
    return {
      bg: colors.badgeGreenBg,
      text: colors.badgeGreenText,
      label: "Hoàn tất",
    };
  }
  return {
    bg: colors.badgeGreenBg,
    text: colors.badgeGreenText,
    label: getParentOrderStatusText(order.status),
  };
}

function getContextNotice(order: KaggriParentOrder): {
  icon: React.ComponentProps<typeof MaterialIcons>["name"];
  text: string;
  color: string;
  bg: string;
} | null {
  const vendorStatuses = order.vendorOrders.map((vo) => vo.status);
  if (
    order.status === "AWAITING_PAYMENT" ||
    order.status === "PENDING_PAYMENT" ||
    order.status === "READY_FOR_PAYMENT"
  ) {
    return {
      icon: "schedule",
      text: "Vui lòng hoàn tất thanh toán để giữ đơn và báo giá",
      color: colors.badgeAmberText,
      bg: colors.badgeAmberBg,
    };
  }
  if (
    order.status === "AWAITING_VENDOR_CONFIRMATION" ||
    order.status === "PENDING_SUPPLIER_CONFIRMATION"
  ) {
    return {
      icon: "hourglass-top",
      text: "Đơn đặt trước đang chờ nhà cung cấp xác nhận sản lượng & lịch giao",
      color: colors.badgeAmberText,
      bg: colors.badgeAmberBg,
    };
  }
  if (vendorStatuses.includes("SHIPPED")) {
    return {
      icon: "local-shipping",
      text: "Đơn hàng đang trên đường vận chuyển đến kho của bạn",
      color: "#1d5fa7",
      bg: "#eef5fc",
    };
  }
  return null;
}

function getProductEmoji(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("cà chua")) return "🍅";
  if (n.includes("cải") || n.includes("xà lách") || n.includes("rau")) return "🥬";
  if (n.includes("cà rốt") || n.includes("khoai")) return "🥕";
  if (n.includes("xoài") || n.includes("cam") || n.includes("sầu riêng")) return "🥭";
  if (n.includes("gạo") || n.includes("lúa")) return "🌾";
  if (n.includes("cà phê") || n.includes("tiêu")) return "🫘";
  return "🌿";
}

export default function BuyerOrdersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tab?: string }>();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const cartCount = useCartStore((s) => s.totalQty());

  const [tab, setTab] = useState<OrderTabKey>("ALL");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [orders, setOrders] = useState<KaggriParentOrder[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (params.tab && TABS.some((t) => t.key === params.tab)) {
      setTab(params.tab as OrderTabKey);
    }
  }, [params.tab]);

  const PAGE_SIZE = 20;

  const loadOrders = useCallback(
    async (isRefresh = false) => {
      if (!isAuthenticated) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await orderService.listBuyerOrders({ page: 1, limit: PAGE_SIZE });
        const nextItems = res.items || [];
        setOrders(nextItems);
        setPage(1);
        setHasMore(nextItems.length >= PAGE_SIZE && nextItems.length < (res.total ?? nextItems.length + 1));
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Không thể tải danh sách đơn hàng."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAuthenticated]
  );

  const loadMoreOrders = useCallback(async () => {
    if (!isAuthenticated || loading || loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const res = await orderService.listBuyerOrders({ page: nextPage, limit: PAGE_SIZE });
      const batch = res.items || [];
      setOrders((prev) => {
        const seen = new Set(prev.map((o) => o.id));
        const merged = [...prev, ...batch.filter((o) => !seen.has(o.id))];
        setHasMore(batch.length >= PAGE_SIZE && merged.length < (res.total ?? merged.length + 1));
        return merged;
      });
      setPage(nextPage);
    } catch {
      // Keep current list on transient load-more error
    } finally {
      setLoadingMore(false);
    }
  }, [isAuthenticated, loading, loadingMore, hasMore, page]);

  useFocusEffect(
    useCallback(() => {
      loadOrders();
    }, [loadOrders])
  );

  const tabCounts = useMemo(() => countBuyerOrdersByTab(orders), [orders]);
  const orderProductIds = useMemo(
    () =>
      orders.flatMap((o) =>
        o.vendorOrders.flatMap((vo) => vo.items.map((it) => it.productId))
      ),
    [orders]
  );
  const getProductImage = useProductImageLookup(orderProductIds);

  const handleCancelOrder = (order: KaggriParentOrder) => {
    Alert.alert("Hủy đơn hàng", `Bạn có chắc muốn hủy đơn #${order.orderNumber}?`, [
      { text: "Không", style: "cancel" },
      {
        text: "Xác nhận hủy",
        style: "destructive",
        onPress: async () => {
          try {
            await orderService.cancelBuyerOrder(
              order.id,
              "Người mua hủy trên ứng dụng"
            );
            await loadOrders();
          } catch (err) {
            Alert.alert(
              "Không thể hủy đơn",
              err instanceof Error ? err.message : "Vui lòng thử lại."
            );
          }
        },
      },
    ]);
  };

  if (!isAuthenticated) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Đơn mua của tôi</Text>
        </View>
        <View style={styles.guestWrap}>
          <EmptyState
            emoji="📋"
            title="Theo dõi đơn đặt hàng"
            description="Đăng nhập tài khoản Người mua để xem danh sách đơn hàng, thanh toán và tiến độ giao nhận."
          />
          <Pressable
            onPress={() => router.push("/auth/login?role=buyer&redirect=/(buyer)/orders")}
            style={styles.loginBtn}
          >
            <Text style={styles.loginBtnText}>Đăng nhập ngay</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const filtered = orders.filter((o) => {
    const matchTab = matchesBuyerOrderTab(o, tab);
    const q = searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      o.orderNumber.toLowerCase().includes(q) ||
      o.vendorOrders.some(
        (vo) =>
          vo.vendorDisplayName.toLowerCase().includes(q) ||
          vo.items.some((it) => it.productNameSnapshot.toLowerCase().includes(q))
      );
    return matchTab && matchSearch;
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Compact E-commerce App Bar */}
      <View style={styles.header}>
        <Text style={styles.headerTitle} accessibilityRole="header">
          Đơn mua của tôi
        </Text>
        <View style={styles.headerActions}>
          <Pressable
            style={styles.headerIconBtn}
            onPress={() => setSearchOpen((prev) => !prev)}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel="Tìm kiếm đơn hàng"
          >
            <MaterialIcons
              name={searchOpen ? "close" : "search"}
              size={21}
              color={colors.dark}
            />
          </Pressable>
          <Pressable
            style={styles.headerIconBtn}
            onPress={() => router.push("/buyer/cart")}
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
      </View>

      {/* Collapsible Search Bar */}
      {searchOpen && (
        <View style={styles.searchWrap}>
          <MaterialIcons name="search" size={18} color={colors.muted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm theo mã đơn, HTX hoặc nông sản..."
            placeholderTextColor={colors.muted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            autoFocus
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery("")} hitSlop={6}>
              <MaterialIcons name="close" size={16} color={colors.muted} />
            </Pressable>
          )}
        </View>
      )}

      {/* Shopee-style Underline Tabs */}
      <View style={styles.tabBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabContent}
        >
          {TABS.map((t) => {
            const active = tab === t.key;
            const count = tabCounts[t.key] ?? 0;
            const badgeText = count > 99 ? "99+" : String(count);
            return (
              <Pressable
                key={t.key}
                style={[styles.tabItem, active && styles.tabItemActive]}
                onPress={() => setTab(t.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <View style={styles.tabLabelRow}>
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>
                    {t.label}
                  </Text>
                  {count > 0 && (
                    <View
                      style={[
                        styles.tabBadge,
                        active && styles.tabBadgeActive,
                        t.key === "AWAITING_PAYMENT" && !active && styles.tabBadgeUrgent,
                      ]}
                    >
                      <Text
                        style={[
                          styles.tabBadgeText,
                          active && styles.tabBadgeTextActive,
                          t.key === "AWAITING_PAYMENT" && !active && { color: colors.white },
                        ]}
                      >
                        {badgeText}
                      </Text>
                    </View>
                  )}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading && orders.length === 0 ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : error && orders.length === 0 ? (
        <View style={styles.centerBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.loginBtn} onPress={() => loadOrders()}>
            <Text style={styles.loginBtnText}>Thử lại</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + 90 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadOrders(true)}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          onEndReached={loadMoreOrders}
          onEndReachedThreshold={0.4}
          ListFooterComponent={
            loadingMore ? (
              <View style={{ paddingVertical: 14, alignItems: "center" }}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <EmptyState
              emoji="📦"
              title="Chưa có đơn hàng nào"
              description={
                tab === "ALL"
                  ? "Các đơn hàng bạn đặt trên Kaggri sẽ hiển thị tại đây."
                  : "Không có đơn hàng nào ở trạng thái này."
              }
              actionLabel={tab !== "ALL" ? "Xem tất cả đơn" : undefined}
              onAction={tab !== "ALL" ? () => setTab("ALL") : undefined}
            />
          }
          renderItem={({ item: order }) => {
            const firstVendor = order.vendorOrders[0];
            const firstItem = firstVendor?.items[0];
            const itemCount = order.vendorOrders.reduce(
              (s, vo) => s + vo.items.length,
              0
            );
            const badge = getBadgeTone(order);
            const notice = getContextNotice(order);
            const canPay =
              order.status === "AWAITING_PAYMENT" ||
              order.status === "PENDING_PAYMENT" ||
              order.status === "READY_FOR_PAYMENT";
            const canCancel = CANCELLABLE_STATUSES.has(order.status);
            const isCompleted =
              order.status === "COMPLETED" ||
              (order.vendorOrders.length > 0 &&
                order.vendorOrders.every(
                  (vo) => vo.status === "DELIVERED" || vo.status === "COMPLETED"
                ));

            return (
              <Pressable
                style={({ pressed }) => [
                  styles.orderCard,
                  pressed && { opacity: 0.96 },
                ]}
                onPress={() => router.push(`/buyer/order/${order.id}`)}
                accessibilityRole="button"
              >
                {/* Shop Header + Order Status */}
                <View style={styles.cardTopRow}>
                  <View style={styles.vendorRow}>
                    <MaterialIcons name="storefront" size={16} color={colors.dark} />
                    <Text style={styles.vendorTitle} numberOfLines={1}>
                      {firstVendor?.vendorDisplayName || "Nhà cung cấp Kaggri"}
                      {order.vendorOrders.length > 1
                        ? ` (+${order.vendorOrders.length - 1})`
                        : ""}
                    </Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                      {badge.label}
                    </Text>
                  </View>
                </View>

                <View style={styles.orderMetaRow}>
                  <View
                    style={[
                      styles.typeTag,
                      order.checkoutType === "PREORDER" && styles.typeTagPreorder,
                    ]}
                  >
                    <Text
                      style={[
                        styles.typeTagText,
                        order.checkoutType === "PREORDER" &&
                          styles.typeTagTextPreorder,
                      ]}
                    >
                      {order.checkoutType === "PREORDER" ? "Đặt trước" : "Giao ngay"}
                    </Text>
                  </View>
                  <Text style={styles.orderCode}>
                    #{order.orderNumber} · {formatDateTime(order.createdAt)}
                  </Text>
                </View>

                {/* Product Item Preview */}
                {firstItem ? (
                  <View style={styles.productBox}>
                    <View style={styles.productThumb}>
                      <RemoteImage
                        uri={getProductImage(firstItem.productId)}
                        preferredWidth={330}
                        style={styles.productThumbImg}
                        resizeMode="cover"
                        fallback={
                          <Text style={{ fontSize: 22 }}>
                            {getProductEmoji(firstItem.productNameSnapshot)}
                          </Text>
                        }
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                      <Text style={styles.productName} numberOfLines={2}>
                        {firstItem.productNameSnapshot}
                      </Text>
                      <View style={styles.productQtyPrice}>
                        <Text style={styles.productQty}>
                          SL: {firstItem.quantity}{" "}
                          {formatSaleUnit(firstItem.saleUnitSnapshot)}
                        </Text>
                        <Text style={styles.productUnitPrice}>
                          {formatVND(firstItem.unitPriceVnd)}/
                          {formatSaleUnit(firstItem.saleUnitSnapshot)}
                        </Text>
                      </View>
                      {itemCount > 1 && (
                        <Text style={styles.moreItemsText}>
                          + Xem thêm {itemCount - 1} mặt hàng khác
                        </Text>
                      )}
                    </View>
                  </View>
                ) : null}

                {/* Contextual Reminder */}
                {notice && (
                  <View
                    style={[styles.contextStrip, { backgroundColor: notice.bg }]}
                  >
                    <MaterialIcons
                      name={notice.icon}
                      size={14}
                      color={notice.color}
                    />
                    <Text style={[styles.contextText, { color: notice.color }]}>
                      {notice.text}
                    </Text>
                  </View>
                )}

                {/* Total & Contextual Actions */}
                <View style={styles.cardFooter}>
                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>
                      Tổng ({itemCount} mặt hàng):
                    </Text>
                    <Text style={styles.totalAmount}>
                      {formatVND(order.totalVnd)}
                    </Text>
                  </View>

                  <View style={styles.footerActions}>
                    {canCancel ? (
                      <Pressable
                        style={styles.outlineActionBtn}
                        onPress={() => handleCancelOrder(order)}
                      >
                        <Text style={styles.outlineActionText}>Hủy đơn</Text>
                      </Pressable>
                    ) : isCompleted ? (
                      <Pressable
                        style={styles.outlineActionBtn}
                        onPress={() =>
                          Alert.alert(
                            "Hỗ trợ đơn hàng",
                            `Nếu cần phản ánh chất lượng hoặc đối soát cho đơn #${order.orderNumber}, vui lòng liên hệ bộ phận hỗ trợ Kaggri qua tổng đài 1900 6868 hoặc email hotro@kaggri.vn kèm mã đơn hàng.`
                          )
                        }
                      >
                        <Text style={styles.outlineActionText}>Hỗ trợ</Text>
                      </Pressable>
                    ) : null}

                    {canPay ? (
                      <Pressable
                        style={styles.primaryActionBtn}
                        onPress={() =>
                          router.push(`/buyer/payment?orderId=${order.id}`)
                        }
                      >
                        <Text style={styles.primaryActionText}>Thanh toán ngay</Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        style={styles.outlinePrimaryBtn}
                        onPress={() => router.push(`/buyer/order/${order.id}`)}
                      >
                        <Text style={styles.outlinePrimaryText}>Xem chi tiết</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.gutter,
    paddingVertical: 11,
    backgroundColor: colors.panel,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  headerTitle: {
    fontFamily: serifFont,
    fontSize: 20,
    color: colors.dark,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerIconBtn: {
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
  guestWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
    gap: 16,
  },
  loginBtn: {
    minHeight: 44,
    backgroundColor: colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: borderRadius.md,
    justifyContent: "center",
  },
  loginBtnText: {
    color: colors.onPrimary,
    fontWeight: fontWeight.bold,
    fontSize: fontSize["label-lg"],
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.panel,
    paddingHorizontal: spacing.gutter,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    minHeight: 40,
    backgroundColor: colors.bg,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    paddingHorizontal: 12,
    fontSize: fontSize["body-md"],
    color: colors.onSurface,
  },
  tabBarWrap: {
    backgroundColor: colors.panel,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  tabContent: {
    paddingHorizontal: spacing.gutter,
    gap: 18,
  },
  tabItem: {
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabItemActive: {
    borderBottomColor: colors.green,
  },
  tabText: {
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.semibold,
    color: colors.muted,
  },
  tabTextActive: {
    color: colors.green,
    fontWeight: fontWeight.extrabold,
  },
  tabLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  tabBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.surfaceContainer,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  tabBadgeActive: {
    backgroundColor: colors.green,
  },
  tabBadgeUrgent: {
    backgroundColor: colors.danger,
  },
  tabBadgeText: {
    fontSize: 10,
    fontWeight: fontWeight.bold,
    color: colors.textSecondary,
  },
  tabBadgeTextActive: {
    color: colors.white,
  },
  centerBox: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
    gap: 12,
  },
  errorText: {
    fontSize: fontSize["body-sm"],
    color: colors.error,
    textAlign: "center",
  },
  listContent: {
    padding: spacing.gutter,
    gap: 12,
  },
  orderCard: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 10,
  },
  cardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  vendorRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minWidth: 0,
  },
  vendorTitle: {
    flex: 1,
    fontSize: fontSize["title-sm"],
    fontWeight: fontWeight.extrabold,
    color: colors.dark,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  statusBadgeText: {
    fontSize: fontSize["label-sm"],
    fontWeight: fontWeight.bold,
  },
  orderMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  typeTag: {
    backgroundColor: colors.greenSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: borderRadius.xs,
  },
  typeTagPreorder: {
    backgroundColor: colors.badgeAmberBg,
  },
  typeTagText: {
    fontSize: fontSize["label-sm"],
    fontWeight: fontWeight.bold,
    color: colors.green,
  },
  typeTagTextPreorder: {
    color: colors.badgeAmberText,
  },
  orderCode: {
    flex: 1,
    fontSize: fontSize["label-sm"],
    color: colors.muted,
  },
  productBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.bg,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: 10,
  },
  productThumb: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.md,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  productThumbImg: {
    width: "100%",
    height: "100%",
  },
  productName: {
    fontSize: fontSize["body-sm"],
    fontWeight: fontWeight.bold,
    color: colors.dark,
    lineHeight: 18,
  },
  productQtyPrice: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  productQty: {
    fontSize: fontSize["label-sm"],
    color: colors.muted,
  },
  productUnitPrice: {
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.semibold,
    color: colors.text,
    ...tabularNums,
  },
  moreItemsText: {
    fontSize: fontSize["label-sm"],
    color: colors.green,
    fontWeight: fontWeight.semibold,
  },
  contextStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: borderRadius.sm,
  },
  contextText: {
    flex: 1,
    fontSize: fontSize["label-sm"],
    fontWeight: fontWeight.semibold,
  },
  cardFooter: {
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    paddingTop: 10,
    gap: 10,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  totalLabel: {
    fontSize: fontSize["body-sm"],
    color: colors.muted,
  },
  totalAmount: {
    fontSize: 16,
    fontWeight: fontWeight.extrabold,
    color: colors.green,
    ...tabularNums,
  },
  footerActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
  },
  primaryActionBtn: {
    minHeight: 38,
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    borderRadius: borderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryActionText: {
    color: colors.onPrimary,
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.bold,
  },
  outlinePrimaryBtn: {
    minHeight: 38,
    borderWidth: 1,
    borderColor: colors.green,
    backgroundColor: colors.greenSoft,
    paddingHorizontal: 14,
    borderRadius: borderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  outlinePrimaryText: {
    color: colors.green,
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.bold,
  },
  outlineActionBtn: {
    minHeight: 38,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    paddingHorizontal: 14,
    borderRadius: borderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  outlineActionText: {
    color: colors.onSurface,
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.semibold,
  },
});
