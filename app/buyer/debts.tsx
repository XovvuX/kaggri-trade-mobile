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
import { creditService, debtService } from "@/services";
import {
  toVndNumber,
  type KaggriBuyerCreditAccount,
  type KaggriBuyerDebtsSummary,
  type KaggriCreditApplication,
  type KaggriDebtPayment,
  type KaggriExtensionRequest,
  type KaggriReceivable,
} from "@/services/api";
import {
  formatDate,
  formatDateTime,
  formatVND,
  getPaymentModeLabel,
} from "@/utils";

type TabKey = "receivables" | "payments" | "credit";

function getDueStatusBadge(dueStatus: string): {
  label: string;
  bg: string;
  text: string;
} {
  switch (dueStatus) {
    case "OVERDUE":
      return { label: "Quá hạn", bg: colors.badgeRedBg, text: colors.danger };
    case "DUE_TODAY":
      return {
        label: "Đến hạn hôm nay",
        bg: colors.badgeAmberBg,
        text: colors.badgeAmberText,
      };
    case "PAID":
      return { label: "Đã tất toán", bg: colors.greenSoft, text: colors.green };
    default:
      return {
        label: "Trong hạn",
        bg: colors.surfaceContainerLow,
        text: colors.onSurfaceVariant,
      };
  }
}

function getDebtPaymentStatusBadge(status: string): {
  label: string;
  bg: string;
  text: string;
} {
  switch (status) {
    case "SUCCEEDED":
      return { label: "Thành công", bg: colors.greenSoft, text: colors.green };
    case "FAILED":
    case "REVERSED":
      return {
        label: status === "REVERSED" ? "Đã hoàn tác" : "Thất bại",
        bg: colors.badgeRedBg,
        text: colors.danger,
      };
    case "UNKNOWN":
      return {
        label: "Chờ đối soát",
        bg: colors.badgeAmberBg,
        text: colors.badgeAmberText,
      };
    default:
      return {
        label: "Đang chờ",
        bg: colors.badgeAmberBg,
        text: colors.badgeAmberText,
      };
  }
}

function getCreditStatusLabel(status: string): string {
  switch (status) {
    case "ACTIVE":
      return "Đang hoạt động";
    case "PENDING_ACCEPTANCE":
      return "Chờ chấp nhận chính sách";
    case "SUSPENDED":
      return "Đang tạm khóa";
    case "EXPIRED":
      return "Hết hiệu lực";
    case "NONE":
      return "Chưa cấp hạn mức";
    default:
      return status;
  }
}

export default function BuyerDebtsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [tab, setTab] = useState<TabKey>("receivables");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [summary, setSummary] = useState<KaggriBuyerDebtsSummary | null>(null);
  const [receivables, setReceivables] = useState<KaggriReceivable[]>([]);
  const [payments, setPayments] = useState<KaggriDebtPayment[]>([]);
  const [creditAccounts, setCreditAccounts] = useState<KaggriBuyerCreditAccount[]>([]);
  const [applications, setApplications] = useState<KaggriCreditApplication[]>([]);
  const [extensions, setExtensions] = useState<KaggriExtensionRequest[]>([]);
  const [acceptingVendorId, setAcceptingVendorId] = useState<string | null>(null);

  // Extension modal
  const [extTarget, setExtTarget] = useState<KaggriReceivable | null>(null);
  const [extDays, setExtDays] = useState("7");
  const [extReason, setExtReason] = useState("");
  const [extSubmitting, setExtSubmitting] = useState(false);

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [sum, rec, pay, accs, apps, exts] = await Promise.all([
        debtService.getSummary(),
        debtService.listDebts({ limit: 50 }),
        debtService.listPayments({ limit: 30 }),
        creditService.listBuyerCreditAccounts().catch(() => []),
        creditService.listBuyerApplications().catch(() => []),
        debtService.listExtensions().catch(() => []),
      ]);
      setSummary(sum);
      setReceivables(rec.items || []);
      setPayments(pay.items || []);
      setCreditAccounts(accs);
      setApplications(apps);
      setExtensions(exts);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không thể tải dữ liệu công nợ."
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

  const vendorNameMap = React.useMemo(() => {
    const map = new Map<string, string>();
    summary?.byVendor.forEach((v) => {
      if (v.vendorName) map.set(v.vendorId, v.vendorName);
    });
    creditAccounts.forEach((a) => {
      if (a.vendorName) map.set(a.vendorId, a.vendorName);
    });
    return map;
  }, [summary, creditAccounts]);

  const handleAcceptPolicy = async (acc: KaggriBuyerCreditAccount) => {
    if (!acc.policy) return;
    Alert.alert(
      "Chấp nhận chính sách tín dụng",
      `Xác nhận đồng ý hạn mức ${formatVND(acc.policy.creditLimitVnd)} (kỳ hạn ${acc.policy.termDays} ngày) từ ${acc.vendorName || "Nhà cung cấp"}?`,
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Đồng ý & Kích hoạt",
          onPress: async () => {
            setAcceptingVendorId(acc.vendorId);
            try {
              await creditService.acceptPolicy({
                vendorId: acc.vendorId,
                policyVersionId: acc.policy!.id,
                version: acc.version,
                accepted: true,
              });
              Alert.alert("Thành công", "Đã kích hoạt hạn mức mua chịu.");
              await loadAll(true);
            } catch (err) {
              Alert.alert(
                "Lỗi",
                err instanceof Error
                  ? err.message
                  : "Không thể chấp nhận chính sách."
              );
            } finally {
              setAcceptingVendorId(null);
            }
          },
        },
      ]
    );
  };

  const handleSubmitExtension = async () => {
    if (!extTarget) return;
    const days = parseInt(extDays, 10);
    if (!Number.isFinite(days) || days < 1 || days > 90) {
      Alert.alert("Số ngày không hợp lệ", "Vui lòng nhập số ngày từ 1 đến 90.");
      return;
    }
    if (!extReason.trim()) {
      Alert.alert("Thiếu lý do", "Vui lòng nhập lý do xin gia hạn.");
      return;
    }
    const baseTime = Math.max(
      Date.now(),
      new Date(extTarget.dueAt).getTime()
    );
    const requestedDueAt = new Date(
      baseTime + days * 24 * 60 * 60 * 1000
    ).toISOString();

    setExtSubmitting(true);
    try {
      await debtService.requestExtension(extTarget.id, {
        requestedDueAt,
        reason: extReason.trim(),
        version: extTarget.version,
      });
      setExtTarget(null);
      setExtReason("");
      Alert.alert("Đã gửi yêu cầu", "Yêu cầu gia hạn công nợ đã được gửi.");
      await loadAll(true);
    } catch (err) {
      Alert.alert(
        "Không thể gửi yêu cầu",
        err instanceof Error ? err.message : "Vui lòng thử lại."
      );
    } finally {
      setExtSubmitting(false);
    }
  };

  const handlePollPayment = async (paymentId: string) => {
    try {
      const updated = await debtService.getPaymentDetail(paymentId);
      Alert.alert(
        "Trạng thái giao dịch",
        `Giao dịch hiện ở trạng thái: ${getDebtPaymentStatusBadge(updated.status).label}`
      );
      await loadAll(true);
    } catch (err) {
      Alert.alert(
        "Lỗi kiểm tra",
        err instanceof Error ? err.message : "Không thể kiểm tra trạng thái."
      );
    }
  };

  const totalOutstanding = toVndNumber(summary?.totalOutstanding);
  const totalOverdue = toVndNumber(summary?.totalOverdue);
  const availableCredit = toVndNumber(summary?.availableCredit);
  const paidThisMonth = toVndNumber(summary?.paidThisMonth);

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 12) }]}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(buyer)/profile"))}
          style={styles.iconBtn}
          hitSlop={6}
        >
          <MaterialIcons name="arrow-back" size={22} color={colors.dark} />
        </Pressable>
        <Text style={styles.headerTitle}>Công nợ & Hạn mức</Text>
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
          {/* Summary Card */}
          <View style={styles.summaryCard}>
            <Text style={styles.summaryEyebrow}>TỔNG DƯ NỢ PHẢI TRẢ</Text>
            <Text style={styles.summaryTotal}>{formatVND(totalOutstanding)}</Text>
            <View style={styles.summaryGrid}>
              <View style={styles.summaryMetric}>
                <Text style={styles.metricLabel}>Quá hạn</Text>
                <Text
                  style={[
                    styles.metricValue,
                    totalOverdue > 0 && { color: "#FCA5A5" },
                  ]}
                >
                  {formatVND(totalOverdue)}
                </Text>
              </View>
              <View style={styles.summaryMetric}>
                <Text style={styles.metricLabel}>Hạn mức khả dụng</Text>
                <Text style={styles.metricValue}>{formatVND(availableCredit)}</Text>
              </View>
              <View style={styles.summaryMetric}>
                <Text style={styles.metricLabel}>Đã trả tháng này</Text>
                <Text style={styles.metricValue}>{formatVND(paidThisMonth)}</Text>
              </View>
            </View>

            <View style={styles.summaryActions}>
              <Pressable
                style={styles.ctaWhiteBtn}
                onPress={() => router.push("/buyer/debt-payment" as any)}
              >
                <MaterialIcons name="payments" size={16} color={colors.dark} />
                <Text style={styles.ctaWhiteText}>Thanh toán nợ</Text>
              </Pressable>
              <Pressable
                style={styles.ctaOutlineBtn}
                onPress={() => router.push("/buyer/credit-application" as any)}
              >
                <MaterialIcons name="add-card" size={16} color={colors.white} />
                <Text style={styles.ctaOutlineText}>Xin hạn mức</Text>
              </Pressable>
            </View>
          </View>

          {/* Tabs */}
          <View style={styles.tabRow}>
            {(
              [
                { key: "receivables", label: `Khoản nợ (${receivables.length})` },
                { key: "payments", label: `Lịch sử trả (${payments.length})` },
                { key: "credit", label: `Hạn mức (${creditAccounts.length})` },
              ] as const
            ).map((t) => {
              const active = tab === t.key;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => setTab(t.key)}
                  style={[styles.tabPill, active && styles.tabPillActive]}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {tab === "receivables" ? (
            receivables.length === 0 ? (
              <View style={styles.emptyCard}>
                <MaterialIcons name="check-circle-outline" size={32} color={colors.green} />
                <Text style={styles.emptyTitle}>Không có khoản công nợ nào</Text>
                <Text style={styles.emptySub}>
                  Các khoản mua chịu hoặc đặt cọc sau khi nghiệm thu sẽ xuất hiện tại đây.
                </Text>
              </View>
            ) : (
              receivables.map((rec) => {
                const badge = getDueStatusBadge(rec.dueStatus);
                const outstanding = toVndNumber(rec.outstandingAmountVnd);
                const collectable = toVndNumber(rec.collectableAmountVnd);
                const vendorName =
                  vendorNameMap.get(rec.creditorVendorId) || "Nhà cung cấp";
                return (
                  <View key={rec.id} style={styles.itemCard}>
                    <View style={styles.itemHead}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemTitle} numberOfLines={1}>
                          {vendorName}
                        </Text>
                        <Text style={styles.itemSub}>
                          Đơn #{rec.vendorOrderNumber || rec.vendorOrderId.slice(0, 8)} ·{" "}
                          {getPaymentModeLabel(rec.paymentMode)}
                        </Text>
                      </View>
                      <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                        <Text style={[styles.badgeText, { color: badge.text }]}>
                          {badge.label}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.kvRow}>
                      <Text style={styles.kvLabel}>Số nợ còn lại</Text>
                      <Text style={styles.kvBold}>{formatVND(outstanding)}</Text>
                    </View>
                    <View style={styles.kvRow}>
                      <Text style={styles.kvLabel}>Hạn thanh toán</Text>
                      <Text style={styles.kvVal}>{formatDate(rec.dueAt)}</Text>
                    </View>

                    {rec.recordStatus === "OPEN" && collectable > 0 ? (
                      <View style={styles.cardActions}>
                        <Pressable
                          style={styles.smallOutlineBtn}
                          onPress={() => setExtTarget(rec)}
                        >
                          <Text style={styles.smallOutlineText}>Xin gia hạn</Text>
                        </Pressable>
                        <Pressable
                          style={styles.smallPrimaryBtn}
                          onPress={() =>
                            router.push(
                              `/buyer/debt-payment?vendorId=${rec.creditorVendorId}&receivableId=${rec.id}&purpose=${
                                rec.paymentMode === "DEPOSIT_ON_RECEIPT"
                                  ? "RECEIPT_BALANCE"
                                  : "DEBT_COLLECTION"
                              }` as any
                            )
                          }
                        >
                          <Text style={styles.smallPrimaryText}>Trả khoản này</Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                );
              })
            )
          ) : null}

          {tab === "payments" ? (
            payments.length === 0 ? (
              <View style={styles.emptyCard}>
                <MaterialIcons name="receipt-long" size={32} color={colors.muted} />
                <Text style={styles.emptyTitle}>Chưa có giao dịch trả nợ</Text>
              </View>
            ) : (
              payments.map((p) => {
                const badge = getDebtPaymentStatusBadge(p.status);
                const vendorName = vendorNameMap.get(p.vendorId) || "Nhà cung cấp";
                return (
                  <View key={p.id} style={styles.itemCard}>
                    <View style={styles.itemHead}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemTitle} numberOfLines={1}>
                          {vendorName}
                        </Text>
                        <Text style={styles.itemSub}>
                          {p.provider} · {p.strategy} · {formatDateTime(p.createdAt)}
                        </Text>
                      </View>
                      <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                        <Text style={[styles.badgeText, { color: badge.text }]}>
                          {badge.label}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.kvRow}>
                      <Text style={styles.kvLabel}>Số tiền thanh toán</Text>
                      <Text style={styles.kvBold}>
                        {formatVND(toVndNumber(p.amountVnd))}
                      </Text>
                    </View>
                    {p.failureReason ? (
                      <Text style={styles.errHint}>{p.failureReason}</Text>
                    ) : null}
                    {(p.status === "PENDING" || p.status === "UNKNOWN") ? (
                      <View style={styles.cardActions}>
                        <Pressable
                          style={styles.smallOutlineBtn}
                          onPress={() => handlePollPayment(p.id)}
                        >
                          <Text style={styles.smallOutlineText}>Kiểm tra trạng thái</Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                );
              })
            )
          ) : null}

          {tab === "credit" ? (
            <View style={{ gap: 10 }}>
              {creditAccounts.length === 0 ? (
                <View style={styles.emptyCard}>
                  <MaterialIcons name="credit-score" size={32} color={colors.muted} />
                  <Text style={styles.emptyTitle}>Chưa có tài khoản hạn mức</Text>
                  <Text style={styles.emptySub}>
                    Bạn có thể gửi hồ sơ đăng ký hạn mức mua chịu tới nhà cung cấp.
                  </Text>
                </View>
              ) : (
                creditAccounts.map((acc) => {
                  const canAccept =
                    acc.allowedActions.includes("ACCEPT_POLICY") &&
                    Boolean(acc.policy);
                  return (
                    <View key={acc.id || acc.vendorId} style={styles.itemCard}>
                      <View style={styles.itemHead}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.itemTitle}>
                            {acc.vendorName || acc.vendorId}
                          </Text>
                          <Text style={styles.itemSub}>
                            {getCreditStatusLabel(acc.status)}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.kvRow}>
                        <Text style={styles.kvLabel}>Hạn mức được cấp</Text>
                        <Text style={styles.kvBold}>
                          {formatVND(acc.creditLimitVnd)}
                        </Text>
                      </View>
                      <View style={styles.kvRow}>
                        <Text style={styles.kvLabel}>Khả dụng</Text>
                        <Text style={[styles.kvBold, { color: colors.green }]}>
                          {formatVND(acc.availableCreditVnd)}
                        </Text>
                      </View>
                      {acc.policy ? (
                        <View style={styles.kvRow}>
                          <Text style={styles.kvLabel}>Kỳ hạn thanh toán</Text>
                          <Text style={styles.kvVal}>
                            {acc.policy.termDays} ngày sau nghiệm thu
                          </Text>
                        </View>
                      ) : null}
                      {canAccept ? (
                        <Pressable
                          style={[
                            styles.smallPrimaryBtn,
                            { alignSelf: "flex-end", marginTop: 6 },
                            acceptingVendorId === acc.vendorId && { opacity: 0.6 },
                          ]}
                          disabled={acceptingVendorId === acc.vendorId}
                          onPress={() => handleAcceptPolicy(acc)}
                        >
                          <Text style={styles.smallPrimaryText}>
                            Chấp nhận chính sách
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  );
                })
              )}

              {applications.length > 0 ? (
                <View style={styles.sectionBlock}>
                  <Text style={styles.sectionHeading}>Hồ sơ xin hạn mức</Text>
                  {applications.map((app) => (
                    <View key={app.id} style={styles.itemCard}>
                      <View style={styles.itemHead}>
                        <Text style={styles.itemTitle}>
                          {app.vendorName || app.vendorId}
                        </Text>
                        <Text style={styles.kvVal}>{app.status}</Text>
                      </View>
                      <Text style={styles.itemSub}>
                        Đề nghị: {formatVND(app.requestedLimitVnd)} · {app.purpose}
                      </Text>
                      {app.reviewReason ? (
                        <Text style={styles.errHint}>Ghi chú: {app.reviewReason}</Text>
                      ) : null}
                    </View>
                  ))}
                </View>
              ) : null}

              {extensions.length > 0 ? (
                <View style={styles.sectionBlock}>
                  <Text style={styles.sectionHeading}>Lịch sử xin gia hạn</Text>
                  {extensions.map((ext) => (
                    <View key={ext.id} style={styles.itemCard}>
                      <View style={styles.itemHead}>
                        <Text style={styles.itemTitle}>
                          Gia hạn đến {formatDate(ext.requestedDueAt)}
                        </Text>
                        <Text style={styles.kvVal}>{ext.status}</Text>
                      </View>
                      <Text style={styles.itemSub}>{ext.reason}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}
        </ScrollView>
      )}

      {/* Extension Request Modal */}
      <Modal
        visible={Boolean(extTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setExtTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Xin gia hạn công nợ</Text>
            <Text style={styles.itemSub}>
              Hạn hiện tại: {formatDate(extTarget?.dueAt)} · Còn nợ{" "}
              {formatVND(toVndNumber(extTarget?.outstandingAmountVnd))}
            </Text>
            <Text style={styles.inputLabel}>Số ngày xin gia hạn thêm</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              value={extDays}
              onChangeText={setExtDays}
              placeholder="Ví dụ: 7"
            />
            <Text style={styles.inputLabel}>Lý do xin gia hạn</Text>
            <TextInput
              style={[styles.input, { minHeight: 72, textAlignVertical: "top" }]}
              multiline
              value={extReason}
              onChangeText={setExtReason}
              placeholder="Nhập lý do cụ thể..."
            />
            <View style={styles.cardActions}>
              <Pressable
                style={styles.smallOutlineBtn}
                onPress={() => setExtTarget(null)}
              >
                <Text style={styles.smallOutlineText}>Hủy</Text>
              </Pressable>
              <Pressable
                style={[styles.smallPrimaryBtn, extSubmitting && { opacity: 0.6 }]}
                disabled={extSubmitting}
                onPress={handleSubmitExtension}
              >
                <Text style={styles.smallPrimaryText}>
                  {extSubmitting ? "Đang gửi..." : "Gửi yêu cầu"}
                </Text>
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
  headerTitle: {
    fontFamily: serifFont,
    fontSize: 18,
    color: colors.dark,
  },
  centerBox: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: 12 },
  errorText: { fontSize: fontSize.sm, color: colors.error, textAlign: "center" },
  primaryBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
  },
  primaryBtnText: { color: colors.onPrimary, fontWeight: fontWeight.bold },
  scroll: { padding: spacing.gutter, gap: 12 },
  summaryCard: {
    backgroundColor: colors.dark,
    borderRadius: borderRadius.lg,
    padding: 16,
    gap: 10,
  },
  summaryEyebrow: {
    fontSize: 11,
    fontWeight: fontWeight.bold,
    color: colors.primaryFixedDim,
    letterSpacing: 0.8,
  },
  summaryTotal: {
    fontSize: 26,
    fontWeight: fontWeight.bold,
    color: colors.white,
  },
  summaryGrid: { flexDirection: "row", gap: 8 },
  summaryMetric: { flex: 1, backgroundColor: "rgba(255,255,255,0.08)", borderRadius: borderRadius.md, padding: 8, gap: 2 },
  metricLabel: { fontSize: 10, color: colors.primaryFixedDim },
  metricValue: { fontSize: 12, fontWeight: fontWeight.bold, color: colors.white },
  summaryActions: { flexDirection: "row", gap: 10, marginTop: 4 },
  ctaWhiteBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: colors.white,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
  },
  ctaWhiteText: { fontSize: 12, fontWeight: fontWeight.bold, color: colors.dark },
  ctaOutlineBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.4)",
    paddingVertical: 10,
    borderRadius: borderRadius.md,
  },
  ctaOutlineText: { fontSize: 12, fontWeight: fontWeight.bold, color: colors.white },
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
  emptyCard: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 24,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.dark },
  emptySub: { fontSize: fontSize.xs, color: colors.muted, textAlign: "center" },
  itemCard: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 8,
  },
  itemHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 },
  itemTitle: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.dark },
  itemSub: { fontSize: 12, color: colors.onSurfaceVariant },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: fontWeight.bold },
  kvRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  kvLabel: { fontSize: 12, color: colors.onSurfaceVariant },
  kvVal: { fontSize: 12, fontWeight: fontWeight.semibold, color: colors.dark },
  kvBold: { fontSize: 13, fontWeight: fontWeight.bold, color: colors.dark },
  errHint: { fontSize: 11, color: colors.danger },
  cardActions: { flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 4 },
  smallOutlineBtn: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: colors.bg,
  },
  smallOutlineText: { fontSize: 12, fontWeight: fontWeight.bold, color: colors.dark },
  smallPrimaryBtn: {
    backgroundColor: colors.green,
    borderRadius: borderRadius.md,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  smallPrimaryText: { fontSize: 12, fontWeight: fontWeight.bold, color: colors.white },
  sectionBlock: { gap: 8, marginTop: 6 },
  sectionHeading: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.dark },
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
  inputLabel: { fontSize: 12, fontWeight: fontWeight.semibold, color: colors.dark },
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
