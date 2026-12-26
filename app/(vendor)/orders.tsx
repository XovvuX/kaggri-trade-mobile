import React, { useState, useCallback, useMemo } from "react";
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
  tabularNums,
} from "@/theme";
import { EmptyState } from "@/components/EmptyState";
import { RemoteImage } from "@/components/RemoteImage";
import { vendorOrderService, formatSaleUnit } from "@/services";
import type { KaggriVendorOrder } from "@/services/api";
import { formatVND, getVendorOrderStatusText, getStatusChipColor } from "@/utils";
import { useProductImageLookup } from "@/utils/product-image-map";

const TABS = [
  { key: "ALL", label: "Tất cả" },
  { key: "AWAITING_CONFIRMATION", label: "Chờ xác nhận" },
  { key: "PAID", label: "Đã thanh toán" },
  { key: "PREPARING", label: "Đang chuẩn bị" },
  { key: "READY_TO_SHIP", label: "Sẵn sàng giao" },
  { key: "COMPLETED", label: "Hoàn tất" },
  { key: "CANCELLED", label: "Đã hủy" },
];

function matchesVendorTab(order: KaggriVendorOrder, tabKey: string): boolean {
  if (tabKey === "ALL") return true;
  if (tabKey === "PAID") {
    return order.status === "PAID" || order.status === "FINANCIAL_AUTHORIZED";
  }
  if (tabKey === "READY_TO_SHIP") {
    return order.status === "READY_TO_SHIP" || order.status === "SHIPPED";
  }
  if (tabKey === "COMPLETED") {
    return order.status === "DELIVERED" || order.status === "COMPLETED";
  }
  if (tabKey === "CANCELLED") {
    return order.status === "CANCELLED" || order.status === "REJECTED";
  }
  return order.status === tabKey;
}

export default function VendorOrdersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [tab, setTab] = useState("ALL");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [orders, setOrders] = useState<KaggriVendorOrder[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const PAGE_SIZE = 20;

  const loadOrders = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await vendorOrderService.list({ page: 1, limit: PAGE_SIZE });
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
  }, []);

  const loadMoreOrders = useCallback(async () => {
    if (loading || loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const res = await vendorOrderService.list({ page: nextPage, limit: PAGE_SIZE });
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
  }, [loading, loadingMore, hasMore, page]);

  useFocusEffect(
    useCallback(() => {
      loadOrders();
    }, [loadOrders])
  );

  const tabCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of TABS) {
      map[t.key] = orders.filter((o) => matchesVendorTab(o, t.key)).length;
    }
    return map;
  }, [orders]);

  const orderProductIds = useMemo(
    () => orders.flatMap((o) => o.items.map((it) => it.productId)),
    [orders]
  );
  const getProductImage = useProductImageLookup(orderProductIds, {
    includeVendor: true,
  });

  const filtered = orders.filter((o) => {
    const matchTab = matchesVendorTab(o, tab);
    const q = searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      o.orderNumber.toLowerCase().includes(q) ||
      o.items.some((it) => it.productNameSnapshot.toLowerCase().includes(q));
    return matchTab && matchSearch;
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle} accessibilityRole="header">
          Đơn đặt hàng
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
            onPress={() => loadOrders(true)}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel="Làm mới danh sách đơn"
          >
            <MaterialIcons name="refresh" size={20} color={colors.dark} />
          </Pressable>
        </View>
      </View>

      {searchOpen && (
        <View style={styles.searchWrap}>
          <MaterialIcons name="search" size={18} color={colors.muted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm theo mã đơn VO hoặc tên nông sản..."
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

      {/* Underline Tabs with Count Badges */}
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
            const urgent =
              (t.key === "AWAITING_CONFIRMATION" || t.key === "PAID") && !active;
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
                        urgent && styles.tabBadgeUrgent,
                      ]}
                    >
                      <Text
                        style={[
                          styles.tabBadgeText,
                          (active || urgent) && { color: colors.white },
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
          <Pressable style={styles.retryBtn} onPress={() => loadOrders()}>
            <Text style={styles.retryText}>Thử lại</Text>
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
              title="Chưa có đơn hàng"
              description="Các đơn hàng từ người mua thuộc HTX/NCC của bạn sẽ hiển thị tại đây."
              actionLabel={tab !== "ALL" ? "Xem tất cả đơn" : undefined}
              onAction={tab !== "ALL" ? () => setTab("ALL") : undefined}
            />
          }
          renderItem={({ item: order }) => {
            const firstItem = order.items[0];
            const chipColor = getStatusChipColor(order.status);

            return (
              <Pressable
                style={({ pressed }) => [
                  styles.orderCard,
                  pressed && { opacity: 0.96 },
                ]}
                onPress={() => router.push(`/vendor/order/${order.id}`)}
                accessibilityRole="button"
              >
                <View style={styles.orderTop}>
                  <Text style={styles.orderCode}>#{order.orderNumber}</Text>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: `${chipColor}20` },
                    ]}
                  >
                    <Text style={[styles.statusBadgeText, { color: chipColor }]}>
                      {getVendorOrderStatusText(order.status)}
                    </Text>
                  </View>
                </View>

                <View style={styles.orderBody}>
                  {firstItem ? (
                    <View style={styles.itemPreviewRow}>
                      <View style={styles.itemThumb}>
                        <RemoteImage
                          uri={getProductImage(firstItem.productId)}
                          preferredWidth={330}
                          style={styles.itemThumbImg}
                          resizeMode="cover"
                          fallback={<Text style={{ fontSize: 20 }}>🌿</Text>}
                        />
                      </View>
                      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                        <Text style={styles.itemName} numberOfLines={2}>
                          {firstItem.productNameSnapshot} • {firstItem.quantity}{" "}
                          {formatSaleUnit(firstItem.saleUnitSnapshot)}
                          {order.items.length > 1
                            ? ` (+${order.items.length - 1} mặt hàng khác)`
                            : ""}
                        </Text>
                        <Text style={styles.itemSub}>
                          Tiền hàng: {formatVND(order.merchandiseSubtotalVnd)} • Phí VC:{" "}
                          {formatVND(order.shippingFeeVnd)}
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <Text style={styles.itemSub}>
                      Tiền hàng: {formatVND(order.merchandiseSubtotalVnd)} • Phí VC:{" "}
                      {formatVND(order.shippingFeeVnd)}
                    </Text>
                  )}
                </View>

                <View style={styles.orderFooter}>
                  <View>
                    <Text style={styles.totalLabel}>Tổng đơn con</Text>
                    <Text style={styles.totalAmount}>
                      {formatVND(order.totalVnd)}
                    </Text>
                  </View>
                  <View style={styles.detailBtn}>
                    <Text style={styles.detailBtnText}>Xử lý đơn</Text>
                    <MaterialIcons
                      name="chevron-right"
                      size={18}
                      color={colors.primary}
                    />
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
  tabContent: { paddingHorizontal: spacing.gutter, gap: 18 },
  tabItem: {
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabItemActive: { borderBottomColor: colors.green },
  tabLabelRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  tabText: {
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.semibold,
    color: colors.muted,
  },
  tabTextActive: {
    color: colors.green,
    fontWeight: fontWeight.extrabold,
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
  tabBadgeActive: { backgroundColor: colors.green },
  tabBadgeUrgent: { backgroundColor: colors.amber },
  tabBadgeText: {
    fontSize: 10,
    fontWeight: fontWeight.bold,
    color: colors.textSecondary,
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
  retryBtn: {
    minHeight: 44,
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
    justifyContent: "center",
  },
  retryText: {
    color: colors.onPrimary,
    fontWeight: fontWeight.bold,
    fontSize: fontSize["label-lg"],
  },
  listContent: { padding: spacing.gutter, gap: 12 },
  orderCard: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 10,
  },
  orderTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  orderCode: {
    fontSize: fontSize["title-sm"],
    fontWeight: fontWeight.bold,
    color: colors.onSurface,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  statusBadgeText: { fontSize: fontSize["label-sm"], fontWeight: fontWeight.bold },
  orderBody: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.borderLight,
    paddingVertical: 8,
    gap: 4,
  },
  itemPreviewRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  itemThumb: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.md,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  itemThumbImg: {
    width: "100%",
    height: "100%",
  },
  itemName: {
    fontSize: fontSize["body-sm"],
    fontWeight: fontWeight.semibold,
    color: colors.onSurface,
  },
  itemSub: { fontSize: fontSize["label-sm"], color: colors.onSurfaceVariant, ...tabularNums },
  orderFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  totalLabel: { fontSize: fontSize["label-sm"], color: colors.onSurfaceVariant },
  totalAmount: {
    fontSize: 16,
    fontWeight: fontWeight.extrabold,
    color: colors.primary,
    ...tabularNums,
  },
  detailBtn: { flexDirection: "row", alignItems: "center", gap: 2 },
  detailBtnText: {
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.bold,
    color: colors.primary,
  },
});
