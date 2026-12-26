import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import { WebView, type WebViewNavigation } from "react-native-webview";
import {
  borderRadius,
  colors,
  fontSize,
  fontWeight,
  serifFont,
  spacing,
} from "@/theme";
import { debtService } from "@/services";
import {
  createIdempotencyKey,
  toVndNumber,
  type KaggriBuyerDebtsSummary,
  type KaggriDebtCollectionStrategy,
  type KaggriDebtPayment,
  type KaggriDebtPaymentPreviewResponse,
  type KaggriDebtPaymentPurpose,
  type KaggriReceivable,
} from "@/services/api";
import { formatDate, formatVND } from "@/utils";
import { getStatusLabelVi } from "@/utils/labels";

function extractQueryParam(url: string, key: string): string | null {
  try {
    const idx = url.indexOf("?");
    if (idx === -1) return null;
    const params = new URLSearchParams(url.slice(idx + 1));
    return params.get(key);
  } catch {
    return null;
  }
}

export default function BuyerDebtPaymentScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    vendorId: paramVendorId,
    receivableId: paramReceivableId,
    purpose: paramPurpose,
  } = useLocalSearchParams<{
    vendorId?: string;
    receivableId?: string;
    purpose?: string;
  }>();

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<KaggriBuyerDebtsSummary | null>(null);
  const [openReceivables, setOpenReceivables] = useState<KaggriReceivable[]>([]);

  const [selectedVendorId, setSelectedVendorId] = useState<string>(
    paramVendorId || ""
  );
  const [purpose, setPurpose] = useState<KaggriDebtPaymentPurpose>(
    paramPurpose === "RECEIPT_BALANCE" ? "RECEIPT_BALANCE" : "DEBT_COLLECTION"
  );
  const [strategy, setStrategy] = useState<KaggriDebtCollectionStrategy>(
    paramReceivableId ? "SELECTED" : "AUTO"
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(
    paramReceivableId ? [paramReceivableId] : []
  );
  const [amountInput, setAmountInput] = useState("");

  const [previewLoading, setPreviewLoading] = useState(false);
  const [preview, setPreview] =
    useState<KaggriDebtPaymentPreviewResponse | null>(null);
  const [provider, setProvider] = useState<"PAYOS" | "MOCK">("PAYOS");
  const [submitting, setSubmitting] = useState(false);
  const [createdPayment, setCreatedPayment] =
    useState<KaggriDebtPayment | null>(null);

  // PayOS WebView modal state
  const [payosUrl, setPayosUrl] = useState<string | null>(null);
  const [payosWebLoading, setPayosWebLoading] = useState(true);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const payosOrderCodeRef = useRef<number | string | null>(null);
  const handlingReturnRef = useRef(false);
  const paymentIdempotencyRef = useRef<{ signature: string; key: string } | null>(
    null
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sum, recs] = await Promise.all([
        debtService.getSummary(),
        debtService.listDebts({ status: "OPEN", limit: 100 }),
      ]);
      setSummary(sum);
      const items = (recs.items || []).filter(
        (r) => toVndNumber(r.collectableAmountVnd) > 0
      );
      setOpenReceivables(items);

      if (!paramVendorId && items.length > 0) {
        setSelectedVendorId((prev) => prev || items[0].creditorVendorId);
      }
      if (paramReceivableId) {
        const found = items.find((r) => r.id === paramReceivableId);
        if (found) {
          setSelectedVendorId(found.creditorVendorId);
          setAmountInput(String(toVndNumber(found.collectableAmountVnd)));
        }
      } else if (items.length > 0 && !amountInput) {
        const firstVendorId = paramVendorId || items[0].creditorVendorId;
        const sumCollectable = items
          .filter((r) => r.creditorVendorId === firstVendorId)
          .reduce((s, r) => s + toVndNumber(r.collectableAmountVnd), 0);
        if (sumCollectable > 0) {
          setAmountInput(String(sumCollectable));
        }
      }
    } catch (err) {
      Alert.alert(
        "Lỗi tải dữ liệu",
        err instanceof Error ? err.message : "Không thể tải danh sách công nợ."
      );
    } finally {
      setLoading(false);
    }
  }, [paramVendorId, paramReceivableId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const vendorOptions = useMemo(() => {
    const map = new Map<
      string,
      { vendorId: string; vendorName: string; collectable: number }
    >();
    summary?.byVendor.forEach((v) => {
      map.set(v.vendorId, {
        vendorId: v.vendorId,
        vendorName: v.vendorName || "Nhà cung cấp",
        collectable: 0,
      });
    });
    openReceivables.forEach((r) => {
      const existing = map.get(r.creditorVendorId) || {
        vendorId: r.creditorVendorId,
        vendorName: "Nhà cung cấp",
        collectable: 0,
      };
      existing.collectable += toVndNumber(r.collectableAmountVnd);
      map.set(r.creditorVendorId, existing);
    });
    return Array.from(map.values()).filter((v) => v.collectable > 0);
  }, [summary, openReceivables]);

  const vendorReceivables = useMemo(
    () =>
      openReceivables.filter(
        (r) =>
          r.creditorVendorId === selectedVendorId &&
          (purpose === "RECEIPT_BALANCE"
            ? r.paymentMode === "DEPOSIT_ON_RECEIPT"
            : true)
      ),
    [openReceivables, selectedVendorId, purpose]
  );

  const toggleSelectReceivable = (rec: KaggriReceivable) => {
    setPreview(null);
    setSelectedIds((prev) => {
      const exists = prev.includes(rec.id);
      const next = exists ? prev.filter((id) => id !== rec.id) : [...prev, rec.id];
      const total = openReceivables
        .filter((r) => next.includes(r.id))
        .reduce((s, r) => s + toVndNumber(r.collectableAmountVnd), 0);
      if (total > 0) setAmountInput(String(total));
      return next;
    });
  };

  const handlePreview = async () => {
    const amountVnd = parseInt(amountInput.replace(/[^\d]/g, ""), 10);
    if (!selectedVendorId) {
      Alert.alert("Thiếu thông tin", "Vui lòng chọn nhà cung cấp cần thanh toán.");
      return;
    }
    if (!Number.isSafeInteger(amountVnd) || amountVnd <= 0) {
      Alert.alert("Số tiền không hợp lệ", "Vui lòng nhập số tiền lớn hơn 0.");
      return;
    }
    if (strategy === "SELECTED" && selectedIds.length === 0) {
      Alert.alert("Chưa chọn khoản nợ", "Vui lòng chọn ít nhất 1 khoản nợ.");
      return;
    }

    setPreviewLoading(true);
    setPreview(null);
    setCreatedPayment(null);
    try {
      const res = await debtService.previewPayment({
        vendorId: selectedVendorId,
        purpose,
        strategy,
        amountVnd,
        ...(strategy === "SELECTED" ? { receivableIds: selectedIds } : {}),
      });
      setPreview(res);
      if (res.payosEnabled) setProvider("PAYOS");
      else if (res.mockEnabled) setProvider("MOCK");
    } catch (err) {
      Alert.alert(
        "Không thể xem trước phân bổ",
        err instanceof Error ? err.message : "Vui lòng kiểm tra lại số tiền."
      );
    } finally {
      setPreviewLoading(false);
    }
  };

  const openPayosForPayment = async (paymentId: string) => {
    const link = await debtService.createPayosCheckout(paymentId);
    if (link.orderCode) payosOrderCodeRef.current = link.orderCode;
    if (link.checkoutUrl) {
      if (!/^https:\/\//i.test(link.checkoutUrl)) {
        Alert.alert(
          "URL thanh toán không hợp lệ",
          "Liên kết PayOS phải sử dụng HTTPS."
        );
        return;
      }
      if (Platform.OS === "web") {
        window.location.href = link.checkoutUrl;
      } else {
        handlingReturnRef.current = false;
        setPayosWebLoading(true);
        setPayosUrl(link.checkoutUrl);
      }
    } else {
      Alert.alert("Lỗi PayOS", "Không nhận được liên kết thanh toán.");
    }
  };

  const handleCheckPaymentStatus = async (silentIfPending = false) => {
    if (!createdPayment) return;
    setCheckingStatus(true);
    try {
      const detail = await debtService.getPaymentDetail(createdPayment.id);
      setCreatedPayment(detail);
      if (detail.status === "SUCCEEDED") {
        Alert.alert("Thanh toán thành công", "Công nợ đã được cập nhật.", [
          {
            text: "Xem công nợ",
            onPress: () => router.replace("/buyer/debts" as any),
          },
        ]);
      } else if (!silentIfPending) {
        Alert.alert(
          "Trạng thái giao dịch",
          `Giao dịch hiện ở trạng thái: ${getStatusLabelVi(detail.status)}.`
        );
      }
    } catch (err) {
      if (!silentIfPending) {
        Alert.alert(
          "Lỗi kiểm tra",
          err instanceof Error ? err.message : "Vui lòng thử lại."
        );
      }
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleCreateAndPay = async () => {
    if (!preview) return;
    const reqSignature = `${preview.quoteVersion}|${provider}`;
    if (paymentIdempotencyRef.current?.signature !== reqSignature) {
      paymentIdempotencyRef.current = {
        signature: reqSignature,
        key: createIdempotencyKey(),
      };
    }

    setSubmitting(true);
    try {
      const payment = await debtService.createPayment(
        {
          vendorId: preview.vendorId,
          quoteVersion: preview.quoteVersion,
          purpose: preview.purpose,
          strategy: preview.strategy,
          amountVnd: toVndNumber(preview.amountVnd),
          ...(preview.strategy === "SELECTED"
            ? { receivableIds: selectedIds }
            : {}),
          provider,
        },
        paymentIdempotencyRef.current.key
      );
      paymentIdempotencyRef.current = null;
      setCreatedPayment(payment);

      if (provider === "PAYOS") {
        await openPayosForPayment(payment.id);
      }
    } catch (err) {
      Alert.alert(
        "Lỗi tạo giao dịch",
        err instanceof Error ? err.message : "Không thể tạo giao dịch thu nợ."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReopenPayos = async () => {
    if (!createdPayment) return;
    setSubmitting(true);
    try {
      await openPayosForPayment(createdPayment.id);
    } catch (err) {
      Alert.alert(
        "Lỗi mở lại PayOS",
        err instanceof Error ? err.message : "Không thể mở lại cổng PayOS."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleMockResolve = async (outcome: "SUCCEEDED" | "FAILED") => {
    if (!createdPayment) return;
    setSubmitting(true);
    try {
      await debtService.resolveMockDebtPayment(createdPayment.id, outcome);
      Alert.alert(
        outcome === "SUCCEEDED" ? "Thanh toán thành công" : "Đã ghi nhận thất bại",
        outcome === "SUCCEEDED"
          ? "Công nợ đã được cấn trừ."
          : "Giao dịch mô phỏng thất bại.",
        [{ text: "Về công nợ", onPress: () => router.replace("/buyer/debts" as any) }]
      );
    } catch (err) {
      Alert.alert(
        "Lỗi mô phỏng",
        err instanceof Error ? err.message : "Không thể xử lý giao dịch mock."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Poll PayOS status while WebView is open
  useEffect(() => {
    if (!payosUrl || !createdPayment?.id) return;
    const poll = setInterval(async () => {
      try {
        const detail = await debtService.getPaymentDetail(createdPayment.id);
        if (detail.status === "SUCCEEDED") {
          setPayosUrl(null);
          Alert.alert("Thanh toán thành công", "Công nợ đã được cập nhật.", [
            { text: "Xem công nợ", onPress: () => router.replace("/buyer/debts" as any) },
          ]);
        }
      } catch {
        // Ignore transient polling error
      }
    }, 3000);
    return () => clearInterval(poll);
  }, [payosUrl, createdPayment?.id, router]);

  const verifyPayosReturn = async (url: string) => {
    if (handlingReturnRef.current || !createdPayment) return;
    handlingReturnRef.current = true;
    const code = extractQueryParam(url, "orderCode") || payosOrderCodeRef.current;
    if (url.includes("/payments/payos/debt-cancel")) {
      await debtService.cancelPayosDebt(createdPayment.id, code);
      setPayosUrl(null);
      Alert.alert("Đã hủy thanh toán", "Bạn có thể mở lại cổng PayOS để thanh toán công nợ.");
      return;
    }
    if (code) {
      await debtService.confirmPayosDebtReturn(createdPayment.id, code);
    }
    try {
      const detail = await debtService.getPaymentDetail(createdPayment.id);
      setPayosUrl(null);
      if (detail.status === "SUCCEEDED") {
        Alert.alert("Thanh toán thành công", "Công nợ đã được cập nhật.", [
          { text: "Xem công nợ", onPress: () => router.replace("/buyer/debts" as any) },
        ]);
      } else {
        Alert.alert(
          "Trạng thái giao dịch",
          `Giao dịch hiện ở trạng thái: ${getStatusLabelVi(detail.status)}.`
        );
      }
    } catch {
      setPayosUrl(null);
    }
  };

  const isDebtCallbackUrl = (url: string) =>
    url.includes("/payments/payos/debt-return") ||
    url.includes("/payments/payos/debt-cancel") ||
    url.includes("/buyer/debts");

  const handleShouldStartLoad = (req: { url: string }) => {
    if (isDebtCallbackUrl(req.url || "")) {
      verifyPayosReturn(req.url);
      return false;
    }
    return true;
  };

  const handleNavChange = (nav: WebViewNavigation) => {
    if (nav.url && isDebtCallbackUrl(nav.url)) {
      verifyPayosReturn(nav.url);
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 12) }]}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn} hitSlop={6}>
          <MaterialIcons name="arrow-back" size={22} color={colors.dark} />
        </Pressable>
        <Text style={styles.headerTitle}>Thanh toán công nợ</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : vendorOptions.length === 0 ? (
        <View style={styles.centerBox}>
          <MaterialIcons name="check-circle" size={40} color={colors.green} />
          <Text style={styles.emptyTitle}>Bạn không có khoản nợ nào cần thanh toán</Text>
          <Pressable style={styles.primaryBtn} onPress={() => router.back()}>
            <Text style={styles.primaryBtnText}>Quay lại</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: insets.bottom + 32 },
          ]}
        >
          {/* 1. Select Vendor */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>1. Chọn nhà cung cấp</Text>
            {vendorOptions.map((v) => {
              const active = v.vendorId === selectedVendorId;
              return (
                <Pressable
                  key={v.vendorId}
                  onPress={() => {
                    setSelectedVendorId(v.vendorId);
                    setSelectedIds([]);
                    setPreview(null);
                    setAmountInput(String(v.collectable));
                  }}
                  style={[styles.selectRow, active && styles.selectRowActive]}
                >
                  <MaterialIcons
                    name={active ? "radio-button-checked" : "radio-button-unchecked"}
                    size={18}
                    color={active ? colors.green : colors.muted}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.selectTitle}>{v.vendorName}</Text>
                    <Text style={styles.selectSub}>
                      Có thể thanh toán: {formatVND(v.collectable)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* 2. Purpose & Strategy */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>2. Hình thức & Phân bổ</Text>
            <View style={styles.chipRow}>
              {(
                [
                  { k: "DEBT_COLLECTION", label: "Trả công nợ" },
                  { k: "RECEIPT_BALANCE", label: "Trả phần còn lại khi nhận hàng" },
                ] as const
              ).map((p) => (
                <Pressable
                  key={p.k}
                  onPress={() => {
                    setPurpose(p.k);
                    setPreview(null);
                  }}
                  style={[styles.chip, purpose === p.k && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      purpose === p.k && styles.chipTextActive,
                    ]}
                  >
                    {p.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.chipRow}>
              {(
                [
                  { k: "AUTO", label: "Tự động (ưu tiên đến hạn)" },
                  { k: "SELECTED", label: "Chọn khoản cụ thể" },
                ] as const
              ).map((s) => (
                <Pressable
                  key={s.k}
                  onPress={() => {
                    setStrategy(s.k);
                    setPreview(null);
                  }}
                  style={[styles.chip, strategy === s.k && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      strategy === s.k && styles.chipTextActive,
                    ]}
                  >
                    {s.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {strategy === "SELECTED" ? (
              <View style={{ gap: 6, marginTop: 4 }}>
                {vendorReceivables.length === 0 ? (
                  <Text style={styles.selectSub}>
                    Không có khoản nợ phù hợp mục đích đã chọn.
                  </Text>
                ) : (
                  vendorReceivables.map((rec) => {
                    const checked = selectedIds.includes(rec.id);
                    return (
                      <Pressable
                        key={rec.id}
                        onPress={() => toggleSelectReceivable(rec)}
                        style={[styles.selectRow, checked && styles.selectRowActive]}
                      >
                        <MaterialIcons
                          name={checked ? "check-box" : "check-box-outline-blank"}
                          size={18}
                          color={checked ? colors.green : colors.muted}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.selectTitle}>
                            Đơn #{rec.vendorOrderNumber || rec.vendorOrderId.slice(0, 8)}
                          </Text>
                          <Text style={styles.selectSub}>
                            Hạn: {formatDate(rec.dueAt)} · Còn thu:{" "}
                            {formatVND(toVndNumber(rec.collectableAmountVnd))}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })
                )}
              </View>
            ) : null}

            <Text style={styles.inputLabel}>Số tiền thanh toán (VND)</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              value={amountInput}
              onChangeText={(t) => {
                setAmountInput(t);
                setPreview(null);
              }}
              placeholder="Nhập số tiền VND"
            />

            <Pressable
              style={[styles.outlineBtn, previewLoading && { opacity: 0.6 }]}
              disabled={previewLoading}
              onPress={handlePreview}
            >
              {previewLoading ? (
                <ActivityIndicator size="small" color={colors.green} />
              ) : (
                <Text style={styles.outlineBtnText}>Xem trước phân bổ</Text>
              )}
            </Pressable>
          </View>

          {/* 3. Preview Result & Payment */}
          {preview ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>3. Kế hoạch phân bổ</Text>
              <View style={styles.kvRow}>
                <Text style={styles.kvLabel}>Tổng số tiền thanh toán</Text>
                <Text style={styles.kvBold}>
                  {formatVND(toVndNumber(preview.amountVnd))}
                </Text>
              </View>
              <View style={styles.kvRow}>
                <Text style={styles.kvLabel}>Số tiền sẽ phân bổ vào nợ</Text>
                <Text style={[styles.kvBold, { color: colors.green }]}>
                  {formatVND(toVndNumber(preview.totalAllocatedVnd))}
                </Text>
              </View>
              <View style={styles.kvRow}>
                <Text style={styles.kvLabel}>Dư nợ còn lại sau thanh toán</Text>
                <Text style={styles.kvVal}>
                  {formatVND(toVndNumber(preview.remainingAfterVnd))}
                </Text>
              </View>

              {toVndNumber(preview.amountVnd) >
              toVndNumber(preview.totalAllocatedVnd) ? (
                <View style={styles.warnBox}>
                  <MaterialIcons name="warning-amber" size={16} color={colors.amber} />
                  <Text style={styles.warnText}>
                    Số tiền bạn nhập vượt quá tổng nợ có thể thu (
                    {formatVND(toVndNumber(preview.totalCollectableVnd))}). Phần dư{" "}
                    {formatVND(
                      toVndNumber(preview.amountVnd) -
                        toVndNumber(preview.totalAllocatedVnd)
                    )}{" "}
                    sẽ không được phân bổ vào khoản nợ nào.
                  </Text>
                </View>
              ) : null}

              {preview.allocations.map((a) => (
                <View key={a.receivableId} style={styles.allocRow}>
                  <Text style={styles.selectSub}>
                    Khoản {a.receivableId.slice(0, 8)} · Hạn {formatDate(a.dueAt)}
                  </Text>
                  <Text style={styles.kvBold}>
                    {formatVND(toVndNumber(a.allocatedAmountVnd))}
                  </Text>
                </View>
              ))}

              <Text style={[styles.inputLabel, { marginTop: 6 }]}>Cổng thanh toán</Text>
              <View style={styles.chipRow}>
                <Pressable
                  disabled={preview.payosEnabled === false}
                  onPress={() => setProvider("PAYOS")}
                  style={[
                    styles.chip,
                    provider === "PAYOS" && styles.chipActive,
                    preview.payosEnabled === false && { opacity: 0.5 },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      provider === "PAYOS" && styles.chipTextActive,
                    ]}
                  >
                    PayOS VietQR
                  </Text>
                </Pressable>
                {preview.mockEnabled ? (
                  <Pressable
                    onPress={() => setProvider("MOCK")}
                    style={[styles.chip, provider === "MOCK" && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        provider === "MOCK" && styles.chipTextActive,
                      ]}
                    >
                      Thanh toán mô phỏng
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {!createdPayment ? (
                <Pressable
                  style={[styles.primaryBtn, submitting && { opacity: 0.6 }]}
                  disabled={submitting}
                  onPress={handleCreateAndPay}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color={colors.onPrimary} />
                  ) : (
                    <Text style={styles.primaryBtnText}>
                      {provider === "PAYOS"
                        ? "Thanh toán qua PayOS"
                        : "Tạo giao dịch mô phỏng"}
                    </Text>
                  )}
                </Pressable>
              ) : provider === "MOCK" ? (
                <View style={styles.chipRow}>
                  <Pressable
                    style={[styles.primaryBtn, { flex: 1 }]}
                    onPress={() => handleMockResolve("SUCCEEDED")}
                  >
                    <Text style={styles.primaryBtnText}>Mô phỏng Thành công</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.outlineBtn, { flex: 1, borderColor: colors.danger }]}
                    onPress={() => handleMockResolve("FAILED")}
                  >
                    <Text style={[styles.outlineBtnText, { color: colors.danger }]}>
                      Thất bại
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View style={{ gap: 8 }}>
                  <Pressable
                    style={[styles.primaryBtn, submitting && { opacity: 0.6 }]}
                    disabled={submitting}
                    onPress={handleReopenPayos}
                  >
                    {submitting ? (
                      <ActivityIndicator size="small" color={colors.white} />
                    ) : (
                      <Text style={styles.primaryBtnText}>Mở lại cổng PayOS</Text>
                    )}
                  </Pressable>
                  <Pressable
                    style={[styles.outlineBtn, checkingStatus && { opacity: 0.6 }]}
                    disabled={checkingStatus}
                    onPress={() => handleCheckPaymentStatus(false)}
                  >
                    {checkingStatus ? (
                      <ActivityIndicator size="small" color={colors.green} />
                    ) : (
                      <Text style={styles.outlineBtnText}>
                        Kiểm tra trạng thái thanh toán
                      </Text>
                    )}
                  </Pressable>
                </View>
              )}
            </View>
          ) : null}
        </ScrollView>
      )}

      {/* PayOS WebView Modal */}
      <Modal
        visible={Boolean(payosUrl)}
        animationType="slide"
        onRequestClose={() => {
          setPayosUrl(null);
          handleCheckPaymentStatus(true);
        }}
      >
        <View style={[styles.modalContainer, { paddingTop: insets.top }]}>
          <View style={styles.modalHeader}>
            <Pressable
              onPress={() => {
                setPayosUrl(null);
                handleCheckPaymentStatus(true);
              }}
              style={styles.iconBtn}
            >
              <MaterialIcons name="close" size={22} color={colors.dark} />
            </Pressable>
            <Text style={styles.headerTitle}>Thanh toán PayOS</Text>
            <View style={{ width: 40 }} />
          </View>
          {payosWebLoading ? (
            <View style={styles.webLoader}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.selectSub}>Đang tải cổng thanh toán PayOS...</Text>
            </View>
          ) : null}
          {payosUrl ? (
            <WebView
              source={{ uri: payosUrl }}
              originWhitelist={["https://*", "http://localhost*"]}
              allowFileAccess={false}
              onLoadEnd={() => setPayosWebLoading(false)}
              onShouldStartLoadWithRequest={handleShouldStartLoad}
              onNavigationStateChange={handleNavChange}
              startInLoadingState
              javaScriptEnabled
              domStorageEnabled
              style={{ flex: 1 }}
            />
          ) : null}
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
  emptyTitle: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.dark, textAlign: "center" },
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
  selectRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: borderRadius.md,
    padding: 10,
    backgroundColor: colors.bg,
  },
  selectRowActive: { borderColor: colors.green, backgroundColor: colors.greenSoft },
  selectTitle: { fontSize: 13, fontWeight: fontWeight.bold, color: colors.dark },
  selectSub: { fontSize: 11, color: colors.onSurfaceVariant },
  chipRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  chip: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.bg,
  },
  chipActive: { borderColor: colors.green, backgroundColor: colors.greenSoft },
  chipText: { fontSize: 12, fontWeight: fontWeight.semibold, color: colors.dark },
  chipTextActive: { color: colors.green, fontWeight: fontWeight.bold },
  inputLabel: { fontSize: 12, fontWeight: fontWeight.semibold, color: colors.dark },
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
  outlineBtn: {
    borderWidth: 1,
    borderColor: colors.green,
    borderRadius: borderRadius.md,
    paddingVertical: 11,
    alignItems: "center",
  },
  outlineBtnText: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.green },
  primaryBtn: {
    backgroundColor: colors.green,
    borderRadius: borderRadius.md,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: "center",
  },
  primaryBtnText: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.white },
  kvRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  kvLabel: { fontSize: 12, color: colors.onSurfaceVariant },
  kvVal: { fontSize: 12, fontWeight: fontWeight.semibold, color: colors.dark },
  kvBold: { fontSize: 13, fontWeight: fontWeight.bold, color: colors.dark },
  allocRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colors.bg,
    padding: 8,
    borderRadius: borderRadius.sm,
  },
  modalContainer: { flex: 1, backgroundColor: colors.panel },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.gutter,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  webLoader: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, padding: 10 },
  warnBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: colors.badgeAmberBg,
    borderRadius: borderRadius.md,
    padding: 10,
  },
  warnText: { flex: 1, fontSize: 11, color: colors.badgeAmberText, lineHeight: 16 },
});
