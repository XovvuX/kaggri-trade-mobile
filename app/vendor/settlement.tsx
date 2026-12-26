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
import { getStatusLabelVi } from "@/utils/labels";

type TabKey = "settlements" | "debts" | "payouts";
type DebtSubTab = "receivables" | "payables";
type SettStatusFilter = "ALL" | "UNDER_REVIEW" | "FINALIZED" | "PAID";
type RecStatusFilter = "ALL" | "OVERDUE" | "OPEN" | "CLOSED";
type PayStatusFilter = "ALL" | "OPEN" | "HELD" | "FINALIZED_UNPAID" | "PAID";
type PayoutStatusFilter = "ALL" | "PROCESSING" | "SUCCEEDED" | "FAILED";

type SettlementRow =
  | { key: string; kind: "settlement"; item: KaggriVendorSettlement }
  | { key: string; kind: "receivable"; item: KaggriReceivable }
  | { key: string; kind: "payable"; item: KaggriVendorPayable }
  | { key: string; kind: "payout"; item: KaggriVendorPayout };

const PAGE_SIZE = 20;

function buildReceivableParams(filter: RecStatusFilter, page: number) {
  if (filter === "OVERDUE") {
    return { page, limit: PAGE_SIZE, dueStatus: "OVERDUE" };
  }
  if (filter === "OPEN" || filter === "CLOSED") {
    return { page, limit: PAGE_SIZE, status: filter };
  }
  return { page, limit: PAGE_SIZE };
}

export default function VendorSettlementScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [tab, setTab] = useState<TabKey>("settlements");
  const [debtSubTab, setDebtSubTab] = useState<DebtSubTab>("receivables");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterLoading, setFilterLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [summary, setSummary] = useState<KaggriVendorDebtSummary | null>(null);
  const [settlements, setSettlements] = useState<KaggriVendorSettlement[]>([]);
  const [settTotal, setSettTotal] = useState(0);
  const [payables, setPayables] = useState<KaggriVendorPayable[]>([]);
  const [payTotal, setPayTotal] = useState(0);
  const [receivables, setReceivables] = useState<KaggriReceivable[]>([]);
  const [recTotal, setRecTotal] = useState(0);
  const [payouts, setPayouts] = useState<KaggriVendorPayout[]>([]);
  const [payoutTotal, setPayoutTotal] = useState(0);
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

  // Filters
  const [settStatusFilter, setSettStatusFilter] = useState<SettStatusFilter>("ALL");
  const [recStatusFilter, setRecStatusFilter] = useState<RecStatusFilter>("ALL");
  const [payStatusFilter, setPayStatusFilter] = useState<PayStatusFilter>("ALL");
  const [payoutStatusFilter, setPayoutStatusFilter] =
    useState<PayoutStatusFilter>("ALL");

  // Pagination state
  const [settPage, setSettPage] = useState(1);
  const [settHasMore, setSettHasMore] = useState(false);
  const [recPage, setRecPage] = useState(1);
  const [recHasMore, setRecHasMore] = useState(false);
  const [payPage, setPayPage] = useState(1);
  const [payHasMore, setPayHasMore] = useState(false);
  const [payoutPage, setPayoutPage] = useState(1);
  const [payoutHasMore, setPayoutHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const settFilterRef = useRef(settStatusFilter);
  settFilterRef.current = settStatusFilter;
  const recFilterRef = useRef(recStatusFilter);
  recFilterRef.current = recStatusFilter;
  const payFilterRef = useRef(payStatusFilter);
  payFilterRef.current = payStatusFilter;
  const payoutFilterRef = useRef(payoutStatusFilter);
  payoutFilterRef.current = payoutStatusFilter;

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [sumRes, settsRes, paysRes, recsRes, poutsRes, banksRes] =
        await Promise.allSettled([
          vendorDebtService.getSummary(),
          vendorDebtService.listSettlements({
            page: 1,
            limit: PAGE_SIZE,
            status: settFilterRef.current !== "ALL" ? settFilterRef.current : undefined,
          }),
          vendorDebtService.listPayables({
            page: 1,
            limit: PAGE_SIZE,
            status: payFilterRef.current !== "ALL" ? payFilterRef.current : undefined,
          }),
          vendorDebtService.listReceivables(
            buildReceivableParams(recFilterRef.current, 1)
          ),
          vendorDebtService.listPayouts({
            page: 1,
            limit: PAGE_SIZE,
            status:
              payoutFilterRef.current !== "ALL" ? payoutFilterRef.current : undefined,
          }),
          vendorDebtService.listBankAccounts(),
        ]);

      if (sumRes.status === "fulfilled") setSummary(sumRes.value);
      if (settsRes.status === "fulfilled") {
        const items = settsRes.value.items || [];
        const total = settsRes.value.total ?? items.length;
        setSettlements(items);
        setSettTotal(total);
        setSettPage(1);
        setSettHasMore(items.length >= PAGE_SIZE && items.length < total);
      }
      if (paysRes.status === "fulfilled") {
        const items = paysRes.value.items || [];
        const total = paysRes.value.total ?? items.length;
        setPayables(items);
        setPayTotal(total);
        setPayPage(1);
        setPayHasMore(items.length >= PAGE_SIZE && items.length < total);
      }
      if (recsRes.status === "fulfilled") {
        const items = recsRes.value.items || [];
        const total = recsRes.value.total ?? items.length;
        setReceivables(items);
        setRecTotal(total);
        setRecPage(1);
        setRecHasMore(items.length >= PAGE_SIZE && items.length < total);
      }
      if (poutsRes.status === "fulfilled") {
        const items = poutsRes.value.items || [];
        const total = poutsRes.value.total ?? items.length;
        setPayouts(items);
        setPayoutTotal(total);
        setPayoutPage(1);
        setPayoutHasMore(items.length >= PAGE_SIZE && items.length < total);
      }
      if (banksRes.status === "fulfilled") setBankAccounts(banksRes.value || []);
      if (
        sumRes.status === "rejected" &&
        settsRes.status === "rejected" &&
        paysRes.status === "rejected"
      ) {
        const err = sumRes.reason;
        setError(
          err instanceof Error
            ? err.message
            : "Không thể tải dữ liệu đối soát & công nợ."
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

  // Server-side filter re-fetch for Settlements
  useEffect(() => {
    if (loading) return;
    let active = true;
    setFilterLoading(true);
    vendorDebtService
      .listSettlements({
        page: 1,
        limit: PAGE_SIZE,
        status: settStatusFilter !== "ALL" ? settStatusFilter : undefined,
      })
      .then((res) => {
        if (!active) return;
        const items = res.items || [];
        const total = res.total ?? items.length;
        setSettlements(items);
        setSettTotal(total);
        setSettPage(1);
        setSettHasMore(items.length >= PAGE_SIZE && items.length < total);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setFilterLoading(false);
      });
    return () => {
      active = false;
    };
  }, [settStatusFilter]);

  // Server-side filter re-fetch for Receivables
  useEffect(() => {
    if (loading) return;
    let active = true;
    setFilterLoading(true);
    vendorDebtService
      .listReceivables(buildReceivableParams(recStatusFilter, 1))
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
  }, [recStatusFilter]);

  // Server-side filter re-fetch for Payables
  useEffect(() => {
    if (loading) return;
    let active = true;
    setFilterLoading(true);
    vendorDebtService
      .listPayables({
        page: 1,
        limit: PAGE_SIZE,
        status: payStatusFilter !== "ALL" ? payStatusFilter : undefined,
      })
      .then((res) => {
        if (!active) return;
        const items = res.items || [];
        const total = res.total ?? items.length;
        setPayables(items);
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
  }, [payStatusFilter]);

  // Server-side filter re-fetch for Payouts
  useEffect(() => {
    if (loading) return;
    let active = true;
    setFilterLoading(true);
    vendorDebtService
      .listPayouts({
        page: 1,
        limit: PAGE_SIZE,
        status: payoutStatusFilter !== "ALL" ? payoutStatusFilter : undefined,
      })
      .then((res) => {
        if (!active) return;
        const items = res.items || [];
        const total = res.total ?? items.length;
        setPayouts(items);
        setPayoutTotal(total);
        setPayoutPage(1);
        setPayoutHasMore(items.length >= PAGE_SIZE && items.length < total);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setFilterLoading(false);
      });
    return () => {
      active = false;
    };
  }, [payoutStatusFilter]);

  const handleLoadMore = useCallback(async () => {
    if (loading || filterLoading || loadingMore) return;

    if (tab === "settlements" && settHasMore) {
      setLoadingMore(true);
      try {
        const nextPage = settPage + 1;
        const res = await vendorDebtService.listSettlements({
          page: nextPage,
          limit: PAGE_SIZE,
          status: settStatusFilter !== "ALL" ? settStatusFilter : undefined,
        });
        const batch = res.items || [];
        const total = res.total ?? 0;
        setSettlements((prev) => {
          const seen = new Set(prev.map((x) => x.id));
          const merged = [...prev, ...batch.filter((x) => !seen.has(x.id))];
          setSettHasMore(
            batch.length >= PAGE_SIZE && merged.length < (total || merged.length + 1)
          );
          return merged;
        });
        setSettPage(nextPage);
      } catch {
        // Keep current list on transient error
      } finally {
        setLoadingMore(false);
      }
    } else if (tab === "debts" && debtSubTab === "receivables" && recHasMore) {
      setLoadingMore(true);
      try {
        const nextPage = recPage + 1;
        const res = await vendorDebtService.listReceivables(
          buildReceivableParams(recStatusFilter, nextPage)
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
        // Keep current list on transient error
      } finally {
        setLoadingMore(false);
      }
    } else if (tab === "debts" && debtSubTab === "payables" && payHasMore) {
      setLoadingMore(true);
      try {
        const nextPage = payPage + 1;
        const res = await vendorDebtService.listPayables({
          page: nextPage,
          limit: PAGE_SIZE,
          status: payStatusFilter !== "ALL" ? payStatusFilter : undefined,
        });
        const batch = res.items || [];
        const total = res.total ?? 0;
        setPayables((prev) => {
          const seen = new Set(prev.map((x) => x.id));
          const merged = [...prev, ...batch.filter((x) => !seen.has(x.id))];
          setPayHasMore(
            batch.length >= PAGE_SIZE && merged.length < (total || merged.length + 1)
          );
          return merged;
        });
        setPayPage(nextPage);
      } catch {
        // Keep current list on transient error
      } finally {
        setLoadingMore(false);
      }
    } else if (tab === "payouts" && payoutHasMore) {
      setLoadingMore(true);
      try {
        const nextPage = payoutPage + 1;
        const res = await vendorDebtService.listPayouts({
          page: nextPage,
          limit: PAGE_SIZE,
          status: payoutStatusFilter !== "ALL" ? payoutStatusFilter : undefined,
        });
        const batch = res.items || [];
        const total = res.total ?? 0;
        setPayouts((prev) => {
          const seen = new Set(prev.map((x) => x.id));
          const merged = [...prev, ...batch.filter((x) => !seen.has(x.id))];
          setPayoutHasMore(
            batch.length >= PAGE_SIZE && merged.length < (total || merged.length + 1)
          );
          return merged;
        });
        setPayoutPage(nextPage);
      } catch {
        // Keep current list on transient error
      } finally {
        setLoadingMore(false);
      }
    }
  }, [
    tab,
    debtSubTab,
    loading,
    filterLoading,
    loadingMore,
    settHasMore,
    settPage,
    settStatusFilter,
    recHasMore,
    recPage,
    recStatusFilter,
    payHasMore,
    payPage,
    payStatusFilter,
    payoutHasMore,
    payoutPage,
    payoutStatusFilter,
  ]);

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

  const listRows = useMemo<SettlementRow[]>(() => {
    if (tab === "settlements") {
      return settlements.map((item) => ({
        key: `sett-${item.id}`,
        kind: "settlement",
        item,
      }));
    }
    if (tab === "debts") {
      if (debtSubTab === "receivables") {
        return receivables.map((item) => ({
          key: `rec-${item.id}`,
          kind: "receivable",
          item,
        }));
      }
      return payables.map((item) => ({
        key: `pay-${item.id}`,
        kind: "payable",
        item,
      }));
    }
    return payouts.map((item) => ({
      key: `pout-${item.id}`,
      kind: "payout",
      item,
    }));
  }, [tab, debtSubTab, settlements, receivables, payables, payouts]);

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
              {/* Summary Hero */}
              <View style={styles.heroCard}>
                <Text style={styles.heroEyebrow}>TIỀN SẴN SÀNG ĐỐI SOÁT</Text>
                <Text style={styles.heroAmount}>
                  {formatVND(toVndNumber(summary?.availableNet))}
                </Text>
                <View style={styles.metricsRow}>
                  <View style={styles.metricBox}>
                    <Text style={styles.metricLabel}>Khách đang nợ</Text>
                    <Text style={styles.metricValue}>
                      {formatVND(toVndNumber(summary?.vendorReceivableOutstanding))}
                    </Text>
                  </View>
                  <View style={styles.metricBox}>
                    <Text style={styles.metricLabel}>Đang tạm giữ</Text>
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
                    <Text style={styles.heroOutlineText}>Chính sách thanh toán</Text>
                  </Pressable>
                </View>
              </View>

              {/* Main Tabs */}
              <View style={styles.tabRow}>
                {(
                  [
                    { k: "settlements", label: `Đối soát (${settTotal})` },
                    { k: "debts", label: `Công nợ (${recTotal + payTotal})` },
                    { k: "payouts", label: `Chi trả & NH (${payoutTotal})` },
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

              {/* Sub-filters per tab */}
              {tab === "settlements" ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6 }}
                >
                  {(
                    [
                      { key: "ALL", label: "Tất cả" },
                      { key: "UNDER_REVIEW", label: "Chờ xác nhận" },
                      { key: "FINALIZED", label: "Đã chốt số liệu" },
                      { key: "PAID", label: "Đã chi trả" },
                    ] as const
                  ).map((f) => {
                    const active = settStatusFilter === f.key;
                    return (
                      <Pressable
                        key={f.key}
                        onPress={() => setSettStatusFilter(f.key)}
                        style={[
                          styles.filterChip,
                          active && styles.filterChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            active && styles.filterChipTextActive,
                          ]}
                        >
                          {f.label}
                          {active ? ` (${settTotal})` : ""}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}

              {tab === "debts" ? (
                <View style={{ gap: 8 }}>
                  <View style={styles.tabRow}>
                    <Pressable
                      onPress={() => setDebtSubTab("receivables")}
                      style={[
                        styles.subSegmentBtn,
                        debtSubTab === "receivables" && styles.subSegmentBtnActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.subSegmentText,
                          debtSubTab === "receivables" &&
                            styles.subSegmentTextActive,
                        ]}
                      >
                        Khách đang nợ ({recTotal})
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setDebtSubTab("payables")}
                      style={[
                        styles.subSegmentBtn,
                        debtSubTab === "payables" && styles.subSegmentBtnActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.subSegmentText,
                          debtSubTab === "payables" && styles.subSegmentTextActive,
                        ]}
                      >
                        Sàn cần chi ({payTotal})
                      </Text>
                    </Pressable>
                  </View>

                  {debtSubTab === "receivables" ? (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 6 }}
                    >
                      {(
                        [
                          { key: "ALL", label: "Tất cả" },
                          { key: "OVERDUE", label: "Quá hạn" },
                          { key: "OPEN", label: "Chưa thanh toán" },
                          { key: "CLOSED", label: "Đã tất toán" },
                        ] as const
                      ).map((f) => {
                        const active = recStatusFilter === f.key;
                        return (
                          <Pressable
                            key={f.key}
                            onPress={() => setRecStatusFilter(f.key)}
                            style={[
                              styles.filterChip,
                              active && styles.filterChipActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.filterChipText,
                                active && styles.filterChipTextActive,
                              ]}
                            >
                              {f.label}
                              {active ? ` (${recTotal})` : ""}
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
                          { key: "ALL", label: "Tất cả" },
                          { key: "OPEN", label: "Chờ đối soát" },
                          { key: "HELD", label: "Đang tạm giữ" },
                          { key: "FINALIZED_UNPAID", label: "Đã chốt · Chờ chi" },
                          { key: "PAID", label: "Đã chi trả" },
                        ] as const
                      ).map((f) => {
                        const active = payStatusFilter === f.key;
                        return (
                          <Pressable
                            key={f.key}
                            onPress={() => setPayStatusFilter(f.key)}
                            style={[
                              styles.filterChip,
                              active && styles.filterChipActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.filterChipText,
                                active && styles.filterChipTextActive,
                              ]}
                            >
                              {f.label}
                              {active ? ` (${payTotal})` : ""}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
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
                      <Text style={styles.smallAddText}>+ Thêm tài khoản</Text>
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

                  <Text style={styles.sectionHeading}>
                    Lịch sử lệnh chi trả ({payoutTotal})
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 6 }}
                  >
                    {(
                      [
                        { key: "ALL", label: "Tất cả" },
                        { key: "PROCESSING", label: "Đang xử lý" },
                        { key: "SUCCEEDED", label: "Thành công" },
                        { key: "FAILED", label: "Thất bại" },
                      ] as const
                    ).map((f) => {
                      const active = payoutStatusFilter === f.key;
                      return (
                        <Pressable
                          key={f.key}
                          onPress={() => setPayoutStatusFilter(f.key)}
                          style={[
                            styles.filterChip,
                            active && styles.filterChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.filterChipText,
                              active && styles.filterChipTextActive,
                            ]}
                          >
                            {f.label}
                            {active ? ` (${payoutTotal})` : ""}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}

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
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                {tab === "settlements"
                  ? "Chưa có bảng kê đối soát nào."
                  : tab === "debts"
                  ? debtSubTab === "receivables"
                    ? "Chưa có khoản khách đang nợ."
                    : "Chưa có khoản sàn cần chi."
                  : "Chưa có lệnh chi trả nào."}
              </Text>
            </View>
          }
          renderItem={({ item: row }) => {
            if (row.kind === "settlement") {
              const s = row.item;
              const canReview =
                s.status === "UNDER_REVIEW" ||
                s.allowedActions?.includes("CONFIRM");
              return (
                <View style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>
                      Kỳ {formatDate(s.periodStart)} – {formatDate(s.periodEnd)}
                    </Text>
                    <Text style={styles.statusText}>{getStatusLabelVi(s.status)}</Text>
                  </View>
                  <View style={styles.rowBetween}>
                    <Text style={styles.subText}>Thực nhận</Text>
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
            }

            if (row.kind === "receivable") {
              const r = row.item;
              return (
                <View style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>
                      Đơn #{r.vendorOrderNumber || r.vendorOrderId.slice(0, 8)}
                    </Text>
                    <Text style={styles.statusText}>
                      {getStatusLabelVi(r.dueStatus)}
                    </Text>
                  </View>
                  <View style={styles.rowBetween}>
                    <Text style={styles.subText}>Còn nợ</Text>
                    <Text style={styles.valBold}>
                      {formatVND(toVndNumber(r.outstandingAmountVnd))}
                    </Text>
                  </View>
                  <Text style={styles.subText}>
                    Hạn thanh toán: {formatDate(r.dueAt)}
                  </Text>
                </View>
              );
            }

            if (row.kind === "payable") {
              const p = row.item;
              return (
                <View style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>
                      Đơn #{p.vendorOrderNumber || p.vendorOrderId.slice(0, 8)}
                    </Text>
                    <Text style={styles.statusText}>
                      {getStatusLabelVi(p.status || p.recordStatus || "OPEN")}
                    </Text>
                  </View>
                  <View style={styles.rowBetween}>
                    <Text style={styles.subText}>Còn phải chi</Text>
                    <Text style={styles.valBold}>
                      {formatVND(toVndNumber(p.outstandingAmountVnd))}
                    </Text>
                  </View>
                </View>
              );
            }

            const po = row.item;
            return (
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.valBold}>
                    {formatVND(toVndNumber(po.amountVnd))}
                  </Text>
                  <Text style={styles.statusText}>
                    {getStatusLabelVi(po.status)}
                  </Text>
                </View>
                <Text style={styles.subText}>
                  {formatDateTime(po.paidAt || po.createdAt)}
                  {po.externalReference ? ` · Mã giao dịch: ${po.externalReference}` : ""}
                </Text>
              </View>
            );
          }}
        />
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
  heroEyebrow: {
    fontSize: 11,
    fontWeight: fontWeight.bold,
    color: colors.primaryFixedDim,
    letterSpacing: 0.8,
  },
  heroAmount: { fontSize: 26, fontWeight: fontWeight.bold, color: colors.white },
  metricsRow: { flexDirection: "row", gap: 8 },
  metricBox: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: borderRadius.md,
    padding: 8,
    gap: 2,
  },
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
  subSegmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    alignItems: "center",
  },
  subSegmentBtnActive: {
    borderColor: colors.green,
    backgroundColor: colors.greenSoft,
  },
  subSegmentText: {
    fontSize: 12,
    fontWeight: fontWeight.semibold,
    color: colors.onSurfaceVariant,
  },
  subSegmentTextActive: {
    color: colors.green,
    fontWeight: fontWeight.bold,
  },
  filterChip: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: borderRadius.md,
    paddingHorizontal: 11,
    paddingVertical: 6,
    backgroundColor: colors.panel,
  },
  filterChipActive: {
    borderColor: colors.green,
    backgroundColor: colors.greenSoft,
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: fontWeight.bold,
    color: colors.onSurfaceVariant,
  },
  filterChipTextActive: { color: colors.green },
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
