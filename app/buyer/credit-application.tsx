import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import {
  borderRadius,
  colors,
  fontSize,
  fontWeight,
  serifFont,
  spacing,
} from "@/theme";
import { creditService, orderService, productService } from "@/services";

interface VendorChoice {
  vendorId: string;
  vendorName: string;
}

export default function BuyerCreditApplicationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [vendorChoices, setVendorChoices] = useState<VendorChoice[]>([]);
  const [vendorSearch, setVendorSearch] = useState("");
  const [loadingVendors, setLoadingVendors] = useState(true);
  const [vendorId, setVendorId] = useState("");
  const [requestedLimit, setRequestedLimit] = useState("50000000");
  const [purpose, setPurpose] = useState("");
  const [verificationRef, setVerificationRef] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      orderService.listBuyerOrders({ page: 1, limit: 30 }),
      productService.searchCatalog({ page: 1, limit: 100 }),
    ])
      .then(([ordersRes, catalogRes]) => {
        if (!active) return;
        const map = new Map<string, string>();
        if (ordersRes.status === "fulfilled") {
          ordersRes.value.items?.forEach((o) => {
            o.vendorOrders?.forEach((vo) => {
              if (vo.vendorId && !map.has(vo.vendorId)) {
                map.set(vo.vendorId, vo.vendorDisplayName || "Nhà cung cấp");
              }
            });
          });
        }
        if (catalogRes.status === "fulfilled") {
          catalogRes.value.rawItems?.forEach((raw) => {
            const vId =
              (raw as unknown as { vendorId?: string }).vendorId ||
              (raw.vendor as unknown as { id?: string })?.id;
            const vName = raw.vendor?.displayName;
            if (vId && vName && !map.has(vId)) {
              map.set(vId, vName);
            }
          });
        }
        const list = Array.from(map.entries()).map(([id, name]) => ({
          vendorId: id,
          vendorName: name,
        }));
        setVendorChoices(list);
        if (list.length > 0) setVendorId(list[0].vendorId);
      })
      .finally(() => {
        if (active) setLoadingVendors(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredVendors = vendorSearch.trim()
    ? vendorChoices.filter((v) =>
        v.vendorName.toLowerCase().includes(vendorSearch.trim().toLowerCase())
      )
    : vendorChoices;

  const handleSubmit = async () => {
    const limitVnd = parseInt(requestedLimit.replace(/[^\d]/g, ""), 10);
    if (!vendorId.trim()) {
      Alert.alert("Thiếu thông tin", "Vui lòng chọn hoặc nhập mã nhà cung cấp.");
      return;
    }
    if (!Number.isSafeInteger(limitVnd) || limitVnd <= 0) {
      Alert.alert("Hạn mức không hợp lệ", "Vui lòng nhập hạn mức đề nghị > 0.");
      return;
    }
    if (!purpose.trim() || !verificationRef.trim()) {
      Alert.alert(
        "Thiếu thông tin",
        "Vui lòng nhập mục đích sử dụng và mã tham chiếu xác minh."
      );
      return;
    }

    setSubmitting(true);
    try {
      await creditService.createCreditApplication({
        vendorId: vendorId.trim(),
        requestedLimitVnd: limitVnd,
        purpose: purpose.trim(),
        verificationRef: verificationRef.trim(),
      });
      Alert.alert(
        "Đã gửi hồ sơ",
        "Hồ sơ xin cấp hạn mức đã được gửi tới nhà cung cấp.",
        [{ text: "Xem công nợ", onPress: () => router.replace("/buyer/debts" as any) }]
      );
    } catch (err) {
      Alert.alert(
        "Không thể gửi hồ sơ",
        err instanceof Error ? err.message : "Vui lòng kiểm tra lại thông tin."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 12) }]}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn} hitSlop={6}>
          <MaterialIcons name="arrow-back" size={22} color={colors.dark} />
        </Pressable>
        <Text style={styles.headerTitle}>Đăng ký hạn mức tín dụng</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insets.bottom + 28 },
        ]}
      >
        <View style={styles.card}>
          <Text style={styles.label}>Chọn nhà cung cấp *</Text>
          {vendorChoices.length > 5 ? (
            <TextInput
              style={styles.input}
              value={vendorSearch}
              onChangeText={setVendorSearch}
              placeholder="Tìm tên nhà cung cấp / HTX..."
            />
          ) : null}
          {loadingVendors ? (
            <ActivityIndicator size="small" color={colors.green} />
          ) : filteredVendors.length > 0 ? (
            <View style={styles.chipWrap}>
              {filteredVendors.map((v) => {
                const active = v.vendorId === vendorId;
                return (
                  <Pressable
                    key={v.vendorId}
                    onPress={() => setVendorId(v.vendorId)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {v.vendorName}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <Text style={{ fontSize: 12, color: colors.muted }}>
              Không tìm thấy nhà cung cấp phù hợp.
            </Text>
          )}

          <Text style={styles.label}>Hạn mức đề nghị (VND) *</Text>
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            value={requestedLimit}
            onChangeText={setRequestedLimit}
            placeholder="Ví dụ: 50000000"
          />

          <Text style={styles.label}>Mục đích sử dụng *</Text>
          <TextInput
            style={[styles.input, { minHeight: 72, textAlignVertical: "top" }]}
            multiline
            value={purpose}
            onChangeText={setPurpose}
            placeholder="Ví dụ: Thu mua nông sản định kỳ hàng tuần cho chuỗi cửa hàng"
          />

          <Text style={styles.label}>Mã tham chiếu hồ sơ xác minh (GPKD/MST) *</Text>
          <TextInput
            style={styles.input}
            value={verificationRef}
            onChangeText={setVerificationRef}
            placeholder="Ví dụ: MST-0102030405"
          />

          <Pressable
            style={[styles.primaryBtn, submitting && { opacity: 0.6 }]}
            disabled={submitting}
            onPress={handleSubmit}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={colors.white} />
            ) : (
              <Text style={styles.primaryBtnText}>Gửi hồ sơ đăng ký</Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    backgroundColor: colors.panel,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.gutter,
    paddingBottom: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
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
  headerTitle: { fontFamily: serifFont, fontSize: 18, color: colors.dark },
  scroll: { padding: spacing.gutter },
  card: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 10,
  },
  label: { fontSize: 12, fontWeight: fontWeight.bold, color: colors.dark },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: fontSize.sm,
    color: colors.dark,
    backgroundColor: colors.bg,
  },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: borderRadius.md,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: colors.bg,
  },
  chipActive: { borderColor: colors.green, backgroundColor: colors.greenSoft },
  chipText: { fontSize: 12, color: colors.dark },
  chipTextActive: { color: colors.green, fontWeight: fontWeight.bold },
  primaryBtn: {
    marginTop: 6,
    backgroundColor: colors.green,
    borderRadius: borderRadius.md,
    paddingVertical: 13,
    alignItems: "center",
  },
  primaryBtnText: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.white },
});
