import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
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
import { vendorDebtService } from "@/services";
import {
  toVndNumber,
  type KaggriReceivable,
  type KaggriVendorBankAccount,
  type KaggriVendorDebtSummary,
  type KaggriVendorPayable,
  type KaggriVendorPayout,
  type KaggriVendorSettlement,
} from "@/services/api";
import { formatDate, formatDateTime, formatVND } from "@/utils";

type TabKey = "settlements" | "debts" | "payouts";

export default function VendorSettlementScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [tab, setTab] = useState<TabKey>("settlements");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [summary, setSummary] = useState<KaggriVendorDebtSummary | null>(null);
  const [settlements, setSettlements] = useState<KaggriVendorSettlement[]>([]);
  const [payables, setPayables] = useState<KaggriVendorPayable[]>([]);
  const [receivables, setReceivables] = useState<KaggriReceivable[]>([]);
  const [payouts, setPayouts] = useState<KaggriVendorPayout[]>([]);
  const [bankAccounts, setBankAccounts] = useState<KaggriVendorBankAccount[]>([]);

  // Dispute settlement modal
  const [disputeTarget, setDisputeTarget] =
    useState<KaggriVendorSettlement | null>(null);
  const [disputeReason, setDisputeReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Add bank account modal
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [bankName, setBankName] = useState("");
  const [accountHolder, setAccountHolder] = useState("");
  const [accountNumber, setAccountNumber] = useState("");

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [sum, setts, pays, recs, pouts, banks] = await Promise.all([
        vendorDebtService.getSummary(),
        vendorDebtService.listSettlements({ limit: 30 }),
        vendorDebtService.listPayables({ limit: 30 }),
        vendorDebtService.listReceivables({ limit: 30 }),
        vendorDebtService.listPayouts({ limit: 30 }),
        vendorDebtService.listBankAccounts(),
      ]);
      setSummary(sum);
      setSettlements(setts.items || []);
      setPayables(pays.items || []);
      setReceivables(recs.items || []);
      setPayouts(pouts.items || []);
      setBankAccounts(banks || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể tải dữ liệu đối soát & công nợ."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  const handleConfirmSettlement = (s: KaggriVendorSettlement) => {
    Alert.alert(
      "Xác nhận bảng kê đối soát",
      `Đồng ý số liệu thực nhận ${formatVND(toVndNumber(s.netPayableVnd))} cho kỳ ${formatDate(s.periodStart)} – ${formatDate(s.periodEnd)}?`,
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Xác nhận",
          onPress: async () => {
            try {
              await vendorDebtService.confirmSettlement(s.id, s.revision);
              Alert.alert("Đã xác nhận", "Bảng kê đối soát đã được xác nhận.");
              await loadAll(true);
            } catch (err) {
              Alert.alert(
                "Lỗi xác nhận",
                err instanceof Error ? err.message : "Vui lòng thử lại."
              );
            }
          },
        },
      ]
    );
  };

  const handleSubmitDispute = async () => {
    if (!disputeTarget || !disputeReason.trim()) {
      Alert.alert("Thiếu lý do", "Vui lòng nhập lý do chênh lệch.");
      return;
    }
    setSubmitting(true);
    try {
      await vendorDebtService.disputeSettlement(disputeTarget.id, {
        revision: disputeTarget.revision,
        reason: disputeReason.trim(),
      });
      setDisputeTarget(null);
      setDisputeReason("");
      Alert.alert("Đã gửi phản hồi", "Yêu cầu kiểm tra chênh lệch đã được ghi nhận.");
      await loadAll(true);
    } catch (err) {
      Alert.alert(
        "Lỗi gửi phản hồi",
        err instanceof Error ? err.message : "Vui lòng thử lại."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddBankAccount = async () => {
    if (!bankName.trim() || !accountHolder.trim() || !accountNumber.trim()) {
      Alert.alert("Thiếu thông tin", "Vui lòng nhập đầy đủ ngân hàng, chủ TK và số TK.");
      return;
    }
    setSubmitting(true);
    try {
      await vendorDebtService.createBankAccount({
        bankName: bankName.trim(),
        accountHolder: accountHolder.trim(),
        accountNumber: accountNumber.trim(),
        isDefault: bankAccounts.length === 0,
      });
      setBankModalOpen(false);
      setBankName("");
      setAccountHolder("");
      setAccountNumber("");
      Alert.alert("Thành công", "Đã thêm tài khoản ngân hàng nhận chi trả.");
      await loadAll(true);
    } catch (err) {
      Alert.alert(
        "Không thể thêm tài khoản",
        err instanceof Error ? err.message : "Vui lòng kiểm tra lại số tài khoản."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 12) }]}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn} hitSlop={6}>
          <MaterialIcons name="arrow-back" size={22} color={colors.dark} />
        </Pressable>
        <Text style={styles.headerTitle}>Công nợ & Đối soát</Text>
        <Pressable onPress={() => loadAll(true)} style={styles.iconBtn} hitSlop={6}>
          <MaterialIcons name="refresh" size={20} color={colors.dark} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.centerBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.primaryBtn} onPress={() => loadAll()}>
            <Text style={styles.primaryBtnText}>Thử lại</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: insets.bottom + 28 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadAll(true)}
              tintColor={colors.green}
              colors={[colors.green]}
            />
          }
        >
          {/* Summary Hero */}
          <View style={styles.heroCard}>
            <Text style={styles.heroEyebrow}>KHẢ DỤNG ĐỐI SOÁT (AP)</Text>
            <Text style={styles.heroAmount}>
              {formatVND(toVndNumber(summary?.availableNet))}
            </Text>
            <View style={styles.metricsRow}>
              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>Khách đang nợ (AR)</Text>
                <Text style={styles.metricValue}>
                  {formatVND(toVndNumber(summary?.vendorReceivableOutstanding))}
                </Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>Tạm giữ (Hold)</Text>
                <Text style={styles.metricValue}>
                  {formatVND(toVndNumber(summary?.heldNet))}
                </Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>Đã nhận tháng này</Text>
                <Text style={styles.metricValue}>
                  {formatVND(toVndNumber(summary?.paidOutThisMonth))}
                </Text>
              </View>
            </View>

            <View style={styles.heroActions}>
              <Pressable
                style={styles.heroWhiteBtn}
                onPress={() => router.push("/vendor/credit" as any)}
              >
                <Text style={styles.heroWhiteText}>Tín dụng & Gia hạn</Text>
              </Pressable>
              <Pressable
                style={styles.heroOutlineBtn}
                onPress={() => router.push("/vendor/payment-policy" as any)}
              >
                <Text style={styles.heroOutlineText}>Chính sách TT</Text>
              </Pressable>
            </View>
          </View>

          {/* Tabs */}
          <View style={styles.tabRow}>
            {(
              [
                { k: "settlements", label: `Đối soát (${settlements.length})` },
                { k: "debts", label: `AP/AR (${payables.length + receivables.length})` },
                { k: "payouts", label: `Chi trả & NH (${payouts.length})` },
              ] as const
            ).map((t) => {
              const active = tab === t.k;
              return (
                <Pressable
                  key={t.k}
                  onPress={() => setTab(t.k)}
                  style={[styles.tabPill, active && styles.tabPillActive]}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {tab === "settlements" ? (
            settlements.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>Chưa có bảng kê đối soát nào.</Text>
              </View>
            ) : (
              settlements.map((s) => {
                const canReview =
                  s.status === "UNDER_REVIEW" ||
                  s.allowedActions?.includes("CONFIRM");
                return (
                  <View key={s.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.cardTitle}>
                        Kỳ {formatDate(s.periodStart)} – {formatDate(s.periodEnd)}
                      </Text>
                      <Text style={styles.statusText}>{s.status}</Text>
                    </View>
                    <View style={styles.rowBetween}>
                      <Text style={styles.subText}>Thực nhận (Net)</Text>
                      <Text style={styles.valBold}>
                        {formatVND(toVndNumber(s.netPayableVnd))}
                      </Text>
                    </View>
                    <View style={styles.rowBetween}>
                      <Text style={styles.subText}>Đã chi / Còn lại</Text>
                      <Text style={styles.subText}>
                        {formatVND(toVndNumber(s.paidAmountVnd))} /{" "}
                        {formatVND(toVndNumber(s.remainingPayableVnd))}
                      </Text>
                    </View>
                    {s.vendorDisputeReason ? (
                      <Text style={styles.errNote}>
                        Khiếu nại: {s.vendorDisputeReason}
                      </Text>
                    ) : null}
                    {canReview ? (
                      <View style={styles.actionRow}>
                        <Pressable
                          style={styles.outlineBtn}
                          onPress={() => {
                            setDisputeTarget(s);
                            setDisputeReason("");
                          }}
                        >
                          <Text style={[styles.outlineText, { color: colors.danger }]}>
                            Phản hồi lệch
                          </Text>
                        </Pressable>
                        <Pressable
                          style={styles.primaryBtn}
                          onPress={() => handleConfirmSettlement(s)}
                        >
                          <Text style={styles.primaryBtnText}>Xác nhận số liệu</Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                );
              })
            )
          ) : null}

          {tab === "debts" ? (
            <View style={{ gap: 10 }}>
              <Text style={styles.sectionHeading}>
                Khoản phải thu từ khách mua ({receivables.length})
              </Text>
              {receivables.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>Chưa có khoản phải thu AR.</Text>
                </View>
              ) : (
                receivables.map((r) => (
                  <View key={r.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.cardTitle}>
                        Đơn #{r.vendorOrderNumber || r.vendorOrderId.slice(0, 8)}
                      </Text>
                      <Text style={styles.statusText}>{r.dueStatus}</Text>
                    </View>
                    <View style={styles.rowBetween}>
                      <Text style={styles.subText}>Còn nợ</Text>
                      <Text style={styles.valBold}>
                        {formatVND(toVndNumber(r.outstandingAmountVnd))}
                      </Text>
                    </View>
                    <Text style={styles.subText}>Hạn thanh toán: {formatDate(r.dueAt)}</Text>
                  </View>
                ))
              )}

              <Text style={styles.sectionHeading}>
                Khoản phải trả từ sàn ({payables.length})
              </Text>
              {payables.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>Chưa có khoản phải trả AP.</Text>
                </View>
              ) : (
                payables.map((p) => (
                  <View key={p.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.cardTitle}>
                        Đơn #{p.vendorOrderNumber || p.vendorOrderId.slice(0, 8)}
                      </Text>
                      <Text style={styles.statusText}>
                        {p.status || p.recordStatus || "OPEN"}
                      </Text>
                    </View>
                    <View style={styles.rowBetween}>
                      <Text style={styles.subText}>Còn phải chi</Text>
                      <Text style={styles.valBold}>
                        {formatVND(toVndNumber(p.outstandingAmountVnd))}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          ) : null}

          {tab === "payouts" ? (
            <View style={{ gap: 10 }}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionHeading}>Tài khoản nhận chi trả</Text>
                <Pressable
                  style={styles.smallAddBtn}
                  onPress={() => setBankModalOpen(true)}
                >
                  <Text style={styles.smallAddText}>+ Thêm TK</Text>
                </Pressable>
              </View>
              {bankAccounts.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>Chưa có tài khoản ngân hàng.</Text>
                </View>
              ) : (
                bankAccounts.map((b) => (
                  <View key={b.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.cardTitle}>{b.bankName}</Text>
                      {b.isDefault ? (
                        <Text style={styles.statusText}>Mặc định</Text>
                      ) : null}
                    </View>
                    <Text style={styles.subText}>
                      {b.accountHolder} · {b.maskedAccountNumber}
                    </Text>
                  </View>
                ))
              )}

              <Text style={styles.sectionHeading}>Lịch sử lệnh chi trả</Text>
              {payouts.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>Chưa có lệnh chi trả nào.</Text>
                </View>
              ) : (
                payouts.map((po) => (
                  <View key={po.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.valBold}>
                        {formatVND(toVndNumber(po.amountVnd))}
                      </Text>
                      <Text style={styles.statusText}>{po.status}</Text>
                    </View>
                    <Text style={styles.subText}>
                      {formatDateTime(po.paidAt || po.createdAt)}
                      {po.externalReference ? ` · Ref: ${po.externalReference}` : ""}
                    </Text>
                  </View>
                ))
              )}
            </View>
          ) : null}
        </ScrollView>
      )}

      {/* Dispute Settlement Modal */}
      <Modal
        visible={Boolean(disputeTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setDisputeTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Phản hồi chênh lệch đối soát</Text>
            <TextInput
              style={[styles.input, { minHeight: 80, textAlignVertical: "top" }]}
              multiline
              value={disputeReason}
              onChangeText={setDisputeReason}
              placeholder="Mô tả chi tiết khoản chênh lệch..."
            />
            <View style={styles.actionRow}>
              <Pressable
                style={styles.outlineBtn}
                onPress={() => setDisputeTarget(null)}
              >
                <Text style={styles.outlineText}>Hủy</Text>
              </Pressable>
              <Pressable
                style={[styles.primaryBtn, submitting && { opacity: 0.6 }]}
                disabled={submitting}
                onPress={handleSubmitDispute}
              >
                <Text style={styles.primaryBtnText}>Gửi phản hồi</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Add Bank Account Modal */}
      <Modal
        visible={bankModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setBankModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Thêm tài khoản nhận chi trả</Text>
            <TextInput
              style={styles.input}
              value={bankName}
              onChangeText={setBankName}
              placeholder="Tên ngân hàng (VD: Vietcombank)"
            />
            <TextInput
              style={styles.input}
              value={accountHolder}
              onChangeText={setAccountHolder}
              placeholder="Tên chủ tài khoản"
            />
            <TextInput
              style={styles.input}
              value={accountNumber}
              onChangeText={setAccountNumber}
              placeholder="Số tài khoản"
            />
            <View style={styles.actionRow}>
              <Pressable
                style={styles.outlineBtn}
                onPress={() => setBankModalOpen(false)}
              >
                <Text style={styles.outlineText}>Hủy</Text>
              </Pressable>
              <Pressable
                style={[styles.primaryBtn, submitting && { opacity: 0.6 }]}
                disabled={submitting}
                onPress={handleAddBankAccount}
              >
                <Text style={styles.primaryBtnText}>Lưu tài khoản</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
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
  centerBox: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: 12 },
  errorText: { fontSize: fontSize.sm, color: colors.error, textAlign: "center" },
  scroll: { padding: spacing.gutter, gap: 12 },
  heroCard: {
    backgroundColor: colors.dark,
    borderRadius: borderRadius.lg,
    padding: 16,
    gap: 10,
  },
  heroEyebrow: { fontSize: 11, fontWeight: fontWeight.bold, color: colors.primaryFixedDim, letterSpacing: 0.8 },
  heroAmount: { fontSize: 26, fontWeight: fontWeight.bold, color: colors.white },
  metricsRow: { flexDirection: "row", gap: 8 },
  metricBox: { flex: 1, backgroundColor: "rgba(255,255,255,0.08)", borderRadius: borderRadius.md, padding: 8, gap: 2 },
  metricLabel: { fontSize: 10, color: colors.primaryFixedDim },
  metricValue: { fontSize: 12, fontWeight: fontWeight.bold, color: colors.white },
  heroActions: { flexDirection: "row", gap: 8, marginTop: 4 },
  heroWhiteBtn: {
    flex: 1,
    backgroundColor: colors.white,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
    alignItems: "center",
  },
  heroWhiteText: { fontSize: 12, fontWeight: fontWeight.bold, color: colors.dark },
  heroOutlineBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.4)",
    paddingVertical: 10,
    borderRadius: borderRadius.md,
    alignItems: "center",
  },
  heroOutlineText: { fontSize: 12, fontWeight: fontWeight.bold, color: colors.white },
  tabRow: { flexDirection: "row", gap: 8 },
  tabPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.panel,
    alignItems: "center",
  },
  tabPillActive: { backgroundColor: colors.green, borderColor: colors.green },
  tabText: { fontSize: 11, fontWeight: fontWeight.bold, color: colors.onSurfaceVariant },
  tabTextActive: { color: colors.white },
  sectionHeading: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.dark },
  emptyCard: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 20,
    alignItems: "center",
  },
  emptyText: { fontSize: fontSize.sm, color: colors.muted },
  card: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 6,
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  cardTitle: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.dark, flex: 1 },
  statusText: { fontSize: 11, fontWeight: fontWeight.bold, color: colors.green },
  subText: { fontSize: 12, color: colors.onSurfaceVariant },
  valBold: { fontSize: 13, fontWeight: fontWeight.bold, color: colors.dark },
  errNote: { fontSize: 11, color: colors.danger },
  actionRow: { flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 6 },
  outlineBtn: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.bg,
  },
  outlineText: { fontSize: 12, fontWeight: fontWeight.bold, color: colors.dark },
  primaryBtn: {
    backgroundColor: colors.green,
    borderRadius: borderRadius.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  primaryBtnText: { fontSize: 12, fontWeight: fontWeight.bold, color: colors.white },
  smallAddBtn: {
    backgroundColor: colors.greenSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.md,
  },
  smallAddText: { fontSize: 12, fontWeight: fontWeight.bold, color: colors.green },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    padding: 16,
    gap: 10,
  },
  modalTitle: { fontSize: fontSize.md, fontWeight: fontWeight.bold, color: colors.dark },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: fontSize.sm,
    color: colors.dark,
    backgroundColor: colors.bg,
  },
});
