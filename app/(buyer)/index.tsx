import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
  Modal,
  RefreshControl,
  FlatList,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import { colors, fontSize, fontWeight, spacing, borderRadius, serifFont } from "@/theme";
import { KaggriBrand } from "@/components/Header";
import { CategoryChip } from "@/components/CategoryChip";
import { ProductCard } from "@/components/ProductCard";
import { EmptyState } from "@/components/EmptyState";
import { productService, vendorService } from "@/services";
import { type KaggriCategory } from "@/services/api";
import { useCartStore } from "@/stores/cart-store";
import { useAuthStore } from "@/stores/auth-store";
import type { Product, Vendor } from "@/types";

type CategoryFilter = string;

const FALLBACK_CATEGORIES: Array<{ key: string; label: string }> = [
  { key: "all", label: "Tất cả nông sản" },
  { key: "fruit", label: "Trái cây" },
  { key: "vegetable", label: "Rau củ" },
  { key: "grain", label: "Gạo - Ngũ cốc" },
  { key: "herb", label: "Nông sản khô" },
  { key: "other", label: "Đặc sản vùng" },
];

const SORT_OPTIONS: Array<{ key: "newest" | "priceAsc" | "priceDesc"; label: string }> = [
  { key: "newest", label: "Mới nhất" },
  { key: "priceAsc", label: "Giá tăng dần" },
  { key: "priceDesc", label: "Giá giảm dần" },
];

function inferCategory(p: Product): string {
  if (p.categoryName) return p.categoryName;
  const n = p.name.toLowerCase();
  if (n.includes("gạo") || n.includes("lúa")) return "grain";
  if (n.includes("xoài") || n.includes("sầu riêng") || n.includes("cam") || n.includes("bưởi")) return "fruit";
  if (n.includes("cà chua") || n.includes("xà lách") || n.includes("cà rốt") || n.includes("bắp cải") || n.includes("rau")) return "vegetable";
  if (n.includes("tiêu") || n.includes("cà phê") || n.includes("điều")) return "herb";
  return "other";
}

export default function BuyerHomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<any>(null);
  const catalogYRef = useRef<number>(420);

  // Filter state matching Kaggri-Trade Catalog
  const [categories, setCategories] = useState<Array<{ key: string; label: string }>>(FALLBACK_CATEGORIES);
  const [isApiCategories, setIsApiCategories] = useState(false);
  const [selectedCat, setSelectedCat] = useState<CategoryFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [provinceFilter, setProvinceFilter] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState<"ALL" | "IN_STOCK" | "PREORDER_AVAILABLE" | "OUT_OF_STOCK">("ALL");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "priceAsc" | "priceDesc">("newest");

  const [products, setProducts] = useState<Product[]>([]);
  const [totalProducts, setTotalProducts] = useState<number>(0);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterModalOpen, setFilterModalOpen] = useState(false);

  const PAGE_SIZE = 20;

  const cartItemCount = useCartStore((s) => s.totalQty());
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  useEffect(() => {
    productService.listCategories().then((res) => {
      if (res.isFromApi && res.items.length > 0) {
        setIsApiCategories(true);
        setCategories([
          { key: "all", label: "Tất cả nông sản" },
          ...res.items.map((c: KaggriCategory) => ({ key: c.id, label: c.name })),
        ]);
      }
    });
  }, []);

  const buildCatalogQuery = useCallback(
    (targetPage: number) => {
      const min = Number(minPrice.replace(/\D/g, ""));
      const max = Number(maxPrice.replace(/\D/g, ""));
      return {
        page: targetPage,
        limit: PAGE_SIZE,
        categoryId: isApiCategories && selectedCat !== "all" ? selectedCat : undefined,
        search: searchQuery.trim() || undefined,
        province: provinceFilter.trim() || undefined,
        availability: availabilityFilter !== "ALL" ? availabilityFilter : undefined,
        minPrice: min > 0 ? min : undefined,
        maxPrice: max > 0 ? max : undefined,
        sort: sortBy,
      };
    },
    [
      isApiCategories,
      selectedCat,
      searchQuery,
      provinceFilter,
      availabilityFilter,
      minPrice,
      maxPrice,
      sortBy,
    ]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [catalogRes, vends] = await Promise.all([
        productService.searchCatalog(buildCatalogQuery(1)),
        vendorService.list(),
      ]);
      setVendors(vends);

      if (catalogRes.isFromApi) {
        setProducts(catalogRes.items);
        setTotalProducts(catalogRes.total);
        setPage(1);
        setHasMore(
          catalogRes.page < catalogRes.pages &&
            catalogRes.items.length < catalogRes.total
        );
      } else {
        const vendorMap = new Map(vends.map((v) => [v.id, v]));
        const filtered = catalogRes.items.filter((p) => {
          const cat = inferCategory(p);
          if (!isApiCategories && selectedCat !== "all" && cat !== selectedCat) return false;
          const loc = p.originProvince || vendorMap.get(p.vendorId)?.location || "Lâm Đồng";
          if (
            provinceFilter.trim() &&
            !loc.toLowerCase().includes(provinceFilter.trim().toLowerCase())
          ) {
            return false;
          }
          return true;
        });
        setProducts(filtered);
        setTotalProducts(filtered.length);
        setPage(1);
        setHasMore(false);
      }
    } finally {
      setLoading(false);
    }
  }, [buildCatalogQuery, isApiCategories, selectedCat, provinceFilter]);

  const loadMoreProducts = useCallback(async () => {
    if (loading || loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const catalogRes = await productService.searchCatalog(
        buildCatalogQuery(nextPage)
      );
      if (!catalogRes.isFromApi) {
        setHasMore(false);
        return;
      }
      setProducts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const merged = [
          ...prev,
          ...catalogRes.items.filter((p) => !seen.has(p.id)),
        ];
        setHasMore(
          nextPage < catalogRes.pages && merged.length < catalogRes.total
        );
        return merged;
      });
      setTotalProducts(catalogRes.total);
      setPage(nextPage);
    } catch {
      // Keep current list on transient load-more error
    } finally {
      setLoadingMore(false);
    }
  }, [loading, loadingMore, hasMore, page, buildCatalogQuery]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetFilters = () => {
    setSelectedCat("all");
    setSearchQuery("");
    setProvinceFilter("");
    setAvailabilityFilter("ALL");
    setMinPrice("");
    setMaxPrice("");
    setSortBy("newest");
  };

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadData();
    } finally {
      setRefreshing(false);
    }
  }, [loadData]);

  const activeFilterCount =
    (provinceFilter.trim() ? 1 : 0) +
    (availabilityFilter !== "ALL" ? 1 : 0) +
    (minPrice.trim() ? 1 : 0) +
    (maxPrice.trim() ? 1 : 0);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Site Header matching .site-header in Kaggri-Trade */}
      <View style={styles.siteHeader}>
        <KaggriBrand compact />

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push("/buyer/cart")}
            style={styles.cartBtn}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel={
              cartItemCount > 0 ? `Giỏ hàng, ${cartItemCount} sản phẩm` : "Giỏ hàng"
            }
          >
            <MaterialIcons name="shopping-bag" size={20} color={colors.dark} />
            {cartItemCount > 0 && (
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeText}>{cartItemCount}</Text>
              </View>
            )}
          </Pressable>

          {isAuthenticated && user ? (
            <Pressable
              onPress={() => router.push("/(buyer)/profile")}
              style={styles.userChip}
            >
              <View style={styles.userAvatar}>
                <Text style={styles.userAvatarText}>
                  {user.name.slice(0, 1).toUpperCase()}
                </Text>
              </View>
              <Text style={styles.userName} numberOfLines={1}>
                {user.name.split(" ").slice(-1)[0]}
              </Text>
            </Pressable>
          ) : (
            <View style={{ flexDirection: "row", gap: 6 }}>
              <Pressable
                onPress={() => router.push("/auth/login?role=buyer")}
                style={styles.primaryHeaderBtn}
              >
                <Text style={styles.primaryHeaderBtnText}>Đăng nhập</Text>
              </Pressable>
              {/* <Pressable
                onPress={() => router.push("/auth/register?role=buyer")}
                style={styles.primaryHeaderBtn}
              >
                <Text style={styles.primaryHeaderBtnText}>Tạo tài khoản</Text>
              </Pressable> */}
            </View>
          )}
        </View>
      </View>

      {/* Sticky Mobile Search & Filter Bar */}
      <View style={styles.topSearchWrap}>
        <View style={styles.searchField}>
          <MaterialIcons name="search" size={18} color={colors.muted} />
          <TextInput
            placeholder="Tìm cà phê, xoài, gạo, rau củ..."
            placeholderTextColor={colors.muted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            style={styles.searchFieldInput}
          />
          {searchQuery.length > 0 && (
            <Pressable
              onPress={() => setSearchQuery("")}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Xóa từ khóa tìm kiếm"
            >
              <MaterialIcons name="close" size={16} color={colors.muted} />
            </Pressable>
          )}
        </View>

        <Pressable
          onPress={() => setFilterModalOpen(true)}
          style={[
            styles.filterTriggerBtn,
            activeFilterCount > 0 && styles.filterTriggerBtnActive,
          ]}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={
            activeFilterCount > 0
              ? `Bộ lọc, đang chọn ${activeFilterCount} tiêu chí`
              : "Mở bộ lọc nâng cao"
          }
        >
          <MaterialIcons
            name="tune"
            size={18}
            color={activeFilterCount > 0 ? colors.white : colors.dark}
          />
          <Text
            style={[
              styles.filterTriggerText,
              activeFilterCount > 0 && styles.filterTriggerTextActive,
            ]}
          >
            Lọc{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
          </Text>
        </Pressable>
      </View>

      <FlatList
        ref={scrollRef}
        data={loading ? [] : products}
        numColumns={2}
        keyExtractor={(item) => item.id}
        columnWrapperStyle={styles.columnWrapper}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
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
            <View style={{ paddingVertical: 16, alignItems: "center" }}>
              <ActivityIndicator size="small" color={colors.green} />
            </View>
          ) : undefined
        }
        ListHeaderComponent={
          <View style={{ gap: 14 }}>
            {/* Compact Intro Card (keeps Kaggri story without pushing products off-screen) */}
            <View style={styles.compactIntroCard}>
              <View style={styles.eyebrowPill}>
                <View style={styles.liveDot} />
                <Text style={styles.eyebrowPillText}>KẾT NỐI GIÁ TRỊ NÔNG SẢN</Text>
              </View>
              <Text style={styles.compactIntroTitle}>
                Nguồn nông sản tốt.{" "}
                <Text style={styles.heroH1Italic}>Khởi đầu hợp tác bền lâu.</Text>
              </Text>
              <View style={styles.compactProofRow}>
                <View style={styles.compactProofItem}>
                  <Text style={styles.compactProofNum}>500+</Text>
                  <Text style={styles.compactProofLabel}>Nông sản</Text>
                </View>
                <View style={styles.compactProofDivider} />
                <View style={styles.compactProofItem}>
                  <Text style={styles.compactProofNum}>120+</Text>
                  <Text style={styles.compactProofLabel}>Nhà vườn & HTX</Text>
                </View>
                <View style={styles.compactProofDivider} />
                <View style={styles.compactProofItem}>
                  <Text style={styles.compactProofNum}>34</Text>
                  <Text style={styles.compactProofLabel}>Tỉnh thành</Text>
                </View>
              </View>
            </View>

            {/* Catalog Header */}
            <View
              style={styles.catalogSection}
              onLayout={(e) => {
                catalogYRef.current = e.nativeEvent.layout.y;
              }}
            >
              {/* Category Tabs */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoryTabs}
              >
                {categories.map((c) => (
                  <CategoryChip
                    key={c.key}
                    label={c.label}
                    active={selectedCat === c.key}
                    onPress={() => setSelectedCat(c.key)}
                  />
                ))}
              </ScrollView>

              {/* Results & Sort Bar */}
              <View style={styles.resultsBar}>
                <View style={styles.resultsTopRow}>
                  <Text style={styles.resultsCount}>
                    Hiển thị{" "}
                    <Text style={{ fontWeight: fontWeight.extrabold, color: colors.dark }}>
                      {totalProducts || products.length}
                    </Text>{" "}
                    sản phẩm
                  </Text>
                  {activeFilterCount > 0 && (
                    <Pressable onPress={resetFilters} hitSlop={6}>
                      <Text style={styles.clearFilterLink}>Xóa bộ lọc</Text>
                    </Pressable>
                  )}
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6 }}
                >
                  {SORT_OPTIONS.map((s) => {
                    const active = sortBy === s.key;
                    return (
                      <Pressable
                        key={s.key}
                        onPress={() => setSortBy(s.key)}
                        style={[styles.sortPill, active && styles.sortPillActive]}
                      >
                        <Text
                          style={[
                            styles.sortPillText,
                            active && styles.sortPillTextActive,
                          ]}
                        >
                          {s.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            </View>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={{ paddingVertical: 36, alignItems: "center" }}>
              <ActivityIndicator size="large" color={colors.green} />
            </View>
          ) : (
            <EmptyState
              title="Chưa tìm thấy nông sản phù hợp"
              description="Hãy thử từ khóa khác hoặc mở rộng bộ lọc vùng trồng, mức giá để xem thêm nguồn hàng."
              actionLabel="Xem tất cả nông sản"
              onAction={resetFilters}
            />
          )
        }
        renderItem={({ item: p }) => {
          const v = vendors.find((vend) => vend.id === p.vendorId);
          const mainImg = p.images?.[0]?.src;
          return (
            <View style={styles.gridCell}>
              <ProductCard
                product={{
                  id: p.id,
                  name: p.name,
                  price: p.unitPrice.toLocaleString("vi-VN"),
                  unit: p.unit,
                  emoji: p.image || "🌾",
                  image: mainImg,
                  vendor: p.vendorName || v?.shortName || "Nhà cung cấp",
                  location:
                    p.originProvince ||
                    p.vendorProvince ||
                    v?.location ||
                    "Việt Nam",
                  stock:
                    p.availability === "IN_STOCK"
                      ? "instock"
                      : p.availability === "PREORDER_AVAILABLE"
                      ? "low"
                      : p.available > 0
                      ? "instock"
                      : "out",
                  availabilityStatus:
                    p.availability === "PREORDER_AVAILABLE"
                      ? "PREORDER"
                      : p.availability === "OUT_OF_STOCK"
                      ? "OUT_OF_STOCK"
                      : "IN_STOCK",
                  minOrder: `${p.minQty} ${p.unit}`,
                  category: inferCategory(p),
                }}
                onPress={() => router.push(`/buyer/product/${p.slug || p.id}`)}
              />
            </View>
          );
        }}
      />

      {/* Filter Bottom Sheet Modal */}
      <Modal
        visible={filterModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { paddingBottom: Math.max(insets.bottom + 12, 20) },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Bộ lọc nâng cao</Text>
              <Pressable
                onPress={() => setFilterModalOpen(false)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Đóng bộ lọc"
              >
                <MaterialIcons name="close" size={22} color={colors.muted} />
              </Pressable>
            </View>

            <View style={{ gap: 14 }}>
              <View>
                <Text style={styles.filterLabel}>Tỉnh / vùng trồng</Text>
                <TextInput
                  placeholder="Ví dụ: Lâm Đồng, Đắk Lắk..."
                  placeholderTextColor={colors.muted}
                  value={provinceFilter}
                  onChangeText={setProvinceFilter}
                  style={styles.modalInput}
                />
              </View>

              <View>
                <Text style={styles.filterLabel}>Tình trạng hàng</Text>
                <View style={styles.chipWrap}>
                  {(
                    [
                      { key: "ALL", label: "Mọi tình trạng" },
                      { key: "IN_STOCK", label: "Có sẵn" },
                      { key: "PREORDER_AVAILABLE", label: "Đặt trước" },
                      { key: "OUT_OF_STOCK", label: "Hết hàng" },
                    ] as const
                  ).map((opt) => {
                    const active = availabilityFilter === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => setAvailabilityFilter(opt.key)}
                        style={[styles.modalChip, active && styles.modalChipActive]}
                      >
                        <Text
                          style={[
                            styles.modalChipText,
                            active && styles.modalChipTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.filterTwoCol}>
                <View style={styles.filterCol}>
                  <Text style={styles.filterLabel}>Giá từ (VND)</Text>
                  <TextInput
                    placeholder="20000"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                    value={minPrice}
                    onChangeText={setMinPrice}
                    style={styles.modalInput}
                  />
                </View>
                <View style={styles.filterCol}>
                  <Text style={styles.filterLabel}>Giá đến (VND)</Text>
                  <TextInput
                    placeholder="200000"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                    value={maxPrice}
                    onChangeText={setMaxPrice}
                    style={styles.modalInput}
                  />
                </View>
              </View>
            </View>

            <View style={styles.filterActions}>
              <Pressable
                onPress={() => {
                  resetFilters();
                  setFilterModalOpen(false);
                }}
                style={styles.filterSecondaryBtn}
              >
                <Text style={styles.filterSecondaryBtnText}>Xóa lọc</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setFilterModalOpen(false);
                  loadData();
                }}
                style={styles.filterPrimaryBtn}
              >
                <Text style={styles.filterPrimaryBtnText}>Áp dụng bộ lọc</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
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
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cartBtn: {
    width: 34,
    height: 34,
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
    fontSize: 9,
    fontWeight: fontWeight.bold,
  },
  userChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: borderRadius.full,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.line,
  },
  userAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
  },
  userAvatarText: {
    fontSize: 10,
    fontWeight: fontWeight.bold,
    color: colors.white,
  },
  userName: {
    fontSize: 11,
    fontWeight: fontWeight.bold,
    color: colors.dark,
    maxWidth: 85,
  },
  ghostHeaderBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.md,
  },
  ghostHeaderBtnText: {
    fontSize: 11,
    fontWeight: fontWeight.bold,
    color: colors.text,
  },
  primaryHeaderBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: borderRadius.md,
    backgroundColor: colors.green,
  },
  primaryHeaderBtnText: {
    fontSize: 11,
    fontWeight: fontWeight.bold,
    color: colors.white,
  },
  scrollContent: {
    paddingHorizontal: spacing.gutter,
    paddingBottom: 96,
  },
  hero: {
    paddingTop: 18,
    paddingBottom: 14,
    gap: 16,
  },
  heroCopy: {
    gap: 10,
  },
  eyebrowPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    backgroundColor: "#e7ecde",
    borderWidth: 1,
    borderColor: "#d8e0ce",
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#4b7b43",
  },
  eyebrowPillText: {
    fontSize: 9.5,
    fontWeight: fontWeight.extrabold,
    color: "#50654a",
    letterSpacing: 1.2,
  },
  heroH1: {
    fontFamily: serifFont,
    fontSize: 28,
    lineHeight: 34,
    color: colors.dark,
  },
  heroH1Italic: {
    fontFamily: serifFont,
    fontStyle: "italic",
    color: "#577447",
  },
  heroDesc: {
    fontSize: 13,
    lineHeight: 20,
    color: "#5f6b5f",
  },
  heroActions: {
    flexDirection: "row",
    marginTop: 4,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.green,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
  },
  primaryBtnText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: fontWeight.bold,
  },
  heroProof: {
    flexDirection: "row",
    gap: 18,
    marginTop: 6,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#e2e6dc",
  },
  proofItem: {
    flex: 1,
  },
  proofStrong: {
    fontFamily: serifFont,
    fontSize: 18,
    fontWeight: fontWeight.bold,
    color: colors.dark,
  },
  proofSpan: {
    fontSize: 10,
    color: colors.muted,
    marginTop: 2,
  },
  heroVisualWrap: {
    gap: 8,
  },
  heroVisualCard: {
    height: 150,
    borderRadius: 14,
    backgroundColor: "#e9eedf",
    borderWidth: 1,
    borderColor: "#dfe6d6",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  visualSun: {
    position: "absolute",
    top: 18,
    right: 28,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#efe2b2",
  },
  visualHillsBack: {
    position: "absolute",
    bottom: -24,
    left: -20,
    right: 40,
    height: 75,
    borderRadius: 60,
    backgroundColor: "#c8d5ba",
  },
  visualHillsFront: {
    position: "absolute",
    bottom: -30,
    left: 50,
    right: -20,
    height: 75,
    borderRadius: 60,
    backgroundColor: "#9eb48f",
  },
  visualCenterIcon: {
    alignItems: "center",
    gap: 4,
    zIndex: 2,
  },
  visualCaption: {
    fontFamily: serifFont,
    fontSize: 13,
    color: colors.dark,
    fontStyle: "italic",
  },
  floatingNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: borderRadius.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noteIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.greenSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  noteStrong: {
    fontSize: 12,
    fontWeight: fontWeight.extrabold,
    color: colors.dark,
  },
  noteSpan: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 1,
  },
  valueStrip: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: borderRadius.xl,
    padding: 14,
    gap: 12,
    marginVertical: 8,
  },
  valueItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  valueIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.greenSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  valueTitle: {
    fontSize: 12,
    fontWeight: fontWeight.extrabold,
    color: colors.dark,
  },
  valueDesc: {
    fontSize: 11,
    color: colors.muted,
    lineHeight: 16,
    marginTop: 2,
  },
  valueCta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#f3f6ee",
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 2,
  },
  valueCtaSmall: {
    fontSize: 10,
    color: colors.muted,
  },
  valueCtaStrong: {
    fontSize: 12,
    fontWeight: fontWeight.extrabold,
    color: colors.green,
    marginTop: 1,
  },
  catalogSection: {
    paddingTop: 16,
    gap: 12,
  },
  titleBlock: {
    gap: 3,
  },
  eyebrow: {
    fontSize: 9.5,
    fontWeight: fontWeight.bold,
    color: colors.eyebrow,
    letterSpacing: 1.4,
  },
  sectionH1: {
    fontFamily: serifFont,
    fontSize: 24,
    color: colors.dark,
  },
  sectionSub: {
    fontSize: 12,
    color: colors.muted,
    lineHeight: 18,
  },
  categoryTabs: {
    gap: 7,
    paddingVertical: 2,
  },
  catalogFilters: {
    backgroundColor: colors.filterBox,
    borderWidth: 1,
    borderColor: colors.filterBorder,
    borderRadius: borderRadius.lg,
    padding: 12,
    gap: 10,
  },
  filterRowFull: {
    gap: 5,
  },
  filterTwoCol: {
    flexDirection: "row",
    gap: 10,
  },
  filterCol: {
    flex: 1,
    gap: 5,
  },
  filterLabel: {
    fontSize: 11,
    fontWeight: fontWeight.bold,
    color: "#516153",
  },
  searchField: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
  },
  searchFieldInput: {
    flex: 1,
    fontSize: fontSize["body-md"],
    color: colors.text,
    paddingVertical: 0,
  },
  filterInput: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: borderRadius.md,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 12,
    color: colors.text,
  },
  selectBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: borderRadius.md,
    paddingHorizontal: 10,
    height: 38,
  },
  selectBoxText: {
    fontSize: 12,
    color: colors.text,
    flex: 1,
  },
  filterActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 2,
  },
  filterPrimaryBtn: {
    flex: 1,
    height: 44,
    backgroundColor: colors.green,
    borderRadius: borderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  filterPrimaryBtnText: {
    color: colors.white,
    fontSize: fontSize["label-lg"],
    fontWeight: fontWeight.bold,
  },
  filterSecondaryBtn: {
    paddingHorizontal: 18,
    height: 44,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: "#d8ded3",
    borderRadius: borderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  filterSecondaryBtnText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: fontWeight.bold,
  },
  resultsBar: {
    gap: 8,
    marginTop: 2,
  },
  resultsCount: {
    fontSize: 12,
    color: colors.muted,
  },
  sortPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: borderRadius.md,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
  },
  sortPillActive: {
    backgroundColor: colors.greenSoft,
    borderColor: colors.green,
  },
  sortPillText: {
    fontSize: 11,
    fontWeight: fontWeight.semibold,
    color: colors.muted,
  },
  sortPillTextActive: {
    color: colors.green,
    fontWeight: fontWeight.bold,
  },
  productGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -5,
    rowGap: 10,
  },
  columnWrapper: {
    gap: 10,
    marginBottom: 10,
  },
  gridCell: {
    flex: 1,
    maxWidth: "50%",
  },
  partnerBanner: {
    marginTop: 24,
    backgroundColor: "#244c36",
    borderRadius: 12,
    padding: 20,
    gap: 14,
  },
  partnerEyebrow: {
    fontSize: 9.5,
    fontWeight: fontWeight.extrabold,
    color: "#c8d8be",
    letterSpacing: 1.4,
  },
  partnerH2: {
    fontFamily: serifFont,
    fontSize: 22,
    lineHeight: 27,
    color: "#f7f8f2",
  },
  partnerDesc: {
    fontSize: 12,
    lineHeight: 18,
    color: "#d4dfd0",
  },
  partnerBtn: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#f3f4ec",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: borderRadius.md,
  },
  partnerBtnText: {
    fontSize: 12,
    fontWeight: fontWeight.extrabold,
    color: colors.dark,
  },
  topSearchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: spacing.gutter,
    paddingVertical: 10,
    backgroundColor: colors.panel,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  filterTriggerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.bg,
  },
  filterTriggerBtnActive: {
    backgroundColor: colors.green,
    borderColor: colors.green,
  },
  filterTriggerText: {
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.bold,
    color: colors.dark,
  },
  filterTriggerTextActive: {
    color: colors.white,
  },
  compactIntroCard: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 10,
  },
  compactIntroTitle: {
    fontFamily: serifFont,
    fontSize: 20,
    lineHeight: 26,
    color: colors.dark,
  },
  compactProofRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.cream,
    borderRadius: borderRadius.md,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  compactProofItem: {
    flex: 1,
    alignItems: "center",
  },
  compactProofNum: {
    fontSize: 15,
    fontWeight: fontWeight.extrabold,
    color: colors.dark,
  },
  compactProofLabel: {
    fontSize: fontSize["label-sm"],
    color: colors.muted,
    marginTop: 1,
  },
  compactProofDivider: {
    width: 1,
    height: 24,
    backgroundColor: colors.line,
  },
  resultsTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  clearFilterLink: {
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.bold,
    color: colors.danger,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(18, 28, 22, 0.45)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: colors.panel,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: 18,
    gap: 16,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: {
    fontFamily: serifFont,
    fontSize: 18,
    color: colors.dark,
  },
  modalInput: {
    minHeight: 44,
    backgroundColor: colors.bg,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    paddingHorizontal: 12,
    fontSize: fontSize["body-md"],
    color: colors.text,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  modalChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.bg,
  },
  modalChipActive: {
    backgroundColor: colors.greenSoft,
    borderColor: colors.green,
  },
  modalChipText: {
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
  },
  modalChipTextActive: {
    color: colors.green,
    fontWeight: fontWeight.bold,
  },
});
