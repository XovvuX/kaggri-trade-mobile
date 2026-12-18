import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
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
import { vendorCreditService } from "@/services";
import type { KaggriStoreSalesPaymentPolicy } from "@/services/api";

export default function VendorPaymentPolicyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [policy, setPolicy] = useState<KaggriStoreSalesPaymentPolicy | null>(null);

  const [receiptDepositPct, setReceiptDepositPct] = useState("30");
  const [partialEnabled, setPartialEnabled] = useState(false);
  const [partialMinUpfrontPct, setPartialMinUpfrontPct] = useState("20");
  const [partialMaxTermDays, setPartialMaxTermDays] = useState("30");
  const [fullCreditEnabled, setFullCreditEnabled] = useState(false);
  const [fullMaxTermDays, setFullMaxTermDays] = useState("30");

  const loadPolicy = useCallback(async () => {
    setLoading(true);
    try {
      const data = await vendorCreditService.getPaymentPolicy();
      setPolicy(data);
      setReceiptDepositPct(String(Math.round((data.receiptDepositMinBps || 3000) / 100)));
      setPartialEnabled(Boolean(data.partialCreditEnabled));
      setPartialMinUpfrontPct(
        String(Math.round((data.partialMinUpfrontBps ?? 2000) / 100))
      );
      setPartialMaxTermDays(String(data.partialMaxTermDays ?? 30));
      setFullCreditEnabled(Boolean(data.fullCreditEnabled));
      setFullMaxTermDays(String(data.fullMaxTermDays ?? 30));
    } catch (err) {
      Alert.alert(
        "Lỗi tải chính sách",
        err instanceof Error ? err.message : "Không thể tải chính sách thanh toán."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPolicy();
  }, [loadPolicy]);

  const handleSave = async () => {
    const depPct = parseInt(receiptDepositPct, 10);
    if (!Number.isFinite(depPct) || depPct < 1 || depPct > 99) {
      Alert.alert("Tỷ lệ không hợp lệ", "Tỷ lệ đặt cọc tối thiểu phải từ 1% đến 99%.");
      return;
    }

    const pMinPct = parseInt(partialMinUpfrontPct, 10);
    const pDays = parseInt(partialMaxTermDays, 10);
    if (partialEnabled) {
      if (!Number.isFinite(pMinPct) || pMinPct < 1 || pMinPct > 99) {
        Alert.alert(
          "Tỷ lệ không hợp lệ",
          "Tỷ lệ trả trước tối thiểu cho mua chịu một phần phải từ 1% đến 99%."
        );
        return;
      }
      if (!Number.isFinite(pDays) || pDays < 1) {
        Alert.alert("Kỳ hạn không hợp lệ", "Kỳ hạn tối đa phải lớn hơn 0 ngày.");
        return;
      }
    }

    const fDays = parseInt(fullMaxTermDays, 10);
    if (fullCreditEnabled && (!Number.isFinite(fDays) || fDays < 1)) {
      Alert.alert(
        "Kỳ hạn không hợp lệ",
        "Kỳ hạn tối đa cho mua chịu toàn bộ phải lớn hơn 0 ngày."
      );
      return;
    }

    setSaving(true);
    try {
      const updated = await vendorCreditService.updatePaymentPolicy({
        expectedVersion: policy?.versionNo ?? 0,
        fullPaymentRequired: true,
        depositOnReceiptRequired: true,
        receiptDepositMinBps: depPct * 100,
        partialCreditEnabled: partialEnabled,
        partialMinUpfrontBps: partialEnabled ? pMinPct * 100 : null,
        partialMaxTermDays: partialEnabled ? pDays : null,
        fullCreditEnabled,
        fullMaxTermDays: fullCreditEnabled ? fDays : null,
      });
      setPolicy(updated);
      Alert.alert("Đã lưu", "Chính sách thanh toán cửa hàng đã được cập nhật.");
    } catch (err) {
      Alert.alert(
        "Không thể lưu",
        err instanceof Error ? err.message : "Vui lòng tải lại và thử lại."
      );
    } finally {
      setSaving(false);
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
        <Text style={styles.headerTitle}>Chính sách thanh toán</Text>
        <Pressable onPress={loadPolicy} style={styles.iconBtn} hitSlop={6}>
          <MaterialIcons name="refresh" size={20} color={colors.dark} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: insets.bottom + 32 },
          ]}
        >
          <View style={styles.card}>
            <Text style={styles.cardTitle}>1. Thanh toán toàn bộ & Đặt cọc nhận hàng</Text>
            <Text style={styles.hint}>
              Thanh toán toàn bộ (FULL_PAYMENT) và Đặt cọc trả khi nhận hàng (DEPOSIT_ON_RECEIPT) luôn bật theo chuẩn sàn.
            </Text>
            <Text style={styles.label}>Tỷ lệ đặt cọc tối thiểu khi nhận hàng (%)</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              value={receiptDepositPct}
              onChangeText={setReceiptDepositPct}
              placeholder="1 - 99"
            />
          </View>

          <View style={styles.card}>
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>2. Mua chịu một phần (PARTIAL_CREDIT)</Text>
                <Text style={styles.hint}>
                  Người mua trả trước một phần, phần còn lại ghi nhận công nợ.
                </Text>
              </View>
              <Switch
                value={partialEnabled}
                onValueChange={setPartialEnabled}
                trackColor={{ false: colors.line, true: colors.green }}
              />
            </View>
            {partialEnabled ? (
              <View style={{ gap: 8 }}>
                <Text style={styles.label}>Tỷ lệ trả trước tối thiểu (%)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="number-pad"
                  value={partialMinUpfrontPct}
                  onChangeText={setPartialMinUpfrontPct}
                  placeholder="Ví dụ: 20"
                />
                <Text style={styles.label}>Kỳ hạn thanh toán tối đa (ngày)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="number-pad"
                  value={partialMaxTermDays}
                  onChangeText={setPartialMaxTermDays}
                  placeholder="Ví dụ: 30"
                />
              </View>
            ) : null}
          </View>

          <View style={styles.card}>
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>3. Mua chịu toàn bộ (FULL_CREDIT)</Text>
                <Text style={styles.hint}>
                  Người mua trả sau 100% tiền hàng theo hạn mức được duyệt.
                </Text>
              </View>
              <Switch
                value={fullCreditEnabled}
                onValueChange={setFullCreditEnabled}
                trackColor={{ false: colors.line, true: colors.green }}
              />
            </View>
            {fullCreditEnabled ? (
              <View style={{ gap: 8 }}>
                <Text style={styles.label}>Kỳ hạn thanh toán tối đa (ngày)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="number-pad"
                  value={fullMaxTermDays}
                  onChangeText={setFullMaxTermDays}
                  placeholder="Ví dụ: 30"
                />
              </View>
            ) : null}
          </View>

          <Text style={styles.versionHint}>
            Phiên bản chính sách hiện tại: v{policy?.versionNo ?? 0}
          </Text>

          <Pressable
            style={[styles.primaryBtn, saving && { opacity: 0.6 }]}
            disabled={saving}
            onPress={handleSave}
          >
            {saving ? (
              <ActivityIndicator size="small" color={colors.white} />
            ) : (
              <Text style={styles.primaryBtnText}>Lưu chính sách thanh toán</Text>
            )}
          </Pressable>
        </ScrollView>
      )}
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
  centerBox: { flex: 1, justifyContent: "center", alignItems: "center" },
  scroll: { padding: spacing.gutter, gap: 12 },
  card: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 10,
  },
  cardTitle: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.dark },
  hint: { fontSize: 12, color: colors.onSurfaceVariant, lineHeight: 17 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  label: { fontSize: 12, fontWeight: fontWeight.semibold, color: colors.dark },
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
  versionHint: { fontSize: 11, color: colors.muted, textAlign: "center" },
  primaryBtn: {
    backgroundColor: colors.green,
    borderRadius: borderRadius.md,
    paddingVertical: 13,
    alignItems: "center",
  },
  primaryBtnText: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.white },
});
