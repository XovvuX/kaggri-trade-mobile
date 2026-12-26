import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Switch,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import { colors, fontSize, fontWeight, spacing, borderRadius, serifFont, tabularNums } from "@/theme";
import { Header } from "@/components/Header";
import { Input } from "@/components/Input";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/EmptyState";
import { vendorProductService, formatSaleUnit } from "@/services";
import { ApiError } from "@/services/api";

type AdjustmentRecord = {
  id: string;
  deltaQuantity: number;
  reason: string;
  previousOnHandQuantity: number;
  newOnHandQuantity: number;
  createdAt: string;
};

type VendorProductOption = {
  id: string;
  name: string;
  sku: string;
};

export default function VendorInventoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();

  const [vendorProducts, setVendorProducts] = useState<VendorProductOption[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string | undefined>(id);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const [productName, setProductName] = useState("");
  const [unitLabel, setUnitLabel] = useState("kg");
  const [onHand, setOnHand] = useState(0);
  const [reserved, setReserved] = useState(0);
  const available = Math.max(0, onHand - reserved);

  const [deltaQuantity, setDeltaQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [allowPreorder, setAllowPreorder] = useState(false);
  const [preorderLeadDays, setPreorderLeadDays] = useState("3");
  const [preorderLimit, setPreorderLimit] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [notice, setNotice] = useState("");

  const [history, setHistory] = useState<AdjustmentRecord[]>([]);

  const [refreshing, setRefreshing] = useState(false);

  const activeProductId = id || selectedProductId;

  useEffect(() => {
    if (id) {
      setSelectedProductId(id);
      return;
    }
    let mounted = true;
    setLoading(true);
    setErrorMsg("");
    vendorProductService
      .list({ page: 1, limit: 50 })
      .then((res) => {
        if (!mounted) return;
        const options: VendorProductOption[] = (res.items || []).map((p) => {
          const rev = p.revisions?.[0] || p.publishedRevision;
          return {
            id: p.id,
            name: rev?.name || p.sku,
            sku: p.sku,
          };
        });
        setVendorProducts(options);
        if (options.length > 0) {
          setSelectedProductId((prev) => prev || options[0].id);
        } else {
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!mounted) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Không thể tải danh sách sản phẩm của nhà cung cấp."
        );
        setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [id]);

  const loadInventory = useCallback(async () => {
    if (!activeProductId) return;
    setLoading(true);
    setErrorMsg("");
    try {
      const [prod, inv, hist] = await Promise.all([
        vendorProductService.getById(activeProductId),
        vendorProductService.getInventory(activeProductId),
        vendorProductService.getInventoryHistory(activeProductId).catch(() => []),
      ]);
      const rev = prod.revisions?.[0] || prod.publishedRevision;
      setProductName(rev?.name || prod.sku);
      setUnitLabel(formatSaleUnit(rev?.saleUnit));
      setAllowPreorder(Boolean(prod.preorderEnabled));
      setPreorderLeadDays(String(prod.preorderLeadDays ?? 3));
      setOnHand(Number(inv.onHandQuantity || 0));
      setReserved(Number(inv.reservedQuantity || 0));
      setHistory(
        (hist || []).map((h) => ({
          id: h.id,
          deltaQuantity: Number(h.changeQuantity),
          reason: h.reason,
          previousOnHandQuantity: Number(h.previousQuantity),
          newOnHandQuantity: Number(h.newQuantity),
          createdAt: new Date(h.createdAt).toLocaleString("vi-VN"),
        }))
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Không thể tải thông tin tồn kho sản phẩm."
      );
    } finally {
      setLoading(false);
    }
  }, [activeProductId]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadInventory();
    } finally {
      setRefreshing(false);
    }
  }, [loadInventory]);

  const handleAdjust = async () => {
    const delta = Number(deltaQuantity);
    if (!activeProductId) {
      setNotice("Vui lòng chọn sản phẩm cần điều chỉnh tồn kho.");
      return;
    }
    if (!delta || !reason.trim()) {
      setNotice("Vui lòng nhập số lượng cộng/trừ và lý do điều chỉnh.");
      return;
    }
    try {
      const inv = await vendorProductService.adjustInventory(
        activeProductId,
        delta,
        reason.trim()
      );
      setOnHand(Number(inv.onHandQuantity || 0));
      setReserved(Number(inv.reservedQuantity || 0));
      const hist = await vendorProductService
        .getInventoryHistory(activeProductId)
        .catch(() => []);
      setHistory(
        (hist || []).map((h) => ({
          id: h.id,
          deltaQuantity: Number(h.changeQuantity),
          reason: h.reason,
          previousOnHandQuantity: Number(h.previousQuantity),
          newOnHandQuantity: Number(h.newQuantity),
          createdAt: new Date(h.createdAt).toLocaleString("vi-VN"),
        }))
      );
      setDeltaQuantity("");
      setReason("");
      setNotice("Đã cập nhật tồn kho trên hệ thống Kaggri.");
      setTimeout(() => setNotice(""), 3000);
    } catch (err) {
      setNotice(
        err instanceof ApiError
          ? err.message
          : "Không thể cập nhật tồn kho. Vui lòng thử lại."
      );
    }
  };

  const handleSavePreorder = async () => {
    if (!activeProductId) {
      setNotice("Vui lòng chọn sản phẩm cần cấu hình đặt trước.");
      return;
    }
    try {
      await vendorProductService.updatePreorder(
        activeProductId,
        allowPreorder,
        Number(preorderLeadDays) || 3
      );
      setNotice("Đã lưu cấu hình đặt trước trên Kaggri.");
      setTimeout(() => setNotice(""), 3000);
    } catch (err) {
      setNotice(
        err instanceof ApiError
          ? err.message
          : "Không thể lưu cấu hình đặt trước. Vui lòng thử lại."
      );
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Header
        eyebrow="QUẢN LÝ NGUỒN HÀNG"
        title="Tồn kho & đặt trước"
        subtitle={
          productName
            ? `${productName} · Đơn vị: ${unitLabel}`
            : "Chọn sản phẩm để quản lý tồn kho"
        }
        leftIcon="arrow-back"
        onLeftPress={() => router.back()}
      />

      {!id && vendorProducts.length > 0 ? (
        <View style={styles.productPickerBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.productPickerRow}
          >
            {vendorProducts.map((item) => {
              const active = item.id === activeProductId;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setSelectedProductId(item.id)}
                  style={[
                    styles.productPickerChip,
                    active && styles.productPickerChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.productPickerText,
                      active && styles.productPickerTextActive,
                    ]}
                    numberOfLines={1}
                  >
                    {item.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {loading && !productName ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.green} />
        </View>
      ) : !activeProductId ? (
        <View style={styles.centerBox}>
          <EmptyState
            title="Chưa có sản phẩm nào"
            description={
              errorMsg ||
              "Hãy đăng sản phẩm đầu tiên để quản lý tồn kho và cấu hình đặt trước."
            }
            actionLabel="Đăng sản phẩm mới"
            onAction={() => router.push("/vendor/product-edit")}
          />
        </View>
      ) : (
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.green}
            colors={[colors.green]}
          />
        }
      >
        <View style={styles.statusRow}>
          <StatusBadge
            status={available > 0 ? "IN_STOCK" : allowPreorder ? "PREORDER" : "OUT_OF_STOCK"}
          />
        </View>

        {errorMsg ? (
          <View style={styles.noticeBox}>
            <MaterialIcons name="error-outline" size={16} color={colors.danger} />
            <Text style={[styles.noticeText, { color: colors.danger }]}>{errorMsg}</Text>
          </View>
        ) : null}

        {notice ? (
          <View style={styles.noticeBox}>
            <MaterialIcons name="info-outline" size={16} color={colors.green} />
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}

        {/* 3 Stat Cards matching .stat-grid / .stat-card in Kaggri-Trade */}
        <View style={styles.statGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statSpan}>Tồn thực tế</Text>
            <Text style={styles.statStrong}>
              {onHand.toLocaleString("vi-VN")}
            </Text>
            <Text style={styles.statUnit}>{unitLabel}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statSpan}>Đã giữ chỗ</Text>
            <Text style={styles.statStrong}>
              {reserved.toLocaleString("vi-VN")}
            </Text>
            <Text style={styles.statUnit}>{unitLabel}</Text>
          </View>
          <View style={[styles.statCard, styles.statCardHighlight]}>
            <Text style={styles.statSpan}>Khả dụng</Text>
            <Text style={[styles.statStrong, { color: colors.green }]}>
              {available.toLocaleString("vi-VN")}
            </Text>
            <Text style={styles.statUnit}>{unitLabel}</Text>
          </View>
        </View>

        {/* Panel 1: Điều chỉnh tồn kho */}
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Điều chỉnh tồn kho</Text>
          <View style={styles.quickDeltaRow}>
            {[-50, 50, 100, 500].map((val) => {
              const str = String(val);
              const active = deltaQuantity === str;
              return (
                <Pressable
                  key={val}
                  onPress={() => setDeltaQuantity(str)}
                  style={[styles.quickDeltaChip, active && styles.quickDeltaChipActive]}
                >
                  <Text
                    style={[
                      styles.quickDeltaText,
                      active && styles.quickDeltaTextActive,
                    ]}
                  >
                    {val > 0 ? `+${val}` : val} {unitLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.formStack}>
            <Input
              label="Số lượng cộng / trừ (dùng dấu - nếu giảm)"
              placeholder="Ví dụ: 500 hoặc -50"
              keyboardType="numbers-and-punctuation"
              value={deltaQuantity}
              onChangeText={setDeltaQuantity}
            />
            <Input
              label="Lý do điều chỉnh"
              placeholder="Nhập kho mới, xuất hàng, hao hụt..."
              value={reason}
              onChangeText={setReason}
            />
            <Pressable
              onPress={handleAdjust}
              style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.9 }]}
            >
              <Text style={styles.primaryBtnText}>Cập nhật tồn kho</Text>
            </Pressable>
          </View>
        </View>

        {/* Panel 2: Cấu hình đặt trước */}
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Cấu hình đặt trước</Text>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchTitle}>Cho phép khách đặt trước</Text>
              <Text style={styles.switchSub}>
                Nhận đơn đặt trước mùa thu hoạch kế tiếp khi hết hàng sẵn
              </Text>
            </View>
            <Switch
              value={allowPreorder}
              onValueChange={setAllowPreorder}
              trackColor={{ false: colors.line, true: colors.green }}
              thumbColor={colors.white}
            />
          </View>

          <View style={styles.formStack}>
            <Input
              label="Số ngày chuẩn bị hàng đặt trước"
              value={preorderLeadDays}
              onChangeText={setPreorderLeadDays}
              keyboardType="numeric"
            />
            <Input
              label={`Sản lượng nhận đặt trước tối đa (${unitLabel})`}
              value={preorderLimit}
              onChangeText={setPreorderLimit}
              keyboardType="numeric"
            />
            <Input
              label="Ngày dự kiến có hàng"
              value={expectedDate}
              onChangeText={setExpectedDate}
              placeholder="YYYY-MM-DD"
            />
            <Pressable
              onPress={handleSavePreorder}
              style={styles.secondaryBtn}
            >
              <Text style={styles.secondaryBtnText}>Lưu cấu hình đặt trước</Text>
            </Pressable>
          </View>
        </View>

        {/* Panel 3: Lịch sử điều chỉnh */}
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Lịch sử điều chỉnh</Text>

          {history.length === 0 ? (
            <Text style={styles.historySub}>Chưa có lịch sử điều chỉnh tồn kho.</Text>
          ) : history.map((a, idx) => (
            <View
              key={a.id}
              style={[styles.historyItem, idx > 0 && styles.historyItemBorder]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.historyDelta}>
                  {a.deltaQuantity > 0 ? `+${a.deltaQuantity}` : a.deltaQuantity} {unitLabel} ·{" "}
                  <Text style={styles.historyReason}>{a.reason}</Text>
                </Text>
                <Text style={styles.historySub}>
                  {a.previousOnHandQuantity.toLocaleString("vi-VN")} →{" "}
                  {a.newOnHandQuantity.toLocaleString("vi-VN")} {unitLabel} · {a.createdAt}
                </Text>
              </View>
              <StatusBadge
                status={a.deltaQuantity > 0 ? "IN_STOCK" : "DRAFT"}
                label={a.deltaQuantity > 0 ? "NHẬP" : "XUẤT"}
              />
            </View>
          ))}
        </View>
      </ScrollView>
      )}
    </KeyboardAvoidingView>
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
  scrollContent: {
    padding: spacing.gutter,
    gap: 14,
  },
  linkBack: {
    alignSelf: "flex-start",
  },
  linkBackText: {
    fontSize: 12,
    fontWeight: fontWeight.bold,
    color: colors.green,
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
  h1: {
    fontFamily: serifFont,
    fontSize: 25,
    color: colors.dark,
  },
  subtitle: {
    fontSize: 12,
    color: colors.muted,
  },
  noticeBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
    backgroundColor: "#f7f4e9",
    borderWidth: 1,
    borderColor: "#e6dec8",
  },
  noticeText: {
    fontSize: 12,
    fontWeight: fontWeight.semibold,
    color: "#6b5937",
  },
  statGrid: {
    flexDirection: "row",
    gap: 8,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 13,
    gap: 2,
  },
  statCardHighlight: {
    backgroundColor: colors.greenSoft,
    borderColor: "#cfe0c2",
  },
  statSpan: {
    fontSize: 10.5,
    color: colors.muted,
  },
  statStrong: {
    fontFamily: serifFont,
    fontSize: 21,
    fontWeight: fontWeight.bold,
    color: colors.dark,
    marginTop: 2,
  },
  statUnit: {
    fontSize: 10,
    color: colors.muted,
  },
  panel: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 12,
  },
  panelTitle: {
    fontSize: 14,
    fontWeight: fontWeight.extrabold,
    color: colors.dark,
  },
  formStack: {
    gap: 11,
  },
  primaryBtn: {
    height: 40,
    borderRadius: borderRadius.md,
    backgroundColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    fontSize: 12,
    fontWeight: fontWeight.bold,
    color: colors.white,
  },
  secondaryBtn: {
    height: 40,
    borderRadius: borderRadius.md,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: "#d8ded3",
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: fontWeight.bold,
    color: colors.text,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#edf0e9",
  },
  switchTitle: {
    fontSize: 13,
    fontWeight: fontWeight.bold,
    color: colors.dark,
  },
  switchSub: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 2,
  },
  historyItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingVertical: 8,
  },
  historyItemBorder: {
    borderTopWidth: 1,
    borderTopColor: "#edf0e9",
  },
  historyDelta: {
    fontSize: 12,
    fontWeight: fontWeight.extrabold,
    color: colors.dark,
  },
  historyReason: {
    fontWeight: fontWeight.semibold,
    color: colors.text,
  },
  historySub: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 2,
    ...tabularNums,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  quickDeltaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  quickDeltaChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.bg,
  },
  quickDeltaChipActive: {
    borderColor: colors.green,
    backgroundColor: colors.greenSoft,
  },
  quickDeltaText: {
    fontSize: 12,
    fontWeight: fontWeight.bold,
    color: colors.text,
    ...tabularNums,
  },
  quickDeltaTextActive: {
    color: colors.green,
  },
  centerBox: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
  },
  productPickerBar: {
    backgroundColor: colors.panel,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingVertical: 10,
  },
  productPickerRow: {
    paddingHorizontal: spacing.gutter,
    gap: 8,
  },
  productPickerChip: {
    maxWidth: 220,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.bg,
  },
  productPickerChipActive: {
    borderColor: colors.green,
    backgroundColor: colors.greenSoft,
  },
  productPickerText: {
    fontSize: 12,
    fontWeight: fontWeight.semibold,
    color: colors.text,
  },
  productPickerTextActive: {
    color: colors.green,
    fontWeight: fontWeight.bold,
  },
});
