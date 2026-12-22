import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Switch,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import { colors, fontSize, fontWeight, spacing, borderRadius, shadows } from "@/theme";
import { Stepper } from "@/components/Stepper";
import { RemoteImage } from "@/components/RemoteImage";
import { useCartStore } from "@/stores/cart-store";
import { useCheckoutStore } from "@/stores/checkout-store";
import { useAuthStore } from "@/stores/auth-store";
import { checkoutService, creditService, orderService } from "@/services";
import { useProductImageLookup } from "@/utils/product-image-map";
import {
  createIdempotencyKey,
  type KaggriCheckoutPaymentOptionsResponse,
  type KaggriCheckoutVendorSelection,
  type KaggriDebtPaymentMode,
} from "@/services/api";
import {
  computeUpfrontGoodsVnd,
  formatVND,
  getCreditBlockedReasonText,
  getPaymentModeLabel,
} from "@/utils";

type PaymentMethodOption = {
  id: "vietqr" | "escrow_bank_transfer" | "b2b_credit_line";
  title: string;
  description: string;
  badge: string;
  icon: React.ComponentProps<typeof MaterialIcons>["name"];
};

const PAYMENT_METHODS: PaymentMethodOption[] = [
  {
    id: "vietqr",
    title: "Thanh toán trực tuyến VietQR (PayOS)",
    description: "Quét mã VietQR chuyển khoản nhanh 24/7 từ mọi ngân hàng. Tự động xác nhận.",
    badge: "Khuyên dùng",
    icon: "qr-code-2",
  },
  {
    id: "escrow_bank_transfer",
    title: "Chuyển khoản ký quỹ sàn Kaggri-Trade",
    description: "Tiền được phong tỏa an toàn qua hệ thống Escrow và chỉ giải ngân sau khi nhận hàng.",
    badge: "Bảo vệ 100%",
    icon: "account-balance",
  },
  {
    id: "b2b_credit_line",
    title: "Hạn mức công nợ doanh nghiệp (B2B Credit)",
    description: "Thanh toán trả chậm theo chu kỳ NET 15 hoặc NET 30 dành cho pháp nhân đã thẩm định.",
    badge: "NET 15/30",
    icon: "business-center",
  },
];

export default function CheckoutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const items = useCartStore((s) => s.items);
  const fetchCart = useCartStore((s) => s.fetchCart);

  const selectedCartItemIds = useCheckoutStore((s) => s.selectedCartItemIds);
  const storeAddress = useCheckoutStore((s) => s.deliveryAddress);
  const setStoreAddress = useCheckoutStore((s) => s.setDeliveryAddress);
  const quotes = useCheckoutStore((s) => s.quotes);
  const setQuotes = useCheckoutStore((s) => s.setQuotes);
  const setCreatedOrders = useCheckoutStore((s) => s.setCreatedOrders);

  // Step: 'form' (nhập thông tin) -> 'quote_review' (xem chi tiết báo giá & đếm ngược 15 phút)
  const [step, setStep] = useState<"form" | "quote_review">("form");
  const [selectedQuoteIndex, setSelectedQuoteIndex] = useState(0);
  const [timeLeftSeconds, setTimeLeftSeconds] = useState(15 * 60);

  // 1. Delivery Address
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [recipientName, setRecipientName] = useState(
    user?.name || storeAddress.recipientName || ""
  );
  const [recipientPhone, setRecipientPhone] = useState(
    user?.phone || storeAddress.recipientPhone || ""
  );
  const [province, setProvince] = useState(storeAddress.province || "TP. Hồ Chí Minh");
  const [district, setDistrict] = useState(storeAddress.district || "");
  const [ward, setWard] = useState(storeAddress.ward || "");
  const [addressLine, setAddressLine] = useState(storeAddress.addressLine || "");
  const [deliveryNote, setDeliveryNote] = useState(storeAddress.deliveryNote || "");

  // 2. VAT Invoice
  const [invoiceRequested, setInvoiceRequested] = useState(Boolean(user?.company));
  const [invoiceCompany, setInvoiceCompany] = useState(user?.company || "");
  const [invoiceTaxCode, setInvoiceTaxCode] = useState(user?.taxCode || "");
  const [invoiceAddress, setInvoiceAddress] = useState("");
  const [invoiceEmail, setInvoiceEmail] = useState(user?.email || "");

  // 3. Payment Method
  const [selectedMethod, setSelectedMethod] =
    useState<PaymentMethodOption["id"]>("vietqr");

  const [previewLoading, setPreviewLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paymentOptions, setPaymentOptions] =
    useState<KaggriCheckoutPaymentOptionsResponse | null>(null);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [optionsError, setOptionsError] = useState<string | null>(null);

  const checkoutProductIds = useMemo(
    () => [
      ...items.map((i) => i.productId),
      ...quotes.flatMap((q) => q.items.map((it) => it.productId)),
    ],
    [items, quotes]
  );
  const getProductImage = useProductImageLookup(checkoutProductIds);
  const [vendorSelectionsMap, setVendorSelectionsMap] = useState<
    Record<string, { mode: KaggriDebtPaymentMode; upfrontBps: number }>
  >({});
  const orderIdempotencyRef = useRef<{ signature: string; key: string } | null>(
    null
  );

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/auth/login?role=buyer&redirect=/buyer/checkout");
    } else if (items.length === 0) {
      fetchCart();
    }
  }, [isAuthenticated, items.length, fetchCart, router]);

  const matchedSelected =
    selectedCartItemIds.length > 0
      ? items.filter((i) => selectedCartItemIds.includes(i.id || i.productId))
      : [];

  const effectiveCartItems =
    matchedSelected.length > 0
      ? matchedSelected
      : items.filter((i) => i.isValidForCheckout !== false);

  const effectiveCartItemIds = effectiveCartItems
    .filter((i) => Boolean(i.id))
    .map((i) => i.id as string);

  // Countdown 15 minutes for active quote
  useEffect(() => {
    if (step !== "quote_review" || timeLeftSeconds <= 0) return;
    const timer = setInterval(() => {
      setTimeLeftSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step, timeLeftSeconds > 0]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const handleCreatePreview = useCallback(async () => {
    if (
      !recipientName.trim() ||
      !recipientPhone.trim() ||
      !province.trim() ||
      !ward.trim() ||
      !addressLine.trim()
    ) {
      Alert.alert(
        "Thiếu thông tin",
        "Vui lòng nhập đầy đủ họ tên, số điện thoại và địa chỉ giao hàng."
      );
      setIsEditingAddress(true);
      return;
    }

    const addressPayload = {
      recipientName: recipientName.trim(),
      recipientPhone: recipientPhone.trim(),
      province: province.trim(),
      district: district.trim() || undefined,
      ward: ward.trim(),
      addressLine: addressLine.trim(),
      deliveryNote: deliveryNote.trim() || undefined,
    };
    setStoreAddress(addressPayload);

    setPreviewLoading(true);
    try {
      const res = await checkoutService.preview({
        cartItemIds: effectiveCartItemIds.length > 0 ? effectiveCartItemIds : undefined,
        deliveryAddress: addressPayload,
      });
      const list = res.quotes || [];
      if (list.length === 0) {
        Alert.alert("Không tạo được báo giá", "Vui lòng kiểm tra lại sản phẩm trong giỏ hàng.");
        return;
      }
      setQuotes(list);
      setSelectedQuoteIndex(0);
      const expMs = new Date(list[0].expiresAt).getTime();
      const rem = Math.max(0, Math.floor((expMs - Date.now()) / 1000));
      setTimeLeftSeconds(rem > 0 ? rem : 15 * 60);
      setStep("quote_review");
    } catch (err) {
      Alert.alert(
        "Lỗi tạo báo giá",
        err instanceof Error ? err.message : "Không thể tạo báo giá xem trước."
      );
    } finally {
      setPreviewLoading(false);
    }
  }, [
    recipientName,
    recipientPhone,
    province,
    district,
    ward,
    addressLine,
    deliveryNote,
    effectiveCartItemIds,
    setStoreAddress,
    setQuotes,
  ]);

  const activeQuote = quotes[selectedQuoteIndex] || quotes[0] || null;

  useEffect(() => {
    if (step !== "quote_review" || !activeQuote?.id) return;
    let active = true;
    setOptionsLoading(true);
    setOptionsError(null);
    creditService
      .getCheckoutPaymentOptions(activeQuote.id)
      .then((res) => {
        if (!active) return;
        setPaymentOptions(res);
        const initial: Record<
          string,
          { mode: KaggriDebtPaymentMode; upfrontBps: number }
        > = {};
        for (const vg of res.vendorGroups) {
          const fullOpt =
            vg.options.find((o) => o.mode === "FULL_PAYMENT" && o.eligible) ||
            vg.options.find((o) => o.eligible) ||
            vg.options[0];
          if (fullOpt) {
            initial[vg.vendorGroupId] = {
              mode: fullOpt.mode,
              upfrontBps: fullOpt.defaultUpfrontBps,
            };
          }
        }
        setVendorSelectionsMap(initial);
      })
      .catch((err) => {
        if (!active) return;
        setOptionsError(
          err instanceof Error
            ? err.message
            : "Không thể tải tùy chọn thanh toán công nợ."
        );
      })
      .finally(() => {
        if (active) setOptionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [step, activeQuote?.id]);

  const computeGroupPaySummary = (
    vendorGroupId: string,
    fallbackGoods: number,
    fallbackShip: number
  ) => {
    const vg = paymentOptions?.vendorGroups.find(
      (g) => g.vendorGroupId === vendorGroupId
    );
    const sel = vendorSelectionsMap[vendorGroupId];
    const opt = vg?.options.find((o) => o.mode === sel?.mode);
    if (!vg || !sel || !opt) {
      return {
        payNowVnd: fallbackGoods + fallbackShip,
        creditVnd: 0,
      };
    }
    if (sel.mode === "FULL_PAYMENT") {
      return {
        payNowVnd: vg.goodsAmountVnd + vg.shippingFeeVnd,
        creditVnd: 0,
      };
    }
    if (sel.mode === "FULL_CREDIT") {
      return {
        payNowVnd: vg.shippingFeeVnd,
        creditVnd: vg.goodsAmountVnd,
      };
    }
    const bps = Math.max(
      opt.minUpfrontBps,
      Math.min(opt.maxUpfrontBps, sel.upfrontBps)
    );
    const upfrontGoods = computeUpfrontGoodsVnd(vg.goodsAmountVnd, bps);
    return {
      payNowVnd: upfrontGoods + vg.shippingFeeVnd,
      creditVnd: Math.max(0, vg.goodsAmountVnd - upfrontGoods),
    };
  };

  const totalPayNowVnd = activeQuote
    ? activeQuote.vendorGroups.reduce(
        (sum, vg) =>
          sum +
          computeGroupPaySummary(
            vg.id,
            vg.merchandiseSubtotalVnd,
            vg.shippingFeeVnd
          ).payNowVnd,
        0
      )
    : 0;

  const totalCreditVnd = activeQuote
    ? activeQuote.vendorGroups.reduce(
        (sum, vg) =>
          sum +
          computeGroupPaySummary(
            vg.id,
            vg.merchandiseSubtotalVnd,
            vg.shippingFeeVnd
          ).creditVnd,
        0
      )
    : 0;

  const handleProceedToPayos = async () => {
    if (!activeQuote) return;
    if (activeQuote.isExpired || timeLeftSeconds <= 0) {
      Alert.alert(
        "Hết hạn báo giá",
        "Báo giá thanh toán đã hết hạn hiệu lực 15 phút. Vui lòng tạo lại báo giá mới.",
        [{ text: "Tạo lại", onPress: handleCreatePreview }]
      );
      return;
    }

    let vendorSelections: KaggriCheckoutVendorSelection[] | undefined;
    if (paymentOptions && paymentOptions.checkoutQuoteId === activeQuote.id) {
      try {
        vendorSelections = paymentOptions.vendorGroups.map((vg) => {
          const sel = vendorSelectionsMap[vg.vendorGroupId];
          const mode = sel?.mode || "FULL_PAYMENT";
          const opt = vg.options.find((o) => o.mode === mode);
          if (!opt || !opt.eligible) {
            throw new Error(
              `Nhóm hàng ${vg.vendorName} chưa chọn phương thức thanh toán hợp lệ.`
            );
          }
          const groupPay = computeGroupPaySummary(
            vg.vendorGroupId,
            vg.goodsAmountVnd,
            vg.shippingFeeVnd
          );
          if (mode !== "FULL_PAYMENT" && groupPay.creditVnd > vg.availableCreditVnd) {
            throw new Error(
              `Nhóm hàng ${vg.vendorName} vượt quá hạn mức khả dụng (${formatVND(vg.availableCreditVnd)}). Vui lòng tăng tỷ lệ trả trước.`
            );
          }
          return {
            vendorGroupId: vg.vendorGroupId,
            paymentMode: mode,
            ...(mode === "DEPOSIT_ON_RECEIPT" || mode === "PARTIAL_CREDIT"
              ? { upfrontBps: sel?.upfrontBps ?? opt.defaultUpfrontBps }
              : {}),
            ...(opt.policyVersionId
              ? { policyVersionId: opt.policyVersionId }
              : {}),
            policyFingerprint: opt.policyFingerprint,
          };
        });
      } catch (validationErr) {
        Alert.alert(
          "Không thể đặt đơn",
          validationErr instanceof Error
            ? validationErr.message
            : "Vui lòng kiểm tra lại phương thức thanh toán."
        );
        return;
      }
    }

    const reqSignature = JSON.stringify({
      quoteId: activeQuote.id,
      vendorSelections: vendorSelections ?? null,
    });
    if (orderIdempotencyRef.current?.signature !== reqSignature) {
      orderIdempotencyRef.current = {
        signature: reqSignature,
        key: createIdempotencyKey(),
      };
    }

    setSubmitting(true);
    try {
      const order = await orderService.createOrder(
        activeQuote.id,
        orderIdempotencyRef.current.key,
        vendorSelections
      );
      orderIdempotencyRef.current = null;
      setCreatedOrders([order]);
      await fetchCart();

      const upfrontDue = order.requiredUpfrontTotalVnd ?? order.totalVnd;
      if (
        upfrontDue <= 0 ||
        order.status === "FINANCIAL_AUTHORIZED" ||
        order.status === "PENDING_SUPPLIER_CONFIRMATION" ||
        order.status === "AWAITING_VENDOR_CONFIRMATION"
      ) {
        router.replace(`/buyer/order-success?orderId=${order.id}`);
        return;
      }

      // Open in-app PayOS WebView inside PaymentScreen
      router.replace(`/buyer/payment?orderId=${order.id}&autoOpenPayos=1`);
    } catch (err) {
      Alert.alert(
        "Lỗi tạo đơn hàng",
        err instanceof Error ? err.message : "Không thể tạo đơn hàng."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const estimatedItemsTotal = effectiveCartItems.reduce((s, i) => s + i.amount, 0);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 12) }]}>
        <Pressable
          onPress={() => (step === "quote_review" ? setStep("form") : router.back())}
          style={styles.iconBtn}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
        >
          <MaterialIcons name="arrow-back" size={22} color={colors.onSurface} />
        </Pressable>
        <Text style={styles.topTitle} accessibilityRole="header">
          {step === "form" ? "Thông tin đặt hàng" : "Chi tiết báo giá xem trước"}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.stepperWrap}>
        <Stepper
          steps={[
            { key: "form", label: "Thông tin giao nhận" },
            { key: "quote", label: "Xem báo giá & Thanh toán" },
          ]}
          current={step === "form" ? 0 : 1}
        />
      </View>

      {step === "form" ? (
        <>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scroll}
          >
            {/* 1. Delivery Address */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionTitleRow}>
                  <MaterialIcons name="location-on" size={18} color={colors.primary} />
                  <Text style={styles.sectionTitle}>1. Địa chỉ giao nhận hàng</Text>
                </View>
                <Pressable onPress={() => setIsEditingAddress((v) => !v)}>
                  <Text style={styles.editLink}>
                    {isEditingAddress ? "Thu gọn" : "Chỉnh sửa"}
                  </Text>
                </Pressable>
              </View>

              {isEditingAddress ? (
                <View style={styles.formGap}>
                  <TextInput
                    style={styles.input}
                    placeholder="Họ và tên người nhận *"
                    placeholderTextColor={colors.muted}
                    autoComplete="name"
                    textContentType="name"
                    returnKeyType="next"
                    value={recipientName}
                    onChangeText={setRecipientName}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Số điện thoại *"
                    placeholderTextColor={colors.muted}
                    keyboardType="phone-pad"
                    autoComplete="tel"
                    textContentType="telephoneNumber"
                    returnKeyType="next"
                    value={recipientPhone}
                    onChangeText={setRecipientPhone}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Tỉnh / Thành phố *"
                    placeholderTextColor={colors.muted}
                    returnKeyType="next"
                    value={province}
                    onChangeText={setProvince}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Quận / Huyện"
                    placeholderTextColor={colors.muted}
                    returnKeyType="next"
                    value={district}
                    onChangeText={setDistrict}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Phường / Xã *"
                    placeholderTextColor={colors.muted}
                    returnKeyType="next"
                    value={ward}
                    onChangeText={setWard}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Số nhà, tên đường *"
                    placeholderTextColor={colors.muted}
                    autoComplete="street-address"
                    textContentType="fullStreetAddress"
                    returnKeyType="next"
                    value={addressLine}
                    onChangeText={setAddressLine}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Ghi chú giao hàng"
                    placeholderTextColor={colors.muted}
                    returnKeyType="done"
                    value={deliveryNote}
                    onChangeText={setDeliveryNote}
                  />
                </View>
              ) : (
                <View style={styles.addressSummary}>
                  <Text style={styles.addressName}>
                    {recipientName} • {recipientPhone}
                  </Text>
                  <Text style={styles.addressLine}>
                    {[addressLine, ward, district, province].filter(Boolean).join(", ")}
                  </Text>
                  {deliveryNote ? (
                    <Text style={styles.addressNote}>Ghi chú: {deliveryNote}</Text>
                  ) : null}
                </View>
              )}
            </View>

            {/* 2. VAT Invoice Option */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionTitleRow}>
                  <MaterialIcons name="receipt" size={18} color={colors.primary} />
                  <Text style={styles.sectionTitle}>2. Hóa đơn giá trị gia tăng (VAT)</Text>
                </View>
                <Switch
                  value={invoiceRequested}
                  onValueChange={setInvoiceRequested}
                  trackColor={{ false: colors.line, true: colors.primary }}
                />
              </View>
              {invoiceRequested ? (
                <View style={styles.formGap}>
                  <TextInput
                    style={styles.input}
                    placeholder="Tên đơn vị / Doanh nghiệp"
                    placeholderTextColor={colors.muted}
                    returnKeyType="next"
                    value={invoiceCompany}
                    onChangeText={setInvoiceCompany}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Mã số thuế"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                    returnKeyType="next"
                    value={invoiceTaxCode}
                    onChangeText={setInvoiceTaxCode}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Địa chỉ xuất hóa đơn"
                    placeholderTextColor={colors.muted}
                    returnKeyType="next"
                    value={invoiceAddress}
                    onChangeText={setInvoiceAddress}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Email nhận hóa đơn điện tử"
                    placeholderTextColor={colors.muted}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    textContentType="emailAddress"
                    returnKeyType="done"
                    value={invoiceEmail}
                    onChangeText={setInvoiceEmail}
                  />
                </View>
              ) : (
                <Text style={styles.mutedHint}>Không yêu cầu xuất hóa đơn VAT cho đơn này.</Text>
              )}
            </View>

            {/* 3. Payment Method Selection (3 options matching Web) */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionTitleRow}>
                <MaterialIcons name="payments" size={18} color={colors.primary} />
                <Text style={styles.sectionTitle}>3. Phương thức thanh toán</Text>
              </View>
              <View style={styles.formGap}>
                {PAYMENT_METHODS.map((pm) => {
                  const active = selectedMethod === pm.id;
                  return (
                    <Pressable
                      key={pm.id}
                      style={[styles.methodCard, active && styles.methodCardActive]}
                      onPress={() => setSelectedMethod(pm.id)}
                    >
                      <View style={styles.methodHeader}>
                        <View style={styles.methodLeft}>
                          <MaterialIcons
                            name={pm.icon}
                            size={20}
                            color={active ? colors.primary : colors.onSurfaceVariant}
                          />
                          <Text style={styles.methodTitle}>{pm.title}</Text>
                        </View>
                        <View style={styles.methodBadge}>
                          <Text style={styles.methodBadgeText}>{pm.badge}</Text>
                        </View>
                      </View>
                      <Text style={styles.methodDesc}>{pm.description}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* 4. Selected Cart Products */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionTitleRow}>
                <MaterialIcons name="shopping-bag" size={18} color={colors.primary} />
                <Text style={styles.sectionTitle}>
                  4. Sản phẩm trong giỏ ({effectiveCartItems.length})
                </Text>
              </View>
              {effectiveCartItems.map((item) => (
                <View key={item.productId} style={styles.quoteItemRow}>
                  <View style={styles.quoteItemThumb}>
                    <RemoteImage
                      uri={item.imageUrl || getProductImage(item.productId)}
                      preferredWidth={330}
                      style={styles.quoteItemThumbImg}
                      resizeMode="cover"
                      fallback={<Text style={{ fontSize: 20 }}>{item.image || "🌿"}</Text>}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.quoteItemName}>{item.name}</Text>
                    <Text style={styles.quoteItemMeta}>
                      {item.vendorName} • {item.qty} {item.unit} × {formatVND(item.unitPrice)}
                    </Text>
                  </View>
                  <Text style={styles.quoteItemTotal}>{formatVND(item.amount)}</Text>
                </View>
              ))}
            </View>
          </ScrollView>

          <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom + 8, 14) }]}>
            <View>
              <Text style={styles.bottomLabel}>Tạm tính tiền hàng</Text>
              <Text style={styles.bottomTotal}>{formatVND(estimatedItemsTotal)}</Text>
            </View>
            <Pressable
              style={[styles.placeOrderBtn, previewLoading && { opacity: 0.6 }]}
              disabled={previewLoading}
              onPress={handleCreatePreview}
            >
              {previewLoading ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <Text style={styles.placeOrderText}>Tạo báo giá xem trước</Text>
              )}
            </Pressable>
          </View>
        </>
      ) : (
        <>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
            {/* 15-minute Quote Countdown */}
            <View
              style={[
                styles.timerBanner,
                timeLeftSeconds <= 0 && { backgroundColor: "#FEF2F2", borderColor: "#FECACA" },
              ]}
            >
              <MaterialIcons
                name="schedule"
                size={18}
                color={timeLeftSeconds > 0 ? colors.secondary : colors.error}
              />
              <Text
                style={[
                  styles.timerBannerText,
                  timeLeftSeconds <= 0 && { color: colors.error },
                ]}
              >
                {timeLeftSeconds > 0
                  ? `Báo giá có hiệu lực trong: ${formatTimer(timeLeftSeconds)} (15 phút)`
                  : "Báo giá đã hết hạn 15 phút. Vui lòng tạo lại báo giá."}
              </Text>
            </View>

            {/* Quote switcher if split into IN_STOCK + PREORDER */}
            {quotes.length > 1 ? (
              <View style={styles.quoteTabs}>
                {quotes.map((q, idx) => (
                  <Pressable
                    key={q.id}
                    style={[
                      styles.quoteTab,
                      selectedQuoteIndex === idx && styles.quoteTabActive,
                    ]}
                    onPress={() => setSelectedQuoteIndex(idx)}
                  >
                    <Text
                      style={[
                        styles.quoteTabText,
                        selectedQuoteIndex === idx && styles.quoteTabTextActive,
                      ]}
                    >
                      {q.checkoutType === "PREORDER" ? "Đặt trước" : "Giao ngay"} •{" "}
                      {formatVND(q.totalVnd)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            {activeQuote ? (
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>
                    {activeQuote.checkoutType === "PREORDER"
                      ? "Báo giá Đặt trước (Preorder)"
                      : "Báo giá Giao ngay (In-stock)"}
                  </Text>
                  <Text style={styles.quoteSubtotal}>{formatVND(activeQuote.totalVnd)}</Text>
                </View>

                {activeQuote.vendorGroups.map((vg) => {
                  const optGroup = paymentOptions?.vendorGroups.find(
                    (g) => g.vendorGroupId === vg.id
                  );
                  const currentSel = vendorSelectionsMap[vg.id];
                  const selectedOpt = optGroup?.options.find(
                    (o) => o.mode === currentSel?.mode
                  );
                  const groupPay = computeGroupPaySummary(
                    vg.id,
                    vg.merchandiseSubtotalVnd,
                    vg.shippingFeeVnd
                  );

                  return (
                    <View key={vg.id} style={styles.vendorGroup}>
                      <View style={styles.vendorGroupHeader}>
                        <Text style={styles.vendorName}>{vg.vendorDisplayName}</Text>
                        <Text style={styles.vendorShip}>
                          Phí VC: {formatVND(vg.shippingFeeVnd)}
                        </Text>
                      </View>
                      {vg.items.map((item) => {
                        const cartMatch = items.find((ci) => ci.productId === item.productId);
                        return (
                        <View key={item.id} style={styles.quoteItemRow}>
                          <View style={styles.quoteItemThumb}>
                            <RemoteImage
                              uri={cartMatch?.imageUrl || getProductImage(item.productId)}
                              preferredWidth={330}
                              style={styles.quoteItemThumbImg}
                              resizeMode="cover"
                              fallback={<Text style={{ fontSize: 20 }}>{cartMatch?.image || "🌿"}</Text>}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.quoteItemName}>
                              {item.productNameSnapshot}
                            </Text>
                            <Text style={styles.quoteItemMeta}>
                              {item.quantity} × {formatVND(item.unitPriceVnd)}
                            </Text>
                          </View>
                          <Text style={styles.quoteItemTotal}>
                            {formatVND(item.lineSubtotalVnd)}
                          </Text>
                        </View>
                        );
                      })}

                      {optionsLoading ? (
                        <View style={styles.optionsLoadingRow}>
                          <ActivityIndicator size="small" color={colors.primary} />
                          <Text style={styles.mutedHint}>
                            Đang tải phương thức thanh toán & hạn mức...
                          </Text>
                        </View>
                      ) : optionsError ? (
                        <Text style={[styles.mutedHint, { color: colors.error }]}>
                          {optionsError}
                        </Text>
                      ) : optGroup ? (
                        <View style={styles.vendorPaymentBox}>
                          <View style={styles.vendorCreditMeta}>
                            <Text style={styles.vendorCreditLabel}>
                              Phương thức thanh toán nhóm đơn
                            </Text>
                            <Text style={styles.vendorCreditAvail}>
                              Hạn mức khả dụng:{" "}
                              {formatVND(optGroup.availableCreditVnd)}
                            </Text>
                          </View>
                          {optGroup.options.map((opt) => {
                            const isSelected = currentSel?.mode === opt.mode;
                            return (
                              <Pressable
                                key={opt.mode}
                                disabled={!opt.eligible}
                                onPress={() =>
                                  setVendorSelectionsMap((prev) => ({
                                    ...prev,
                                    [vg.id]: {
                                      mode: opt.mode,
                                      upfrontBps: opt.defaultUpfrontBps,
                                    },
                                  }))
                                }
                                style={[
                                  styles.debtModeCard,
                                  isSelected && styles.debtModeCardActive,
                                  !opt.eligible && styles.debtModeCardDisabled,
                                ]}
                              >
                                <View style={styles.debtModeHeader}>
                                  <MaterialIcons
                                    name={
                                      isSelected
                                        ? "radio-button-checked"
                                        : "radio-button-unchecked"
                                    }
                                    size={18}
                                    color={
                                      !opt.eligible
                                        ? colors.muted
                                        : isSelected
                                          ? colors.primary
                                          : colors.onSurfaceVariant
                                    }
                                  />
                                  <Text
                                    style={[
                                      styles.debtModeTitle,
                                      !opt.eligible && { color: colors.muted },
                                    ]}
                                  >
                                    {getPaymentModeLabel(opt.mode)}
                                  </Text>
                                  <Text style={styles.debtModeDue}>{opt.dueLabel}</Text>
                                </View>
                                {opt.eligible ? (
                                  <Text style={styles.debtModeSub}>
                                    Trả ngay: {formatVND(opt.payNowVnd)} · Công nợ:{" "}
                                    {formatVND(opt.remainingGoodsVnd)}
                                  </Text>
                                ) : (
                                  <Text style={styles.debtModeBlocked}>
                                    {getCreditBlockedReasonText(
                                      opt.blockedReasons[0] || "CREDIT_NOT_APPROVED"
                                    )}
                                  </Text>
                                )}
                              </Pressable>
                            );
                          })}

                          {selectedOpt &&
                          (selectedOpt.mode === "DEPOSIT_ON_RECEIPT" ||
                            selectedOpt.mode === "PARTIAL_CREDIT") &&
                          selectedOpt.maxUpfrontBps > selectedOpt.minUpfrontBps ? (
                            <View style={styles.bpsAdjustRow}>
                              <Text style={styles.bpsLabel}>
                                Tỷ lệ trả trước:{" "}
                                {Math.round(
                                  (currentSel?.upfrontBps ??
                                    selectedOpt.defaultUpfrontBps) / 100
                                )}
                                % (tối thiểu{" "}
                                {Math.ceil(selectedOpt.minUpfrontBps / 100)}%)
                              </Text>
                              <View style={styles.bpsControls}>
                                <Pressable
                                  style={styles.bpsBtn}
                                  onPress={() =>
                                    setVendorSelectionsMap((prev) => {
                                      const cur =
                                        prev[vg.id]?.upfrontBps ??
                                        selectedOpt.defaultUpfrontBps;
                                      const next = Math.max(
                                        selectedOpt.minUpfrontBps,
                                        cur - 500
                                      );
                                      return {
                                        ...prev,
                                        [vg.id]: {
                                          mode: selectedOpt.mode,
                                          upfrontBps: next,
                                        },
                                      };
                                    })
                                  }
                                >
                                  <Text style={styles.bpsBtnText}>-5%</Text>
                                </Pressable>
                                <Pressable
                                  style={styles.bpsBtn}
                                  onPress={() =>
                                    setVendorSelectionsMap((prev) => {
                                      const cur =
                                        prev[vg.id]?.upfrontBps ??
                                        selectedOpt.defaultUpfrontBps;
                                      const next = Math.min(
                                        selectedOpt.maxUpfrontBps,
                                        cur + 500
                                      );
                                      return {
                                        ...prev,
                                        [vg.id]: {
                                          mode: selectedOpt.mode,
                                          upfrontBps: next,
                                        },
                                      };
                                    })
                                  }
                                >
                                  <Text style={styles.bpsBtnText}>+5%</Text>
                                </Pressable>
                              </View>
                            </View>
                          ) : null}

                          <View style={styles.groupPaySummary}>
                            <Text style={styles.mutedHint}>
                              Trả ngay nhóm này: {formatVND(groupPay.payNowVnd)}
                            </Text>
                            {groupPay.creditVnd > 0 ? (
                              <Text style={styles.creditHighlight}>
                                Công nợ: {formatVND(groupPay.creditVnd)}
                              </Text>
                            ) : null}
                          </View>
                        </View>
                      ) : null}
                    </View>
                  );
                })}

                <View style={styles.divider} />
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Tiền hàng</Text>
                  <Text style={styles.summaryValue}>
                    {formatVND(activeQuote.merchandiseSubtotalVnd)}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Phí vận chuyển</Text>
                  <Text style={styles.summaryValue}>
                    {formatVND(activeQuote.shippingFeeVnd)}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Tổng giá trị đơn hàng</Text>
                  <Text style={styles.summaryValue}>
                    {formatVND(activeQuote.totalVnd)}
                  </Text>
                </View>
                {totalCreditVnd > 0 ? (
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>
                      Mua chịu / trả khi nhận hàng
                    </Text>
                    <Text style={[styles.summaryValue, { color: colors.secondary }]}>
                      {formatVND(totalCreditVnd)}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.summaryRow}>
                  <Text style={styles.grandLabel}>Cần thanh toán ngay</Text>
                  <Text style={styles.grandValue}>
                    {formatVND(totalPayNowVnd)}
                  </Text>
                </View>
              </View>
            ) : null}
          </ScrollView>

          <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom + 8, 14) }]}>
            <Pressable style={styles.backStepBtn} onPress={() => setStep("form")}>
              <Text style={styles.backStepText}>Chỉnh sửa</Text>
            </Pressable>
            <Pressable
              style={[
                styles.placeOrderBtn,
                (submitting || timeLeftSeconds <= 0 || !activeQuote) && { opacity: 0.5 },
              ]}
              disabled={submitting || timeLeftSeconds <= 0 || !activeQuote}
              onPress={handleProceedToPayos}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <Text style={styles.placeOrderText}>
                  {totalPayNowVnd <= 0 ? "Xác nhận đặt đơn" : "Thanh toán PayOS"}
                </Text>
              )}
            </Pressable>
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surfaceContainerLow },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingBottom: 12,
    backgroundColor: colors.panel,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  topTitle: { fontSize: fontSize.md, fontWeight: fontWeight.bold, color: colors.onSurface },
  stepperWrap: {
    backgroundColor: colors.panel,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  scroll: { padding: spacing.md, gap: 12, paddingBottom: 110 },
  sectionCard: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    gap: 10,
    ...shadows.sm,
  },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1 },
  sectionTitle: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.onSurface },
  editLink: { fontSize: fontSize.xs, fontWeight: fontWeight.bold, color: colors.primary },
  formGap: { gap: 8 },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: fontSize.sm,
    color: colors.onSurface,
    backgroundColor: colors.surfaceContainerLowest,
  },
  addressSummary: { gap: 4 },
  addressName: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold, color: colors.onSurface },
  addressLine: { fontSize: fontSize.xs, color: colors.onSurfaceVariant, lineHeight: 18 },
  addressNote: { fontSize: fontSize.xs, color: colors.secondary, fontStyle: "italic" },
  mutedHint: { fontSize: fontSize.xs, color: colors.onSurfaceVariant },
  methodCard: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: borderRadius.md,
    padding: 12,
    gap: 4,
    backgroundColor: colors.surfaceContainerLowest,
  },
  methodCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.greenSoft,
  },
  methodHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  methodLeft: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  methodTitle: { fontSize: fontSize.xs, fontWeight: fontWeight.bold, color: colors.onSurface, flex: 1 },
  methodBadge: {
    backgroundColor: colors.panel,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
  },
  methodBadgeText: { fontSize: 10, fontWeight: fontWeight.bold, color: colors.primary },
  methodDesc: { fontSize: 11, color: colors.onSurfaceVariant, lineHeight: 16 },
  timerBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
    padding: 12,
    borderRadius: borderRadius.md,
  },
  timerBannerText: { flex: 1, fontSize: fontSize.xs, fontWeight: fontWeight.bold, color: colors.secondary },
  quoteTabs: { flexDirection: "row", gap: 8 },
  quoteTab: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: borderRadius.md,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
  },
  quoteTabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  quoteTabText: { fontSize: fontSize.xs, fontWeight: fontWeight.bold, color: colors.onSurface },
  quoteTabTextActive: { color: colors.onPrimary },
  quoteSubtotal: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.primary },
  vendorGroup: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8, gap: 6 },
  vendorGroupHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  vendorName: { fontSize: fontSize.xs, fontWeight: fontWeight.bold, color: colors.onSurface },
  vendorShip: { fontSize: 11, color: colors.onSurfaceVariant },
  quoteItemRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  quoteItemThumb: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.md,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  quoteItemThumbImg: { width: "100%", height: "100%" },
  quoteItemName: { fontSize: fontSize.xs, color: colors.onSurface, fontWeight: fontWeight.medium },
  quoteItemMeta: { fontSize: 11, color: colors.onSurfaceVariant },
  quoteItemTotal: { fontSize: fontSize.xs, fontWeight: fontWeight.semibold, color: colors.onSurface },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  summaryLabel: { fontSize: fontSize.xs, color: colors.onSurfaceVariant },
  summaryValue: { fontSize: fontSize.xs, fontWeight: fontWeight.semibold, color: colors.onSurface },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 4 },
  grandLabel: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.onSurface },
  grandValue: { fontSize: fontSize.md, fontWeight: fontWeight.bold, color: colors.primary },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.panel,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingHorizontal: spacing.md,
    paddingTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  bottomLabel: { fontSize: 11, color: colors.onSurfaceVariant },
  bottomTotal: { fontSize: fontSize.lg, fontWeight: fontWeight.bold, color: colors.primary },
  backStepBtn: {
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: borderRadius.lg,
  },
  backStepText: { color: colors.onSurface, fontWeight: fontWeight.bold, fontSize: fontSize.sm },
  placeOrderBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: borderRadius.lg,
    minWidth: 165,
    alignItems: "center",
  },
  placeOrderText: { color: colors.onPrimary, fontWeight: fontWeight.bold, fontSize: fontSize.sm },
  optionsLoadingRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6 },
  vendorPaymentBox: { marginTop: 6, gap: 6 },
  vendorCreditMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 4,
  },
  vendorCreditLabel: { fontSize: 11, fontWeight: fontWeight.bold, color: colors.onSurface },
  vendorCreditAvail: { fontSize: 11, fontWeight: fontWeight.semibold, color: colors.primary },
  debtModeCard: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: borderRadius.md,
    padding: 10,
    gap: 4,
    backgroundColor: colors.surfaceContainerLowest,
  },
  debtModeCardActive: { borderColor: colors.primary, backgroundColor: colors.greenSoft },
  debtModeCardDisabled: { opacity: 0.65, backgroundColor: colors.bg },
  debtModeHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  debtModeTitle: { flex: 1, fontSize: 12, fontWeight: fontWeight.bold, color: colors.onSurface },
  debtModeDue: { fontSize: 10, fontWeight: fontWeight.semibold, color: colors.secondary },
  debtModeSub: { fontSize: 11, color: colors.onSurfaceVariant, paddingLeft: 24 },
  debtModeBlocked: { fontSize: 11, color: colors.error, paddingLeft: 24 },
  bpsAdjustRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.bg,
    borderRadius: borderRadius.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  bpsLabel: { fontSize: 11, fontWeight: fontWeight.semibold, color: colors.onSurface },
  bpsControls: { flexDirection: "row", gap: 8 },
  bpsBtn: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: borderRadius.sm,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: colors.panel,
  },
  bpsBtnText: { fontSize: 11, fontWeight: fontWeight.bold, color: colors.primary },
  groupPaySummary: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 2,
  },
  creditHighlight: { fontSize: 11, fontWeight: fontWeight.bold, color: colors.secondary },
});
