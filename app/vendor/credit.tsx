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
  Switch,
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
import { vendorCreditService, vendorDebtService } from "@/services";
import {
  toVndNumber,
  type KaggriVendorCreditAccount,
  type KaggriVendorCreditApplication,
  type KaggriVendorExtensionRequest,
} from "@/services/api";
import { formatDate, formatVND } from "@/utils";
import { getStatusLabelVi } from "@/utils/labels";

type TabKey = "applications" | "accounts" | "extensions";
type AppStatusFilter = "ALL" | "SUBMITTED" | "UNDER_REVIEW" | "APPROVED" | "REJECTED";
type AccStatusFilter = "ALL" | "PENDING_ACCEPTANCE" | "ACTIVE" | "SUSPENDED" | "EXPIRED";
type ExtStatusFilter = "ALL" | "SUBMITTED" | "APPROVED" | "REJECTED";

type CreditRow =
  | { key: string; kind: "application"; item: KaggriVendorCreditApplication }
  | { key: string; kind: "account"; item: KaggriVendorCreditAccount }
  | { key: string; kind: "extension"; item: KaggriVendorExtensionRequest };

const PAGE_SIZE = 20;

export default function VendorCreditScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [tab, setTab] = useState<TabKey>("applications");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterLoading, setFilterLoading] = useState(false);

  const [applications, setApplications] = useState<KaggriVendorCreditApplication[]>([]);
  const [appTotal, setAppTotal] = useState(0);
  const [accounts, setAccounts] = useState<KaggriVendorCreditAccount[]>([]);
  const [accTotal, setAccTotal] = useState(0);
  const [extensions, setExtensions] = useState<KaggriVendorExtensionRequest[]>([]);
  const [extTotal, setExtTotal] = useState(0);

  // Approve application modal
  const [approveTarget, setApproveTarget] =
    useState<KaggriVendorCreditApplication | null>(null);
  const [creditLimit, setCreditLimit] = useState("50000000");
  const [minUpfrontPct, setMinUpfrontPct] = useState("20");
  const [minDepositPct, setMinDepositPct] = useState("30");
  const [termDays, setTermDays] = useState("30");
  const [allowDeposit, setAllowDeposit] = useState(true);
  const [allowPartial, setAllowPartial] = useState(true);
  const [allowFull, setAllowFull] = useState(false);
  const [overdueBlock, setOverdueBlock] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);

  // Reason modal (reject app / suspend or reactivate account / approve or reject extension)
  const [reasonModal, setReasonModal] = useState<{
    title: string;
    subtitle: string;
    confirmLabel: string;
    onConfirm: (reason: string) => Promise<void>;
  } | null>(null);
  const [reasonText, setReasonText] = useState("");

  const [appStatusFilter, setAppStatusFilter] = useState<AppStatusFilter>("ALL");
  const [accStatusFilter, setAccStatusFilter] = useState<AccStatusFilter>("ALL");
  const [extStatusFilter, setExtStatusFilter] = useState<ExtStatusFilter>("ALL");

  const [appPage, setAppPage] = useState(1);
  const [appHasMore, setAppHasMore] = useState(false);
  const [accPage, setAccPage] = useState(1);
  const [accHasMore, setAccHasMore] = useState(false);
  const [extPage, setExtPage] = useState(1);
  const [extHasMore, setExtHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const appFilterRef = useRef(appStatusFilter);
  appFilterRef.current = appStatusFilter;
  const accFilterRef = useRef(accStatusFilter);
  accFilterRef.current = accStatusFilter;
  const extFilterRef = useRef(extStatusFilter);
  extFilterRef.current = extStatusFilter;

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [appsRes, accsRes, extsRes] = await Promise.allSettled([
        vendorCreditService.listApplications({
          page: 1,
          limit: PAGE_SIZE,
          status: appFilterRef.current !== "ALL" ? appFilterRef.current : undefined,
        }),
        vendorCreditService.listAccounts({
          page: 1,
          limit: PAGE_SIZE,
          status: accFilterRef.current !== "ALL" ? accFilterRef.current : undefined,
        }),
        vendorDebtService.listExtensions({
          page: 1,
          limit: PAGE_SIZE,
          status: extFilterRef.current !== "ALL" ? extFilterRef.current : undefined,
        }),
      ]);
      if (appsRes.status === "fulfilled") {
        const items = appsRes.value.items || [];
        const total = appsRes.value.total ?? items.length;
        setApplications(items);
        setAppTotal(total);
        setAppPage(1);
        setAppHasMore(items.length >= PAGE_SIZE && items.length < total);
      }
      if (accsRes.status === "fulfilled") {
        const items = accsRes.value.items || [];
        const total = accsRes.value.total ?? items.length;
        setAccounts(items);
        setAccTotal(total);
        setAccPage(1);
        setAccHasMore(items.length >= PAGE_SIZE && items.length < total);
      }
      if (extsRes.status === "fulfilled") {
        const items = extsRes.value.items || [];
        const total = extsRes.value.total ?? items.length;
        setExtensions(items);
        setExtTotal(total);
        setExtPage(1);
        setExtHasMore(items.length >= PAGE_SIZE && items.length < total);
      }
      if (
        appsRes.status === "rejected" &&
        accsRes.status === "rejected" &&
        extsRes.status === "rejected"
      ) {
        const firstErr = appsRes.reason;
        Alert.alert(
          "Lỗi tải dữ liệu",
          firstErr instanceof Error
            ? firstErr.message
            : "Không thể tải danh sách tín dụng."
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

  // Server-side filter re-fetch for Applications
  useEffect(() => {
    if (loading) return;
    let active = true;
    setFilterLoading(true);
    vendorCreditService
      .listApplications({
        page: 1,
        limit: PAGE_SIZE,
        status: appStatusFilter !== "ALL" ? appStatusFilter : undefined,
      })
      .then((res) => {
        if (!active) return;
        const items = res.items || [];
        const total = res.total ?? items.length;
        setApplications(items);
        setAppTotal(total);
        setAppPage(1);
        setAppHasMore(items.length >= PAGE_SIZE && items.length < total);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setFilterLoading(false);
      });
    return () => {
      active = false;
    };
  }, [appStatusFilter]);

  // Server-side filter re-fetch for Accounts
  useEffect(() => {
    if (loading) return;
    let active = true;
    setFilterLoading(true);
    vendorCreditService
      .listAccounts({
        page: 1,
        limit: PAGE_SIZE,
        status: accStatusFilter !== "ALL" ? accStatusFilter : undefined,
      })
      .then((res) => {
        if (!active) return;
        const items = res.items || [];
        const total = res.total ?? items.length;
        setAccounts(items);
        setAccTotal(total);
        setAccPage(1);
        setAccHasMore(items.length >= PAGE_SIZE && items.length < total);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setFilterLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accStatusFilter]);

  // Server-side filter re-fetch for Extensions
  useEffect(() => {
    if (loading) return;
    let active = true;
    setFilterLoading(true);
    vendorDebtService
      .listExtensions({
        page: 1,
        limit: PAGE_SIZE,
        status: extStatusFilter !== "ALL" ? extStatusFilter : undefined,
      })
      .then((res) => {
        if (!active) return;
        const items = res.items || [];
        const total = res.total ?? items.length;
        setExtensions(items);
        setExtTotal(total);
        setExtPage(1);
        setExtHasMore(items.length >= PAGE_SIZE && items.length < total);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setFilterLoading(false);
      });
    return () => {
      active = false;
    };
  }, [extStatusFilter]);

  const loadMoreActiveTab = useCallback(async () => {
    if (loading || filterLoading || loadingMore) return;
    if (tab === "applications" && appHasMore) {
      setLoadingMore(true);
      try {
        const nextPage = appPage + 1;
        const res = await vendorCreditService.listApplications({
          page: nextPage,
          limit: PAGE_SIZE,
          status: appStatusFilter !== "ALL" ? appStatusFilter : undefined,
        });
        const batch = res.items || [];
        const total = res.total ?? 0;
        setApplications((prev) => {
          const seen = new Set(prev.map((x) => x.id));
          const merged = [...prev, ...batch.filter((x) => !seen.has(x.id))];
          setAppHasMore(
            batch.length >= PAGE_SIZE && merged.length < (total || merged.length + 1)
          );
          return merged;
        });
        setAppPage(nextPage);
      } catch {
        // Keep current list on transient load-more error
      } finally {
        setLoadingMore(false);
      }
    } else if (tab === "accounts" && accHasMore) {
      setLoadingMore(true);
      try {
        const nextPage = accPage + 1;
        const res = await vendorCreditService.listAccounts({
          page: nextPage,
          limit: PAGE_SIZE,
          status: accStatusFilter !== "ALL" ? accStatusFilter : undefined,
        });
        const batch = res.items || [];
        const total = res.total ?? 0;
        setAccounts((prev) => {
          const seen = new Set(prev.map((x) => x.id));
          const merged = [...prev, ...batch.filter((x) => !seen.has(x.id))];
          setAccHasMore(
            batch.length >= PAGE_SIZE && merged.length < (total || merged.length + 1)
          );
          return merged;
        });
        setAccPage(nextPage);
      } catch {
        // Keep current list on transient load-more error
      } finally {
        setLoadingMore(false);
      }
    } else if (tab === "extensions" && extHasMore) {
      setLoadingMore(true);
      try {
        const nextPage = extPage + 1;
        const res = await vendorDebtService.listExtensions({
          page: nextPage,
          limit: PAGE_SIZE,
          status: extStatusFilter !== "ALL" ? extStatusFilter : undefined,
        });
        const batch = res.items || [];
        const total = res.total ?? 0;
        setExtensions((prev) => {
          const seen = new Set(prev.map((x) => x.id));
          const merged = [...prev, ...batch.filter((x) => !seen.has(x.id))];
          setExtHasMore(
            batch.length >= PAGE_SIZE && merged.length < (total || merged.length + 1)
          );
          return merged;
        });
        setExtPage(nextPage);
      } catch {
        // Keep current list on transient load-more error
      } finally {
        setLoadingMore(false);
      }
    }
  }, [
    tab,
    loading,
    filterLoading,
    loadingMore,
    appHasMore,
    appPage,
    appStatusFilter,
    accHasMore,
    accPage,
    accStatusFilter,
    extHasMore,
    extPage,
    extStatusFilter,
  ]);

  const openApproveModal = (app: KaggriVendorCreditApplication) => {
    setApproveTarget(app);
    setCreditLimit(String(app.requestedLimitVnd || 50000000));
    setMinUpfrontPct("20");
    setMinDepositPct("30");
    setTermDays("30");
    setAllowDeposit(true);
    setAllowPartial(true);
    setAllowFull(false);
    setOverdueBlock(true);
  };

  const handleApproveApplication = async () => {
    if (!approveTarget) return;
    const limitVnd = parseInt(creditLimit.replace(/[^\d]/g, ""), 10);
    const upPct = parseInt(minUpfrontPct, 10);
    const depPct = parseInt(minDepositPct, 10);
    const days = parseInt(termDays, 10);
    if (!Number.isSafeInteger(limitVnd) || limitVnd <= 0) {
      Alert.alert("Hạn mức không hợp lệ", "Vui lòng nhập hạn mức > 0.");
      return;
    }
    if (!allowDeposit && !allowPartial && !allowFull) {
      Alert.alert(
        "Chính sách không hợp lệ",
        "Phải bật ít nhất một hình thức đặt cọc hoặc mua chịu."
      );
      return;
    }
    if (allowPartial && (!Number.isFinite(upPct) || upPct < 1 || upPct > 99)) {
      Alert.alert(
        "Tỷ lệ trả trước không hợp lệ",
        "Tỷ lệ trả trước tối thiểu cho hình thức mua chịu một phần phải từ 1% đến 99%."
      );
      return;
    }
    if (allowDeposit && (!Number.isFinite(depPct) || depPct < 1 || depPct > 99)) {
      Alert.alert(
        "Tỷ lệ đặt cọc không hợp lệ",
        "Tỷ lệ đặt cọc tối thiểu khi nhận hàng phải từ 1% đến 99%."
      );
      return;
    }
    if ((allowPartial || allowFull) && (!Number.isFinite(days) || days < 1)) {
      Alert.alert("Kỳ hạn không hợp lệ", "Kỳ hạn thanh toán phải lớn hơn 0 ngày.");
      return;
    }

    setActionBusy(true);
    try {
      await vendorCreditService.approveApplication(approveTarget.id, {
        version: approveTarget.version,
        creditLimitVnd: limitVnd,
        minUpfrontBps: allowPartial ? upPct * 100 : 0,
        depositOnReceiptAllowed: allowDeposit,
        minReceiptDepositBps: allowDeposit ? depPct * 100 : 0,
        partialCreditAllowed: allowPartial,
        fullCreditAllowed: allowFull,
        termDays: Math.max(0, days || 0),
        effectiveFrom: new Date().toISOString(),
        overdueBlock,
        graceMinutes: 0,
        reason: "Phê duyệt hạn mức từ ứng dụng di động",
      });
      setApproveTarget(null);
      Alert.alert("Đã phê duyệt", "Hồ sơ tín dụng đã được phê duyệt.");
      await loadAll(true);
    } catch (err) {
      Alert.alert(
        "Lỗi phê duyệt",
        err instanceof Error ? err.message : "Vui lòng thử lại."
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleSubmitReasonModal = async () => {
    if (!reasonModal) return;
    if (!reasonText.trim()) {
      Alert.alert("Thiếu lý do", "Vui lòng nhập lý do thực hiện.");
      return;
    }
    setActionBusy(true);
    try {
      await reasonModal.onConfirm(reasonText.trim());
      setReasonModal(null);
      setReasonText("");
      await loadAll(true);
    } catch (err) {
      Alert.alert(
        "Thao tác thất bại",
        err instanceof Error ? err.message : "Vui lòng thử lại."
      );
    } finally {
      setActionBusy(false);
    }
  };

  const listRows = useMemo<CreditRow[]>(() => {
    if (tab === "applications") {
      return applications.map((item) => ({
        key: `app-${item.id}`,
        kind: "application",
        item,
      }));
    }
    if (tab === "accounts") {
      return accounts.map((item) => ({
        key: `acc-${item.id}`,
        kind: "account",
        item,
      }));
    }
    return extensions.map((item) => ({
      key: `ext-${item.id}`,
      kind: "extension",
      item,
    }));
  }, [tab, applications, accounts, extensions]);

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 12) }]}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn} hitSlop={6}>
          <MaterialIcons name="arrow-back" size={22} color={colors.dark} />
        </Pressable>
        <Text style={styles.headerTitle}>Tín dụng & Gia hạn</Text>
        <Pressable
          onPress={() => router.push("/vendor/payment-policy" as any)}
          style={styles.iconBtn}
          hitSlop={6}
        >
          <MaterialIcons name="tune" size={20} color={colors.green} />
        </Pressable>
      </View>

      <View style={styles.tabRow}>
        {(
          [
            { k: "applications", label: `Hồ sơ (${appTotal})` },
            { k: "accounts", label: `Hạn mức (${accTotal})` },
            { k: "extensions", label: `Gia hạn (${extTotal})` },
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

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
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
          onEndReached={loadMoreActiveTab}
          onEndReachedThreshold={0.4}
          ListHeaderComponent={
            <View style={{ gap: 8 }}>
              {tab === "applications" ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6, paddingBottom: 2 }}
                >
                  {(
                    [
                      { key: "ALL", label: "Tất cả" },
                      { key: "SUBMITTED", label: "Chờ duyệt" },
                      { key: "UNDER_REVIEW", label: "Đang xem xét" },
                      { key: "APPROVED", label: "Đã duyệt" },
                      { key: "REJECTED", label: "Từ chối" },
                    ] as const
                  ).map((f) => {
                    const active = appStatusFilter === f.key;
                    return (
                      <Pressable
                        key={f.key}
                        onPress={() => setAppStatusFilter(f.key)}
                        style={[
                          styles.filterChip,
                          active && styles.filterChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.outlineText,
                            active && { color: colors.green },
                          ]}
                        >
                          {f.label}
                          {active ? ` (${appTotal})` : ""}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : tab === "accounts" ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6, paddingBottom: 2 }}
                >
                  {(
                    [
                      { key: "ALL", label: "Tất cả" },
                      { key: "PENDING_ACCEPTANCE", label: "Chờ xác nhận" },
                      { key: "ACTIVE", label: "Đang hoạt động" },
                      { key: "SUSPENDED", label: "Tạm khóa" },
                      { key: "EXPIRED", label: "Đã hết hạn" },
                    ] as const
                  ).map((f) => {
                    const active = accStatusFilter === f.key;
                    return (
                      <Pressable
                        key={f.key}
                        onPress={() => setAccStatusFilter(f.key)}
                        style={[
                          styles.filterChip,
                          active && styles.filterChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.outlineText,
                            active && { color: colors.green },
                          ]}
                        >
                          {f.label}
                          {active ? ` (${accTotal})` : ""}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6, paddingBottom: 2 }}
                >
                  {(
                    [
                      { key: "ALL", label: "Tất cả" },
                      { key: "SUBMITTED", label: "Chờ duyệt" },
                      { key: "APPROVED", label: "Đã duyệt" },
                      { key: "REJECTED", label: "Từ chối" },
                    ] as const
                  ).map((f) => {
                    const active = extStatusFilter === f.key;
                    return (
                      <Pressable
                        key={f.key}
                        onPress={() => setExtStatusFilter(f.key)}
                        style={[
                          styles.filterChip,
                          active && styles.filterChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.outlineText,
                            active && { color: colors.green },
                          ]}
                        >
                          {f.label}
                          {active ? ` (${extTotal})` : ""}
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
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                {tab === "applications"
                  ? "Chưa có hồ sơ đăng ký hạn mức nào."
                  : tab === "accounts"
                  ? "Chưa có tài khoản hạn mức nào."
                  : "Chưa có yêu cầu gia hạn nào."}
              </Text>
            </View>
          }
          renderItem={({ item: row }) => {
            if (row.kind === "application") {
              const app = row.item;
              const buyerName =
                app.buyer?.buyerProfile?.companyName ||
                app.buyer?.fullName ||
                "Khách mua";
              const isPending =
                app.status === "SUBMITTED" || app.status === "UNDER_REVIEW";
              return (
                <View style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>{buyerName}</Text>
                    <Text style={styles.statusText}>
                      {getStatusLabelVi(app.status)}
                    </Text>
                  </View>
                  <Text style={styles.subText}>
                    Đề nghị: {formatVND(app.requestedLimitVnd)} · Mã xác minh:{" "}
                    {app.verificationRef}
                  </Text>
                  <Text style={styles.subText}>Mục đích: {app.purpose}</Text>
                  {isPending ? (
                    <View style={styles.actionRow}>
                      <Pressable
                        style={styles.outlineBtn}
                        onPress={() => {
                          setReasonText("");
                          setReasonModal({
                            title: "Từ chối hồ sơ tín dụng",
                            subtitle: `Từ chối đề nghị của ${buyerName}`,
                            confirmLabel: "Xác nhận từ chối",
                            onConfirm: async (reason) => {
                              await vendorCreditService.rejectApplication(app.id, {
                                version: app.version,
                                reason,
                              });
                            },
                          });
                        }}
                      >
                        <Text style={[styles.outlineText, { color: colors.danger }]}>
                          Từ chối
                        </Text>
                      </Pressable>
                      <Pressable
                        style={styles.primaryBtn}
                        onPress={() => openApproveModal(app)}
                      >
                        <Text style={styles.primaryText}>Phê duyệt</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              );
            }

            if (row.kind === "account") {
              const acc = row.item;
              const buyerName =
                acc.buyerCompanyName ||
                acc.buyer?.buyerProfile?.companyName ||
                acc.buyerName ||
                acc.buyer?.fullName ||
                "Khách mua";
              return (
                <View style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>{buyerName}</Text>
                    <Text style={styles.statusText}>
                      {getStatusLabelVi(acc.status)}
                    </Text>
                  </View>
                  <View style={styles.rowBetween}>
                    <Text style={styles.subText}>Hạn mức</Text>
                    <Text style={styles.valBold}>
                      {formatVND(toVndNumber(acc.creditLimitVnd))}
                    </Text>
                  </View>
                  <View style={styles.rowBetween}>
                    <Text style={styles.subText}>Dư nợ / Khả dụng</Text>
                    <Text style={styles.subText}>
                      {formatVND(toVndNumber(acc.outstandingAmountVnd))} /{" "}
                      {formatVND(toVndNumber(acc.availableCreditVnd))}
                    </Text>
                  </View>
                  {acc.status === "ACTIVE" || acc.status === "SUSPENDED" ? (
                    <View style={styles.actionRow}>
                      <Pressable
                        style={styles.outlineBtn}
                        onPress={() => {
                          const action =
                            acc.status === "ACTIVE" ? "SUSPEND" : "REACTIVATE";
                          setReasonText("");
                          setReasonModal({
                            title:
                              action === "SUSPEND"
                                ? "Tạm khóa hạn mức"
                                : "Kích hoạt lại hạn mức",
                            subtitle: `Áp dụng cho ${buyerName}`,
                            confirmLabel: "Xác nhận",
                            onConfirm: async (reason) => {
                              await vendorCreditService.updateAccount(acc.id, {
                                version: acc.version,
                                action,
                                reason,
                              });
                            },
                          });
                        }}
                      >
                        <Text style={styles.outlineText}>
                          {acc.status === "ACTIVE"
                            ? "Tạm khóa hạn mức"
                            : "Kích hoạt lại"}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              );
            }

            const ext = row.item;
            const canReviewExt =
              ext.status === "SUBMITTED" || ext.status === "PENDING";
            return (
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>
                    Đề xuất hạn mới: {formatDate(ext.requestedDueAt)}
                  </Text>
                  <Text style={styles.statusText}>
                    {getStatusLabelVi(ext.status)}
                  </Text>
                </View>
                {ext.receivable ? (
                  <Text style={styles.subText}>
                    Dư nợ: {formatVND(toVndNumber(ext.receivable.outstandingAmountVnd))}{" "}
                    · Hạn cũ: {formatDate(ext.receivable.dueAt)}
                  </Text>
                ) : null}
                <Text style={styles.subText}>Lý do: {ext.reason}</Text>
                {canReviewExt ? (
                  <View style={styles.actionRow}>
                    <Pressable
                      style={styles.outlineBtn}
                      onPress={() => {
                        setReasonText("");
                        setReasonModal({
                          title: "Từ chối gia hạn",
                          subtitle: "Nhập lý do từ chối yêu cầu gia hạn",
                          confirmLabel: "Từ chối",
                          onConfirm: async (reason) => {
                            await vendorDebtService.rejectExtension(ext.id, {
                              version: ext.version,
                              reason,
                            });
                          },
                        });
                      }}
                    >
                      <Text style={[styles.outlineText, { color: colors.danger }]}>
                        Từ chối
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.primaryBtn}
                      onPress={() => {
                        setReasonText("Đồng ý gia hạn công nợ");
                        setReasonModal({
                          title: "Phê duyệt gia hạn",
                          subtitle: `Gia hạn đến ${formatDate(ext.requestedDueAt)}`,
                          confirmLabel: "Phê duyệt",
                          onConfirm: async (reason) => {
                            await vendorDebtService.approveExtension(ext.id, {
                              version: ext.version,
                              reason,
                              newDueAt: ext.requestedDueAt,
                            });
                          },
                        });
                      }}
                    >
                      <Text style={styles.primaryText}>Duyệt gia hạn</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            );
          }}
        />
      )}

      {/* Approve Application Modal */}
      <Modal
        visible={Boolean(approveTarget)}
        transparent
        animationType="slide"
        onRequestClose={() => setApproveTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Phê duyệt hạn mức tín dụng</Text>
            <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 8 }}>
              <Text style={styles.label}>Hạn mức phê duyệt (VND)</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                value={creditLimit}
                onChangeText={setCreditLimit}
              />
              <Text style={styles.label}>Kỳ hạn thanh toán (ngày)</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                value={termDays}
                onChangeText={setTermDays}
              />
              <Text style={styles.label}>
                Trả trước tối thiểu khi mua chịu một phần (%)
              </Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                value={minUpfrontPct}
                onChangeText={setMinUpfrontPct}
              />
              <Text style={styles.label}>
                Đặt cọc tối thiểu khi nhận hàng (%)
              </Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                value={minDepositPct}
                onChangeText={setMinDepositPct}
              />
              <View style={styles.switchRow}>
                <Text style={styles.label}>Cho phép đặt cọc nhận hàng</Text>
                <Switch value={allowDeposit} onValueChange={setAllowDeposit} />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.label}>Cho phép mua chịu một phần</Text>
                <Switch value={allowPartial} onValueChange={setAllowPartial} />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.label}>Cho phép mua chịu toàn bộ</Text>
                <Switch value={allowFull} onValueChange={setAllowFull} />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.label}>Chặn mua chịu khi có nợ quá hạn</Text>
                <Switch value={overdueBlock} onValueChange={setOverdueBlock} />
              </View>
            </ScrollView>
            <View style={styles.actionRow}>
              <Pressable
                style={styles.outlineBtn}
                onPress={() => setApproveTarget(null)}
              >
                <Text style={styles.outlineText}>Hủy</Text>
              </Pressable>
              <Pressable
                style={[styles.primaryBtn, actionBusy && { opacity: 0.6 }]}
                disabled={actionBusy}
                onPress={handleApproveApplication}
              >
                <Text style={styles.primaryText}>
                  {actionBusy ? "Đang lưu..." : "Xác nhận duyệt"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Generic Reason Modal */}
      <Modal
        visible={Boolean(reasonModal)}
        transparent
        animationType="fade"
        onRequestClose={() => setReasonModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{reasonModal?.title}</Text>
            <Text style={styles.subText}>{reasonModal?.subtitle}</Text>
            <TextInput
              style={[styles.input, { minHeight: 72, textAlignVertical: "top" }]}
              multiline
              value={reasonText}
              onChangeText={setReasonText}
              placeholder="Nhập lý do..."
            />
            <View style={styles.actionRow}>
              <Pressable
                style={styles.outlineBtn}
                onPress={() => setReasonModal(null)}
              >
                <Text style={styles.outlineText}>Hủy</Text>
              </Pressable>
              <Pressable
                style={[styles.primaryBtn, actionBusy && { opacity: 0.6 }]}
                disabled={actionBusy}
                onPress={handleSubmitReasonModal}
              >
                <Text style={styles.primaryText}>
                  {actionBusy ? "Đang xử lý..." : reasonModal?.confirmLabel}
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
  headerTitle: { fontFamily: serifFont, fontSize: 18, color: colors.dark },
  tabRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: spacing.gutter,
    paddingTop: 12,
  },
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
  filterChip: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: borderRadius.md,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: colors.panel,
  },
  filterChipActive: {
    borderColor: colors.green,
    backgroundColor: colors.greenSoft,
  },
  centerBox: { flex: 1, justifyContent: "center", alignItems: "center" },
  scroll: { padding: spacing.gutter, gap: 10 },
  emptyCard: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 24,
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
  primaryText: { fontSize: 12, fontWeight: fontWeight.bold, color: colors.white },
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
  label: { fontSize: 12, fontWeight: fontWeight.semibold, color: colors.dark },
  switchRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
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
