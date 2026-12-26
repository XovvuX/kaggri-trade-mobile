import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  RefreshControl,
  FlatList,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import { colors, fontSize, fontWeight, spacing, borderRadius, serifFont } from "@/theme";
import { KaggriBrand } from "@/components/Header";
import { RemoteImage } from "@/components/RemoteImage";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/EmptyState";
import { vendorProductService, formatSaleUnit } from "@/services";
import {
  resolveProductImageUrl,
  type KaggriVendorProduct,
} from "@/services/api";

type VendorProductItem = {
  id: string;
  sku: string;
  name: string;
  category: string;
  unitPriceVnd: number;
  saleUnit: string;
  onHandQuantity: number;
  reservedQuantity: number;
  reviewStatus: string;
  visibilityStatus: string;
  emoji: string;
  imageUrl?: string;
};

function mapKaggriVendorProductToItem(p: KaggriVendorProduct): VendorProductItem {
  const rev = p.revisions?.[0] || p.publishedRevision;
  const name = rev?.name || p.sku;
  const category = rev?.category?.name || "Nông sản";
  const text = `${name} ${category}`.toLowerCase();
  const emoji = text.includes("cà chua")
    ? "🍅"
    : text.includes("cải") || text.includes("xà lách") || text.includes("rau")
    ? "🥬"
    : text.includes("cà rốt") || text.includes("khoai")
    ? "🥕"
    : text.includes("xoài") || text.includes("cam") || text.includes("sầu riêng")
    ? "🥭"
    : "🌿";
  const mainImg = rev?.images?.find((i) => i.isMain) || rev?.images?.[0];
  return {
    id: p.id,
    sku: p.sku,
    name,
    category,
    unitPriceVnd: Number(rev?.unitPriceVnd || 0),
    saleUnit: formatSaleUnit(rev?.saleUnit),
    onHandQuantity: Number(p.inventory?.onHandQuantity ?? 0),
    reservedQuantity: Number(p.inventory?.reservedQuantity ?? 0),
    reviewStatus: rev?.status || "DRAFT",
    visibilityStatus: p.visibility || "HIDDEN",
    emoji,
    imageUrl: resolveProductImageUrl(p.id, mainImg),
  };
}

type ProductStatusTab =
  | "ALL"
  | "APPROVED"
  | "PENDING_REVIEW"
  | "DRAFT"
  | "ACTIVE"
  | "HIDDEN";

const PRODUCT_TABS: Array<{ key: ProductStatusTab; label: string }> = [
  { key: "ALL", label: "Tất cả" },
  { key: "APPROVED", label: "Đã duyệt" },
  { key: "PENDING_REVIEW", label: "Chờ duyệt" },
  { key: "DRAFT", label: "Bản nháp" },
  { key: "ACTIVE", label: "Đang hiển thị" },
  { key: "HIDDEN", label: "Đang ẩn" },
];

export default function VendorProductsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState("");
  const [statusTab, setStatusTab] = useState<ProductStatusTab>("ALL");
  const [items, setItems] = useState<VendorProductItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const PAGE_SIZE = 20;

  const getApiFilterParams = useCallback(() => {
    const reviewStatus =
      statusTab === "APPROVED" ||
      statusTab === "PENDING_REVIEW" ||
      statusTab === "DRAFT"
        ? statusTab
        : undefined;
    const visibility =
      statusTab === "ACTIVE" || statusTab === "HIDDEN" ? statusTab : undefined;
    return {
      search: search.trim() || undefined,
      reviewStatus,
      visibility,
    };
  }, [search, statusTab]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await vendorProductService.list({
        page: 1,
        limit: PAGE_SIZE,
        ...getApiFilterParams(),
      });
      const mapped = (res.items || []).map(mapKaggriVendorProductToItem);
      const total = res.pagination?.total ?? mapped.length;
      setItems(mapped);
      setTotalCount(total);
      setPage(1);
      setHasMore(mapped.length >= PAGE_SIZE && mapped.length < total);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Không thể tải danh sách sản phẩm của nhà cung cấp."
      );
      setHasMore(false);
    } finally {
      setLoading(false);
    }
  }, [getApiFilterParams]);

  const loadMoreProducts = useCallback(async () => {
    if (loading || loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const res = await vendorProductService.list({
        page: nextPage,
        limit: PAGE_SIZE,
        ...getApiFilterParams(),
      });
      const batch = (res.items || []).map(mapKaggriVendorProductToItem);
      const total = res.pagination?.total ?? 0;
      setItems((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const merged = [...prev, ...batch.filter((p) => !seen.has(p.id))];
        setHasMore(
          batch.length >= PAGE_SIZE && merged.length < (total || merged.length + 1)
        );
        return merged;
      });
      setPage(nextPage);
    } catch {
      // Keep current list on transient load-more error
    } finally {
      setLoadingMore(false);
    }
  }, [loading, loadingMore, hasMore, page, getApiFilterParams]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadProducts();
    } finally {
      setRefreshing(false);
    }
  }, [loadProducts]);

  const filtered = items;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Workspace Header matching Kaggri-Trade */}
      <View style={styles.topHeader}>
        <KaggriBrand compact />
        <Pressable
          onPress={() => router.push("/vendor/product-edit")}
          style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.9 }]}
        >
          <MaterialIcons name="add" size={16} color={colors.white} />
          <Text style={styles.primaryBtnText}>Thêm sản phẩm</Text>
        </Pressable>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 110 }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.green}
            colors={[colors.green]}
          />
        }
        onEndReached={loadMoreProducts}
        onEndReachedThreshold={0.4}
        ListFooterComponent={
          loadingMore ? (
            <View style={{ paddingVertical: 14, alignItems: "center" }}>
              <ActivityIndicator size="small" color={colors.green} />
            </View>
          ) : undefined
        }
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            {/* Title matching ProductList in Kaggri-Trade/fe/src/products.tsx */}
            <View style={styles.titleBlock}>
              <Text style={styles.eyebrow}>QUẢN LÝ GIAN HÀNG</Text>
              <Text style={styles.h1}>Sản phẩm của tôi</Text>
              <Text style={styles.subtitle}>
                Quản lý thông tin nông sản, trạng thái xét duyệt, hiển thị và tồn kho.
              </Text>
            </View>

            {/* Toolbar matching .toolbar in Kaggri-Trade */}
            <View style={styles.toolbar}>
              <View style={styles.searchField}>
                <MaterialIcons name="search" size={16} color="#8a9387" />
                <TextInput
                  placeholder="Tìm theo tên hoặc mã sản phẩm..."
                  placeholderTextColor="#9aa297"
                  value={search}
                  onChangeText={setSearch}
                  style={styles.searchInput}
                />
                {search.length > 0 && (
                  <Pressable onPress={() => setSearch("")} hitSlop={6}>
                    <MaterialIcons name="close" size={15} color={colors.muted} />
                  </Pressable>
                )}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
              >
                {PRODUCT_TABS.map((t) => {
                  const active = statusTab === t.key;
                  return (
                    <Pressable
                      key={t.key}
                      onPress={() => setStatusTab(t.key)}
                      style={[
                        styles.filterSelect,
                        active && {
                          borderColor: colors.green,
                          backgroundColor: colors.greenSoft,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterSelectValue,
                          { flex: 0 },
                          active && { color: colors.green },
                        ]}
                      >
                        {t.label}
                        {active && !loading ? ` (${totalCount})` : ""}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={{ paddingVertical: 36, alignItems: "center" }}>
              <ActivityIndicator size="large" color={colors.green} />
            </View>
          ) : errorMsg ? (
            <EmptyState
              title="Không thể tải sản phẩm"
              description={errorMsg}
              actionLabel="Thử lại"
              onAction={loadProducts}
            />
          ) : (
            <EmptyState
              title="Chưa có sản phẩm nào"
              description="Hãy thêm nông sản đầu tiên để giới thiệu mùa vụ và nguồn hàng của bạn trên Kaggri."
              actionLabel="Thêm sản phẩm"
              onAction={() => router.push("/vendor/product-edit")}
            />
          )
        }
        renderItem={({ item: p }) => (
          <Pressable
            onPress={() => router.push(`/vendor/product-edit?id=${p.id}` as any)}
            style={({ pressed }) => [
              styles.productCard,
              pressed && { backgroundColor: colors.bg },
            ]}
          >
            <View style={styles.productRowTop}>
              <View style={styles.emojiThumb}>
                <RemoteImage
                  uri={p.imageUrl}
                  preferredWidth={330}
                  style={{ width: "100%", height: "100%", borderRadius: borderRadius.md }}
                  resizeMode="cover"
                  fallback={<Text style={{ fontSize: 22 }}>{p.emoji}</Text>}
                />
              </View>

                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.productName} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={styles.productMeta}>
                    {p.sku} · {p.category}
                  </Text>
                </View>

                <View style={{ alignItems: "flex-end" }}>
                  <Text style={styles.priceText}>
                    {p.unitPriceVnd.toLocaleString("vi-VN")} ₫
                  </Text>
                  <Text style={styles.unitText}>/ {p.saleUnit}</Text>
                </View>
              </View>

              <View style={styles.stockAndStatusRow}>
                <View style={styles.stockBox}>
                  <Text style={styles.stockLabel}>Tồn thực tế / Giữ chỗ</Text>
                  <Text style={styles.stockValue}>
                    {p.onHandQuantity.toLocaleString("vi-VN")} {p.saleUnit}{" "}
                    <Text style={styles.stockSub}>
                      (Giữ chỗ {p.reservedQuantity} {p.saleUnit})
                    </Text>
                  </Text>
                </View>

                <View style={styles.badgesGroup}>
                  <StatusBadge status={p.reviewStatus} />
                  <StatusBadge status={p.visibilityStatus} />
                </View>
              </View>

              <View style={styles.rowActions}>
                <Pressable
                  onPress={() => router.push(`/vendor/inventory?id=${p.id}` as any)}
                  style={styles.secondaryActionBtn}
                >
                  <MaterialIcons name="inventory" size={14} color={colors.text} />
                  <Text style={styles.secondaryActionText}>Tồn kho & đặt trước</Text>
                </Pressable>
                <Pressable
                  onPress={() => router.push(`/vendor/product-edit?id=${p.id}` as any)}
                  style={styles.manageActionBtn}
                >
                  <Text style={styles.manageActionText}>Quản lý →</Text>
                </Pressable>
              </View>
            </Pressable>
        )}
      />

      {/* Extended FAB in Thumb Zone */}
      <Pressable
        onPress={() => router.push("/vendor/product-edit")}
        accessibilityRole="button"
        accessibilityLabel="Đăng bán sản phẩm mới"
        style={({ pressed }) => [
          styles.fab,
          { bottom: Math.max(insets.bottom + 16, 20) },
          pressed && { opacity: 0.9 },
        ]}
      >
        <MaterialIcons name="add" size={20} color={colors.white} />
        <Text style={styles.fabText}>Đăng bán</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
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
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.green,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: borderRadius.md,
  },
  primaryBtnText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: fontWeight.bold,
  },
  scrollContent: {
    padding: spacing.gutter,
    gap: 14,
  },
  titleBlock: {
    gap: 4,
  },
  eyebrow: {
    fontSize: 9.5,
    fontWeight: fontWeight.bold,
    color: colors.eyebrow,
    letterSpacing: 1.4,
  },
  h1: {
    fontFamily: serifFont,
    fontSize: 25,
    color: colors.dark,
  },
  subtitle: {
    fontSize: 12,
    color: colors.muted,
    lineHeight: 18,
  },
  toolbar: {
    backgroundColor: colors.filterBox,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.filterBorder,
    padding: 12,
    gap: 8,
  },
  searchField: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: borderRadius.md,
    paddingHorizontal: 10,
    height: 38,
    gap: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 12,
    color: colors.text,
    paddingVertical: 0,
  },
  filterRow: {
    flexDirection: "row",
    gap: 8,
  },
  filterSelect: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: borderRadius.md,
    paddingHorizontal: 10,
    height: 36,
    gap: 4,
  },
  filterSelectLabel: {
    fontSize: 11,
    color: colors.muted,
  },
  filterSelectValue: {
    flex: 1,
    fontSize: 11,
    fontWeight: fontWeight.bold,
    color: colors.dark,
  },
  listPanel: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
  },
  productRow: {
    padding: 14,
    gap: 10,
  },
  productCard: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 10,
  },
  productRowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  productRowTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  emojiThumb: {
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
  productName: {
    fontSize: 14,
    fontWeight: fontWeight.extrabold,
    color: colors.dark,
  },
  productMeta: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 2,
  },
  priceText: {
    fontSize: 14,
    fontWeight: fontWeight.extrabold,
    color: colors.greenAccent,
  },
  unitText: {
    fontSize: 10,
    color: colors.muted,
  },
  stockAndStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.bg,
    borderRadius: borderRadius.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "#edf0e9",
  },
  stockBox: {
    flex: 1,
  },
  stockLabel: {
    fontSize: 10,
    color: colors.muted,
  },
  stockValue: {
    fontSize: 12,
    fontWeight: fontWeight.bold,
    color: colors.dark,
    marginTop: 1,
  },
  stockSub: {
    fontWeight: fontWeight.normal,
    color: colors.muted,
  },
  badgesGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  rowActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 2,
  },
  secondaryActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: "#d8ded3",
    backgroundColor: colors.panel,
  },
  secondaryActionText: {
    fontSize: 11,
    fontWeight: fontWeight.bold,
    color: colors.text,
  },
  manageActionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  manageActionText: {
    fontSize: 12,
    fontWeight: fontWeight.extrabold,
    color: colors.green,
  },
  fab: {
    position: "absolute",
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 48,
    paddingHorizontal: 18,
    borderRadius: borderRadius.full,
    backgroundColor: colors.green,
    elevation: 4,
    shadowColor: "#173d2c",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
  },
  fabText: {
    fontSize: 14,
    fontWeight: fontWeight.bold,
    color: colors.white,
  },
});
