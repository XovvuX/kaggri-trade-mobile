import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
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
import {
  getProviderLabelVi,
  getStatusLabelVi,
  getStrategyLabelVi,
} from "@/utils/labels";

type TabKey = "receivables" | "payments" | "credit";
type DebtFilterKey = "ALL" | "OVERDUE" | "OPEN" | "CLOSED";
type PayFilterKey = "ALL" | "SUCCEEDED" | "PENDING" | "FAILED";
type CreditFilterKey = "ALL" | "PENDING_ACCEPTANCE" | "ACTIVE" | "SUSPENDED";

type DebtScreenRow =
  | { key: string; kind: "receivable"; item: KaggriReceivable }
  | { key: string; kind: "payment"; item: KaggriDebtPayment }
  | { key: string; kind: "credit_account"; item: KaggriBuyerCreditAccount }
  | { key: string; kind: "credit_empty" }
  | { key: string; kind: "section_heading"; title: string }
  | { key: string; kind: "application"; item: KaggriCreditApplication }
  | { key: string; kind: "extension"; item: KaggriExtensionRequest };

const PAGE_SIZE = 20;

function getDueStatusBadge(
  dueStatus: string,
  recordStatus?: string
): {
  label: string;
  bg: string;
  text: string;
} {
  if (recordStatus === "CLOSED" || dueStatus === "SETTLED" || dueStatus === "PAID") {
    return { label: "Đã tất toán", bg: colors.greenSoft, text: colors.green };
  }
  switch (dueStatus) {
    case "OVERDUE":
      return { label: "Quá hạn", bg: colors.badgeRedBg, text: colors.danger };
    case "DUE_TODAY":
      return {
        label: "Đến hạn hôm nay",
        bg: colors.badgeAmberBg,
        text: colors.badgeAmberText,
      };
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
    case "EXPIRED":
      return {
        label: getStatusLabelVi(status),
        bg: colors.badgeRedBg,
        text: colors.danger,
      };
    case "UNKNOWN":
      return {
        label: "Đang đối soát",
        bg: colors.badgeAmberBg,
        text: colors.badgeAmberText,
      };
    default:
      return {
        label: "Đang chờ xử lý",
        bg: colors.badgeAmberBg,
        text: colors.badgeAmberText,
      };
  }
}

function buildReceivableQuery(filter: DebtFilterKey, page: number) {
  if (filter === "OVERDUE") {
    return { page, limit: PAGE_SIZE, dueStatus: "OVERDUE" };
  }
  if (filter === "OPEN") {
    return { page, limit: PAGE_SIZE, status: "OPEN" };
  }
  if (filter === "CLOSED") {
    return { page, limit: PAGE_SIZE, status: "CLOSED" };
  }
  return { page, limit: PAGE_SIZE };
}

function buildPaymentQuery(filter: PayFilterKey, page: number) {
  if (filter !== "ALL") {
    return { page, limit: PAGE_SIZE, status: filter };
  }
  return { page, limit: PAGE_SIZE };
}

export default function BuyerDebtsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [tab, setTab] = useState<TabKey>("receivables");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterLoading, setFilterLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [partialWarning, setPartialWarning] = useState<string | null>(null);

  const [summary, setSummary] = useState<KaggriBuyerDebtsSummary | null>(null);
  const [receivables, setReceivables] = useState<KaggriReceivable[]>([]);
  const [recTotal, setRecTotal] = useState(0);
  const [payments, setPayments] = useState<KaggriDebtPayment[]>([]);
  const [payTotal, setPayTotal] = useState(0);
  const [creditAccounts, setCreditAccounts] = useState<KaggriBuyerCreditAccount[]>([]);
  const [applications, setApplications] = useState<KaggriCreditApplication[]>([]);
  const [extensions, setExtensions] = useState<KaggriExtensionRequest[]>([]);
  const [acceptingVendorId, setAcceptingVendorId] = useState<string | null>(null);

  const [debtFilter, setDebtFilter] = useState<DebtFilterKey>("ALL");
  const [payFilter, setPayFilter] = useState<PayFilterKey>("ALL");
  const [creditFilter, setCreditFilter] = useState<CreditFilterKey>("ALL");

  const [recPage, setRecPage] = useState(1);
  const [recHasMore, setRecHasMore] = useState(false);
  const [payPage, setPayPage] = useState(1);
  const [payHasMore, setPayHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const debtFilterRef = useRef<DebtFilterKey>(debtFilter);
  debtFilterRef.current = debtFilter;
  const payFilterRef = useRef<PayFilterKey>(payFilter);
  payFilterRef.current = payFilter;

  // Extension modal
  const [extTarget, setExtTarget] = useState<KaggriReceivable | null>(null);
  const [extDays, setExtDays] = useState("7");
  const [extReason, setExtReason] = useState("");
  const [extSubmitting, setExtSubmitting] = useState(false);

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    setPartialWarning(null);
    try {
      const [sumRes, recRes, payRes, accsRes, appsRes, extsRes] =
        await Promise.allSettled([
          debtService.getSummary(),
          debtService.listDebts(buildReceivableQuery(debtFilterRef.current, 1)),
          debtService.listPayments(buildPaymentQuery(payFilterRef.current, 1)),
          creditService.listBuyerCreditAccounts(),
          creditService.listBuyerApplications(),
          debtService.listExtensions(),
        ]);

      if (
        sumRes.status === "rejected" &&
        recRes.status === "rejected" &&
        payRes.status === "rejected"
      ) {
        const reason = sumRes.reason;
        setError(
          reason instanceof Error
            ? reason.message
            : "Không thể tải dữ liệu công nợ."
        );
        return;
      }

      const failedSections: string[] = [];

      if (sumRes.status === "fulfilled") {
        setSummary(sumRes.value);
      } else {
        failedSections.push("tổng quan dư nợ");
      }

      if (recRes.status === "fulfilled") {
        const recItems = recRes.value.items || [];
        const total = recRes.value.total ?? recItems.length;
        setReceivables(recItems);
        setRecTotal(total);
        setRecPage(1);
        setRecHasMore(recItems.length >= PAGE_SIZE && recItems.length < total);
      } else {
        failedSections.push("danh sách khoản nợ");
      }

      if (payRes.status === "fulfilled") {
        const payItems = payRes.value.items || [];
        const total = payRes.value.total ?? payItems.length;
        setPayments(payItems);
        setPayTotal(total);
        setPayPage(1);
        setPayHasMore(payItems.length >= PAGE_SIZE && payItems.length < total);
      } else {
        failedSections.push("lịch sử trả nợ");
      }

      if (accsRes.status === "fulfilled") {
        setCreditAccounts(accsRes.value || []);
      } else {
        failedSections.push("tài khoản hạn mức");
      }

      if (appsRes.status === "fulfilled") {
        setApplications(appsRes.value || []);
      } else {
        failedSections.push("hồ sơ đăng ký hạn mức");
      }

      if (extsRes.status === "fulfilled") {
        setExtensions(extsRes.value || []);
      } else {
        failedSections.push("yêu cầu gia hạn");
      }

      if (failedSections.length > 0) {
        setPartialWarning(
          `Chưa tải được ${failedSections.join(", ")}. Bạn có thể kéo xuống để làm mới lại.`
        );
      }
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

  // Re-fetch page 1 from Backend whenever receivable status filter changes
  useEffect(() => {
    if (loading) return;
    let active = true;
    setFilterLoading(true);
    debtService
      .listDebts(buildReceivableQuery(debtFilter, 1))
      .then((res) => {
        if (!active) return;
        const items = res.items || [];
        const total = res.total ?? items.length;
        setReceivables(items);
        setRecTotal(total);
        setRecPage(1);
        setRecHasMore(items.length >= PAGE_SIZE && items.length < total);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setFilterLoading(false);
      });
    return () => {
      active = false;
    };
  }, [debtFilter]);

  // Re-fetch page 1 from Backend whenever payment status filter changes
  useEffect(() => {
    if (loading) return;
    let active = true;
    setFilterLoading(true);
    debtService
      .listPayments(buildPaymentQuery(payFilter, 1))
      .then((res) => {
        if (!active) return;
        const items = res.items || [];
        const total = res.total ?? items.length;
        setPayments(items);
        setPayTotal(total);
        setPayPage(1);
        setPayHasMore(items.length >= PAGE_SIZE && items.length < total);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setFilterLoading(false);
      });
    return () => {
      active = false;
    };
  }, [payFilter]);

  const handleLoadMore = useCallback(async () => {
    if (loading || filterLoading || loadingMore) return;
    if (tab === "receivables" && recHasMore) {
      setLoadingMore(true);
      try {
        const nextPage = recPage + 1;
        const res = await debtService.listDebts(
          buildReceivableQuery(debtFilter, nextPage)
        );
        const batch = res.items || [];
        const total = res.total ?? 0;
        setReceivables((prev) => {
          const seen = new Set(prev.map((x) => x.id));
          const merged = [...prev, ...batch.filter((x) => !seen.has(x.id))];
          setRecHasMore(
            batch.length >= PAGE_SIZE && merged.length < (total || merged.length + 1)
          );
          return merged;
        });
        setRecPage(nextPage);
      } catch {
        // Keep current items on transient load-more error
      } finally {
        setLoadingMore(false);
      }
    } else if (tab === "payments" && payHasMore) {
      setLoadingMore(true);
      try {
        const nextPage = payPage + 1;
        const res = await debtService.listPayments(
          buildPaymentQuery(payFilter, nextPage)
        );
        const batch = res.items || [];
        const total = res.total ?? 0;
        setPayments((prev) => {
          const seen = new Set(prev.map((x) => x.id));
          const merged = [...prev, ...batch.filter((x) => !seen.has(x.id))];
          setPayHasMore(
            batch.length >= PAGE_SIZE && merged.length < (total || merged.length + 1)
          );
          return merged;
        });
        setPayPage(nextPage);
      } catch {
        // Keep current items on transient load-more error
      } finally {
        setLoadingMore(false);
      }
    }
  }, [
    tab,
    loading,
    filterLoading,
    loadingMore,
    recHasMore,
    recPage,
    debtFilter,
    payHasMore,
    payPage,
    payFilter,
  ]);

  const vendorNameMap = useMemo(() => {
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

  const filteredCreditAccounts = useMemo(() => {
    if (creditFilter === "ALL") return creditAccounts;
    return creditAccounts.filter((acc) => acc.status === creditFilter);
  }, [creditAccounts, creditFilter]);

  const creditTabCounts = useMemo(() => {
    return {
      ALL: creditAccounts.length,
      PENDING_ACCEPTANCE: creditAccounts.filter(
        (a) => a.status === "PENDING_ACCEPTANCE"
      ).length,
      ACTIVE: creditAccounts.filter((a) => a.status === "ACTIVE").length,
      SUSPENDED: creditAccounts.filter((a) => a.status === "SUSPENDED").length,
    };
  }, [creditAccounts]);

  const listRows = useMemo<DebtScreenRow[]>(() => {
    if (tab === "receivables") {
      return receivables.map((item) => ({
        key: `rec-${item.id}`,
        kind: "receivable",
        item,
      }));
    }
    if (tab === "payments") {
      return payments.map((item) => ({
        key: `pay-${item.id}`,
        kind: "payment",
        item,
      }));
    }
    const rows: DebtScreenRow[] = [];
    if (filteredCreditAccounts.length === 0) {
      rows.push({ key: "credit-empty", kind: "credit_empty" });
    } else {
      filteredCreditAccounts.forEach((item) => {
        rows.push({
          key: `acc-${item.id || item.vendorId}`,
          kind: "credit_account",
          item,
        });
      });
    }
    if (applications.length > 0) {
      rows.push({
        key: "heading-apps",
        kind: "section_heading",
        title: `Hồ sơ xin hạn mức (${applications.length})`,
      });
      applications.forEach((item) => {
        rows.push({ key: `app-${item.id}`, kind: "application", item });
      });
    }
    if (extensions.length > 0) {
      rows.push({
        key: "heading-exts",
        kind: "section_heading",
        title: `Lịch sử xin gia hạn (${extensions.length})`,
      });
      extensions.forEach((item) => {
        rows.push({ key: `ext-${item.id}`, kind: "extension", item });
      });
    }
    return rows;
  }, [tab, receivables, payments, filteredCreditAccounts, applications, extensions]);

  const totalOutstanding = toVndNumber(summary?.totalOutstanding);
  const totalOverdue = toVndNumber(summary?.totalOverdue);
  const availableCredit = toVndNumber(summary?.availableCredit);
  const paidThisMonth = toVndNumber(summary?.paidThisMonth);

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 12) }]}>
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/(buyer)/profile")
          }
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
        <FlatList
          data={listRows}
          keyExtractor={(row) => row.key}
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
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.4}
          ListHeaderComponent={
            <View style={{ gap: 12 }}>
              {partialWarning ? (
                <View style={styles.warningStrip}>
                  <MaterialIcons
                    name="warning-amber"
                    size={16}
                    color={colors.badgeAmberText}
                  />
                  <Text style={styles.warningStripText}>{partialWarning}</Text>
                  <Pressable onPress={() => loadAll(true)} hitSlop={6}>
                    <Text style={styles.warningRetryText}>Tải lại</Text>
                  </Pressable>
                </View>
              ) : null}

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

              {/* Main Tabs */}
              <View style={styles.tabRow}>
                {(
                  [
                    { key: "receivables", label: `Khoản nợ (${recTotal})` },
                    { key: "payments", label: `Lịch sử trả (${payTotal})` },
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

              {/* Status Sub-tabs */}
              {tab === "receivables" ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6 }}
                >
                  {(
                    [
                      { key: "ALL", label: "Tất cả" },
                      { key: "OVERDUE", label: "Quá hạn" },
                      { key: "OPEN", label: "Chưa trả" },
                      { key: "CLOSED", label: "Đã tất toán" },
                    ] as const
                  ).map((f) => {
                    const active = debtFilter === f.key;
                    return (
                      <Pressable
                        key={f.key}
                        onPress={() => setDebtFilter(f.key)}
                        style={[
                          styles.smallOutlineBtn,
                          active && styles.filterChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.smallOutlineText,
                            active && { color: colors.green },
                          ]}
                        >
                          {f.label}
                          {active ? ` (${recTotal})` : ""}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : tab === "payments" ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6 }}
                >
                  {(
                    [
                      { key: "ALL", label: "Tất cả" },
                      { key: "SUCCEEDED", label: "Thành công" },
                      { key: "PENDING", label: "Đang chờ xử lý" },
                      { key: "FAILED", label: "Thất bại" },
                    ] as const
                  ).map((f) => {
                    const active = payFilter === f.key;
                    return (
                      <Pressable
                        key={f.key}
                        onPress={() => setPayFilter(f.key)}
                        style={[
                          styles.smallOutlineBtn,
                          active && styles.filterChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.smallOutlineText,
                            active && { color: colors.green },
                          ]}
                        >
                          {f.label}
                          {active ? ` (${payTotal})` : ""}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6 }}
                >
                  {(
                    [
                      { key: "ALL", label: `Tất cả (${creditTabCounts.ALL})` },
                      {
                        key: "PENDING_ACCEPTANCE",
                        label: `Chờ xác nhận (${creditTabCounts.PENDING_ACCEPTANCE})`,
                      },
                      {
                        key: "ACTIVE",
                        label: `Đang hoạt động (${creditTabCounts.ACTIVE})`,
                      },
                      {
                        key: "SUSPENDED",
                        label: `Tạm khóa (${creditTabCounts.SUSPENDED})`,
                      },
                    ] as const
                  ).map((f) => {
                    const active = creditFilter === f.key;
                    return (
                      <Pressable
                        key={f.key}
                        onPress={() => setCreditFilter(f.key)}
                        style={[
                          styles.smallOutlineBtn,
                          active && styles.filterChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.smallOutlineText,
                            active && { color: colors.green },
                          ]}
                        >
                          {f.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}

              {filterLoading ? (
                <View style={{ paddingVertical: 8, alignItems: "center" }}>
                  <ActivityIndicator size="small" color={colors.green} />
                </View>
              ) : null}
            </View>
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={{ paddingVertical: 14, alignItems: "center" }}>
                <ActivityIndicator size="small" color={colors.green} />
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            tab === "receivables" ? (
              <View style={styles.emptyCard}>
                <MaterialIcons
                  name="check-circle-outline"
                  size={32}
                  color={colors.green}
                />
                <Text style={styles.emptyTitle}>Không có khoản công nợ nào</Text>
                <Text style={styles.emptySub}>
                  Các khoản mua chịu hoặc đặt cọc sau khi nghiệm thu sẽ xuất hiện tại đây.
                </Text>
              </View>
            ) : (
              <View style={styles.emptyCard}>
                <MaterialIcons name="receipt-long" size={32} color={colors.muted} />
                <Text style={styles.emptyTitle}>Chưa có giao dịch trả nợ</Text>
              </View>
            )
          }
          renderItem={({ item: row }) => {
            if (row.kind === "receivable") {
              const rec = row.item;
              const badge = getDueStatusBadge(rec.dueStatus, rec.recordStatus);
              const outstanding = toVndNumber(rec.outstandingAmountVnd);
              const collectable = toVndNumber(rec.collectableAmountVnd);
              const vendorName =
                vendorNameMap.get(rec.creditorVendorId) || "Nhà cung cấp";
              return (
                <View style={styles.itemCard}>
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
            }

            if (row.kind === "payment") {
              const p = row.item;
              const badge = getDebtPaymentStatusBadge(p.status);
              const vendorName = vendorNameMap.get(p.vendorId) || "Nhà cung cấp";
              return (
                <View style={styles.itemCard}>
                  <View style={styles.itemHead}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle} numberOfLines={1}>
                        {vendorName}
                      </Text>
                      <Text style={styles.itemSub}>
                        {getProviderLabelVi(p.provider)} ·{" "}
                        {getStrategyLabelVi(p.strategy)} · {formatDateTime(p.createdAt)}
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
                  {p.status === "PENDING" || p.status === "UNKNOWN" ? (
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
            }

            if (row.kind === "credit_empty") {
              return (
                <View style={styles.emptyCard}>
                  <MaterialIcons name="credit-score" size={32} color={colors.muted} />
                  <Text style={styles.emptyTitle}>Chưa có tài khoản hạn mức</Text>
                  <Text style={styles.emptySub}>
                    Bạn có thể gửi hồ sơ đăng ký hạn mức mua chịu tới nhà cung cấp.
                  </Text>
                </View>
              );
            }

            if (row.kind === "credit_account") {
              const acc = row.item;
              const canAccept =
                acc.allowedActions.includes("ACCEPT_POLICY") && Boolean(acc.policy);
              return (
                <View style={styles.itemCard}>
                  <View style={styles.itemHead}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>
                        {acc.vendorName || "Nhà cung cấp"}
                      </Text>
                      <Text style={styles.itemSub}>
                        {getStatusLabelVi(acc.status)}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.kvRow}>
                    <Text style={styles.kvLabel}>Hạn mức được cấp</Text>
                    <Text style={styles.kvBold}>{formatVND(acc.creditLimitVnd)}</Text>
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
            }

            if (row.kind === "section_heading") {
              return <Text style={styles.sectionHeading}>{row.title}</Text>;
            }

            if (row.kind === "application") {
              const app = row.item;
              return (
                <View style={styles.itemCard}>
                  <View style={styles.itemHead}>
                    <Text style={styles.itemTitle}>
                      {app.vendorName || vendorNameMap.get(app.vendorId) || "Nhà cung cấp"}
                    </Text>
                    <Text style={styles.kvVal}>{getStatusLabelVi(app.status)}</Text>
                  </View>
                  <Text style={styles.itemSub}>
                    Đề nghị: {formatVND(app.requestedLimitVnd)} · {app.purpose}
                  </Text>
                  {app.reviewReason ? (
                    <Text style={styles.errHint}>Ghi chú: {app.reviewReason}</Text>
                  ) : null}
                </View>
              );
            }

            const ext = row.item;
            return (
              <View style={styles.itemCard}>
                <View style={styles.itemHead}>
                  <Text style={styles.itemTitle}>
                    Gia hạn đến {formatDate(ext.requestedDueAt)}
                  </Text>
                  <Text style={styles.kvVal}>{getStatusLabelVi(ext.status)}</Text>
                </View>
                <Text style={styles.itemSub}>{ext.reason}</Text>
              </View>
            );
          }}
        />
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
  warningStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.badgeAmberBg,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  warningStripText: {
    flex: 1,
    fontSize: 12,
    color: colors.badgeAmberText,
    lineHeight: 17,
  },
  warningRetryText: {
    fontSize: 12,
    fontWeight: fontWeight.bold,
    color: colors.dark,
  },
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
  summaryMetric: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: borderRadius.md,
    padding: 8,
    gap: 2,
  },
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
  filterChipActive: {
    borderColor: colors.green,
    backgroundColor: colors.greenSoft,
  },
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
  itemHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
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
  sectionHeading: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: colors.dark,
    marginTop: 6,
  },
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
