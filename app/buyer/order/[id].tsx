import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import {
  colors,
  fontSize,
  fontWeight,
  spacing,
  borderRadius,
  serifFont,
  tabularNums,
} from "@/theme";
import { OrderTimeline } from "@/components/OrderTimeline";
import { RemoteImage } from "@/components/RemoteImage";
import { orderService, paymentService, formatSaleUnit } from "@/services";
import { useProductImageLookup } from "@/utils/product-image-map";
import type {
  KaggriOrderPayment,
  KaggriOrderStatusHistory,
  KaggriParentOrder,
} from "@/services/api";
import {
  formatVND,
  formatDate,
  formatDateTime,
  getParentOrderStatusText,
  getPaymentModeLabel,
  getVendorOrderStatusText,
  getStatusChipColor,
} from "@/utils";
import { getProviderLabelVi, getStatusLabelVi } from "@/utils/labels";

const CANCELLABLE_STATUSES = new Set([
  "AWAITING_PAYMENT",
  "PENDING_PAYMENT",
  "READY_FOR_PAYMENT",
  "AWAITING_VENDOR_CONFIRMATION",
  "PENDING_SUPPLIER_CONFIRMATION",
  "PARTIALLY_CONFIRMED",
  "CONFIRMED",
]);

function getActorLabel(actorType: string): string {
  switch (actorType) {
    case "BUYER":
      return "Người mua";
    case "VENDOR":
      return "Nhà cung cấp";
    case "ADMIN":
      return "Quản trị viên";
    case "SYSTEM":
      return "Hệ thống Kaggri";
    default:
      return actorType;
  }
}

function getPaymentStatusLabel(status?: string | null): string {
  if (!status) return "Chưa thanh toán";
  return getStatusLabelVi(status);
}

function getHeroTheme(order: KaggriParentOrder): {
  bg: string;
  border: string;
  text: string;
  subText: string;
  icon: React.ComponentProps<typeof MaterialIcons>["name"];
  isError?: boolean;
} {
  const vendorStatuses = order.vendorOrders.map((vo) => vo.status);
  if (
    order.status === "CANCELLED" ||
    order.status === "REJECTED" ||
    order.status === "EXPIRED" ||
    order.status === "PAYMENT_EXPIRED" ||
    order.status === "CONFIRMATION_EXPIRED"
  ) {
    return {
      bg: colors.badgeRedBg,
      border: colors.errorContainer,
      text: colors.danger,
      subText: colors.badgeRedText,
      icon: "cancel",
      isError: true,
    };
  }
  if (
    order.status === "AWAITING_PAYMENT" ||
    order.status === "PENDING_PAYMENT" ||
    order.status === "READY_FOR_PAYMENT" ||
    order.status === "PAYMENT_PROCESSING" ||
    order.status === "AWAITING_VENDOR_CONFIRMATION" ||
    order.status === "PENDING_SUPPLIER_CONFIRMATION" ||
    order.status === "PARTIALLY_CONFIRMED"
  ) {
    return {
      bg: colors.badgeAmberBg,
      border: "#ebd8b2",
      text: colors.onSecondaryFixed,
      subText: colors.badgeAmberText,
      icon: "schedule",
    };
  }
  if (vendorStatuses.includes("SHIPPED")) {
    return {
      bg: "#eef5fc",
      border: "#c8dff6",
      text: "#174a82",
      subText: "#1d5fa7",
      icon: "local-shipping",
    };
  }
  return {
    bg: colors.dark,
    border: colors.dark,
    text: colors.white,
    subText: colors.primaryFixedDim,
    icon: "verified",
  };
}

function getProgressStepIndex(order: KaggriParentOrder): number {
  const vendorStatuses = order.vendorOrders.map((vo) => vo.status);
  if (
    order.status === "COMPLETED" ||
    (vendorStatuses.length > 0 &&
      vendorStatuses.every((s) => s === "DELIVERED" || s === "COMPLETED"))
  ) {
    return 3;
  }
  if (
    vendorStatuses.some(
      (s) => s === "SHIPPED" || s === "READY_TO_SHIP" || s === "PREPARING"
    )
  ) {
    return 2;
  }
  if (
    order.status === "PAID" ||
    order.status === "CONFIRMED" ||
    order.paymentStatus === "SUCCEEDED"
  ) {
    return 1;
  }
  return 0;
}

function getProductEmoji(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("cà chua")) return "🍅";
  if (n.includes("cải") || n.includes("xà lách") || n.includes("rau")) return "🥬";
  if (n.includes("cà rốt") || n.includes("khoai")) return "🥕";
  if (n.includes("xoài") || n.includes("cam") || n.includes("sầu riêng")) return "🥭";
  if (n.includes("gạo") || n.includes("lúa")) return "🌾";
  if (n.includes("cà phê") || n.includes("tiêu")) return "🫘";
  return "🌿";
}

export default function BuyerOrderDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [order, setOrder] = useState<KaggriParentOrder | null>(null);
  const [history, setHistory] = useState<KaggriOrderStatusHistory[]>([]);
  const [payment, setPayment] = useState<KaggriOrderPayment | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acceptingVoId, setAcceptingVoId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const orderProductIds = useMemo(
    () =>
      order
        ? order.vendorOrders.flatMap((vo) => vo.items.map((it) => it.productId))
        : [],
    [order]
  );
  const getProductImage = useProductImageLookup(orderProductIds);

  const loadDetail = useCallback(
    async (isRefresh = false) => {
      if (!id) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const [detail, hist, pay] = await Promise.all([
          orderService.getBuyerOrderDetail(id),
          orderService.getOrderHistory(id).catch(() => []),
          paymentService.getOrderPayment(id).catch(() => null),
        ]);
        setOrder(detail);
        setHistory(hist);
        setPayment(pay);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Không thể tải chi tiết đơn hàng."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id]
  );

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleCancel = () => {
    if (!order) return;
    Alert.alert("Hủy đơn hàng", `Xác nhận hủy đơn #${order.orderNumber}?`, [
      { text: "Không", style: "cancel" },
      {
        text: "Hủy đơn",
        style: "destructive",
        onPress: async () => {
          try {
            await orderService.cancelBuyerOrder(order.id, "Người mua hủy đơn");
            await loadDetail();
          } catch (err) {
            Alert.alert(
              "Không thể hủy",
              err instanceof Error ? err.message : "Vui lòng thử lại."
            );
          }
        },
      },
    ]);
  };

  const handleAcceptDelivery = (vendorOrderId: string, voNumber: string) => {
    Alert.alert(
      "Xác nhận nghiệm thu",
      `Xác nhận đã nhận đủ và đạt chất lượng cho đơn #${voNumber}? Sau khi nghiệm thu, hệ thống sẽ ghi nhận công nợ (nếu có).`,
      [
        { text: "Chưa", style: "cancel" },
        {
          text: "Xác nhận nghiệm thu",
          onPress: async () => {
            setAcceptingVoId(vendorOrderId);
            try {
              await orderService.acceptDelivery(vendorOrderId, {});
              Alert.alert("Thành công", "Đã xác nhận nghiệm thu đơn hàng.");
              await loadDetail(true);
            } catch (err) {
              Alert.alert(
                "Lỗi nghiệm thu",
                err instanceof Error ? err.message : "Không thể nghiệm thu đơn hàng."
              );
            } finally {
              setAcceptingVoId(null);
            }
          },
        },
      ]
    );
  };

  const timelineSteps = history.map((h, index) => ({
    label: getParentOrderStatusText(h.toStatus),
    description: h.note || `Thực hiện bởi: ${getActorLabel(h.actorType)}`,
    time: formatDateTime(h.createdAt),
    status: (index === history.length - 1 ? "active" : "done") as
      | "active"
      | "done"
      | "pending",
    icon: (index === history.length - 1 ? "local-shipping" : "check") as any,
  }));

  const canCancel = order ? CANCELLABLE_STATUSES.has(order.status) : false;
  const canPay = order
    ? order.status === "AWAITING_PAYMENT" ||
      order.status === "PENDING_PAYMENT" ||
      order.status === "READY_FOR_PAYMENT"
    : false;

  return (
    <View style={styles.container}>
      {/* Consistent Light App Bar */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 12) }]}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(buyer)"))}
          style={styles.iconBtn}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
        >
          <MaterialIcons name="arrow-back" size={22} color={colors.dark} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1} accessibilityRole="header">
          {order ? `Đơn #${order.orderNumber}` : "Chi tiết đơn hàng"}
        </Text>
        <Pressable
          onPress={() => loadDetail(true)}
          style={styles.iconBtn}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel="Làm mới đơn hàng"
        >
          <MaterialIcons name="refresh" size={20} color={colors.dark} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : error || !order ? (
        <View style={styles.centerBox}>
          <Text style={styles.errorText}>{error || "Không tìm thấy đơn hàng."}</Text>
          <Pressable style={styles.primaryBtn} onPress={() => loadDetail()}>
            <Text style={styles.primaryBtnText}>Thử lại</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.scroll,
              { paddingBottom: insets.bottom + 100 },
            ]}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => loadDetail(true)}
                tintColor={colors.green}
                colors={[colors.green]}
              />
            }
          >
            {/* Hero Status Banner + 4-Step Progress */}
            {(() => {
              const theme = getHeroTheme(order);
              const activeStep = getProgressStepIndex(order);
              const steps = ["Đặt đơn", "Thanh toán", "Vận chuyển", "Hoàn tất"];
              return (
                <View
                  style={[
                    styles.statusCard,
                    { backgroundColor: theme.bg, borderColor: theme.border },
                  ]}
                >
                  <View style={styles.statusHeaderRow}>
                    <View style={styles.statusTitleRow}>
                      <MaterialIcons name={theme.icon} size={22} color={theme.text} />
                      <Text style={[styles.statusTitle, { color: theme.text }]}>
                        {getParentOrderStatusText(order.status)}
                      </Text>
                    </View>
                    <View style={styles.typePill}>
                      <Text style={styles.typePillText}>
                        {order.checkoutType === "PREORDER" ? "Đặt trước" : "Giao ngay"}
                      </Text>
                    </View>
                  </View>

                  <Text style={[styles.statusSub, { color: theme.subText }]}>
                    Thanh toán: {getPaymentStatusLabel(payment?.status || order.paymentStatus)} · Tạo lúc{" "}
                    {formatDateTime(order.createdAt)}
                  </Text>

                  {!theme.isError && (
                    <View style={styles.progressRow}>
                      {steps.map((label, idx) => {
                        const done = idx <= activeStep;
                        return (
                          <View key={label} style={styles.progressStep}>
                            <View style={styles.progressTrackRow}>
                              <View
                                style={[
                                  styles.progressDot,
                                  done
                                    ? { backgroundColor: colors.green }
                                    : { backgroundColor: colors.inputBorder },
                                ]}
                              />
                              {idx < steps.length - 1 && (
                                <View
                                  style={[
                                    styles.progressLine,
                                    idx < activeStep
                                      ? { backgroundColor: colors.green }
                                      : { backgroundColor: colors.inputBorder },
                                  ]}
                                />
                              )}
                            </View>
                            <Text
                              style={[
                                styles.progressLabel,
                                { color: done ? theme.text : theme.subText },
                                done && { fontWeight: fontWeight.bold },
                              ]}
                            >
                              {label}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            })()}

            {/* Delivery Address */}
            <View style={styles.card}>
              <View style={styles.cardHeadIcon}>
                <MaterialIcons name="location-on" size={18} color={colors.green} />
                <Text style={styles.cardTitle}>Địa chỉ nhận hàng</Text>
              </View>
              <Text style={styles.addrName}>
                {order.deliveryAddress.recipientName} ·{" "}
                {order.deliveryAddress.recipientPhone}
              </Text>
              <Text style={styles.addrLine}>
                {[
                  order.deliveryAddress.addressLine,
                  order.deliveryAddress.ward,
                  order.deliveryAddress.district,
                  order.deliveryAddress.province,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </Text>
              {order.deliveryAddress.deliveryNote ? (
                <Text style={styles.addrNote}>
                  Ghi chú giao: {order.deliveryAddress.deliveryNote}
                </Text>
              ) : null}
            </View>

            {/* Vendor Orders */}
            {order.vendorOrders.map((vo) => {
              const chipColor = getStatusChipColor(vo.status);
              return (
                <View key={vo.id} style={styles.card}>
                  <View style={styles.voHeader}>
                    <View style={styles.cardHeadIcon}>
                      <MaterialIcons name="storefront" size={18} color={colors.dark} />
                      <Text style={styles.cardTitle} numberOfLines={1}>
                        {vo.vendorDisplayName}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.voStatusPill,
                        { backgroundColor: `${chipColor}20` },
                      ]}
                    >
                      <Text style={[styles.voStatusText, { color: chipColor }]}>
                        {getVendorOrderStatusText(vo.status)}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.voCode}>Mã đơn NCC: #{vo.orderNumber}</Text>

                  {vo.estimatedReadyAt ? (
                    <View style={styles.infoNoteBox}>
                      <MaterialIcons name="event" size={14} color={colors.green} />
                      <Text style={styles.infoNoteText}>
                        Dự kiến sẵn sàng giao: {formatDate(vo.estimatedReadyAt)}
                      </Text>
                    </View>
                  ) : null}

                  {vo.vendorNote ? (
                    <Text style={styles.vendorNoteText}>
                      Ghi chú HTX: {vo.vendorNote}
                    </Text>
                  ) : null}

                  {vo.rejectionReason ? (
                    <View style={styles.rejectBox}>
                      <MaterialIcons name="error-outline" size={14} color={colors.danger} />
                      <Text style={styles.rejectText}>
                        Lý do từ chối: {vo.rejectionReason}
                      </Text>
                    </View>
                  ) : null}

                  {vo.items.map((item) => (
                    <View key={item.id} style={styles.itemRow}>
                      <View style={styles.itemThumb}>
                        <RemoteImage
                          uri={getProductImage(item.productId)}
                          preferredWidth={330}
                          style={styles.itemThumbImg}
                          resizeMode="cover"
                          fallback={
                            <Text style={{ fontSize: 20 }}>
                              {getProductEmoji(item.productNameSnapshot)}
                            </Text>
                          }
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemName} numberOfLines={2}>
                          {item.productNameSnapshot}
                        </Text>
                        <Text style={styles.itemMeta}>
                          {item.quantity} {formatSaleUnit(item.saleUnitSnapshot)} ×{" "}
                          {formatVND(item.unitPriceVnd)}
                        </Text>
                      </View>
                      <Text style={styles.itemTotal}>
                        {formatVND(item.lineSubtotalVnd)}
                      </Text>
                    </View>
                  ))}

                  <View style={styles.voTotalRow}>
                    <Text style={styles.voShip}>
                      Phí VC: {formatVND(vo.shippingFeeVnd)}
                    </Text>
                    <Text style={styles.voTotal}>
                      Tổng đơn HTX: {formatVND(vo.totalVnd)}
                    </Text>
                  </View>

                  {vo.paymentMode && vo.paymentMode !== "FULL_PAYMENT" ? (
                    <View style={styles.infoNoteBox}>
                      <MaterialIcons name="account-balance-wallet" size={14} color={colors.green} />
                      <Text style={styles.infoNoteText}>
                        {getPaymentModeLabel(vo.paymentMode)} · Trả trước{" "}
                        {formatVND(vo.requiredUpfrontTotalVnd ?? 0)} · Công nợ{" "}
                        {formatVND(vo.creditAmountVnd ?? 0)}
                      </Text>
                    </View>
                  ) : null}

                  {vo.status === "DELIVERED" ? (
                    <Pressable
                      style={[
                        styles.primaryBtn,
                        { marginTop: 8, alignItems: "center" },
                        acceptingVoId === vo.id && { opacity: 0.6 },
                      ]}
                      disabled={acceptingVoId === vo.id}
                      onPress={() => handleAcceptDelivery(vo.id, vo.orderNumber)}
                    >
                      {acceptingVoId === vo.id ? (
                        <ActivityIndicator size="small" color={colors.onPrimary} />
                      ) : (
                        <Text style={styles.primaryBtnText}>
                          Xác nhận nghiệm thu hàng
                        </Text>
                      )}
                    </Pressable>
                  ) : null}

                  {vo.acceptedAt &&
                  (vo.creditAmountVnd ?? 0) > 0 &&
                  vo.paymentMode === "DEPOSIT_ON_RECEIPT" ? (
                    <Pressable
                      style={[
                        styles.secondaryBtn,
                        { marginTop: 8, alignItems: "center" },
                      ]}
                      onPress={() =>
                        router.push(
                          `/buyer/debt-payment?vendorId=${vo.vendorId}&purpose=RECEIPT_BALANCE` as any
                        )
                      }
                    >
                      <Text style={styles.secondaryBtnText}>
                        Thanh toán phần còn lại khi nhận hàng
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })}

            {/* Cost Summary */}
            <View style={styles.card}>
              <View style={styles.cardHeadIcon}>
                <MaterialIcons name="receipt-long" size={18} color={colors.green} />
                <Text style={styles.cardTitle}>Chi tiết thanh toán</Text>
              </View>
              {payment?.provider ? (
                <View style={styles.sumRow}>
                  <Text style={styles.sumLabel}>Phương thức</Text>
                  <Text style={styles.sumVal}>{getProviderLabelVi(payment.provider)}</Text>
                </View>
              ) : null}
              <View style={styles.sumRow}>
                <Text style={styles.sumLabel}>Tiền hàng</Text>
                <Text style={styles.sumVal}>
                  {formatVND(order.merchandiseSubtotalVnd)}
                </Text>
              </View>
              <View style={styles.sumRow}>
                <Text style={styles.sumLabel}>Phí vận chuyển</Text>
                <Text style={styles.sumVal}>{formatVND(order.shippingFeeVnd)}</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.sumRow}>
                <Text style={styles.grandLabel}>Tổng giá trị đơn</Text>
                <Text style={styles.grandVal}>{formatVND(order.totalVnd)}</Text>
              </View>
              {(order.creditAmountVnd ?? 0) > 0 ? (
                <>
                  <View style={styles.sumRow}>
                    <Text style={styles.sumLabel}>Hình thức thanh toán</Text>
                    <Text style={styles.sumVal}>
                      {getPaymentModeLabel(order.paymentMode)}
                    </Text>
                  </View>
                  <View style={styles.sumRow}>
                    <Text style={styles.sumLabel}>Trả trước / đặt cọc</Text>
                    <Text style={styles.sumVal}>
                      {formatVND(order.requiredUpfrontTotalVnd ?? 0)}
                    </Text>
                  </View>
                  <View style={styles.sumRow}>
                    <Text style={styles.sumLabel}>Công nợ / trả khi nhận</Text>
                    <Text style={[styles.sumVal, { color: colors.amber }]}>
                      {formatVND(order.creditAmountVnd ?? 0)}
                    </Text>
                  </View>
                </>
              ) : null}
            </View>

            {/* Order History Timeline */}
            {timelineSteps.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Lịch sử trạng thái</Text>
                <OrderTimeline steps={timelineSteps} />
              </View>
            ) : null}
          </ScrollView>

          {/* Contextual Sticky Bottom Bar */}
          <View
            style={[
              styles.bottomBar,
              { paddingBottom: Math.max(insets.bottom + 8, 12) },
            ]}
          >
            {canCancel ? (
              <Pressable style={styles.cancelBtn} onPress={handleCancel}>
                <Text style={styles.cancelBtnText}>Hủy đơn hàng</Text>
              </Pressable>
            ) : (
              <Pressable
                style={styles.secondaryBtn}
                onPress={() =>
                  Alert.alert(
                    "Hỗ trợ đơn hàng",
                    `Nếu cần hỗ trợ về giao nhận hoặc chất lượng nông sản cho đơn #${order.orderNumber}, vui lòng liên hệ bộ phận hỗ trợ Kaggri qua tổng đài 1900 6868 hoặc email hotro@kaggri.vn kèm mã đơn hàng.`
                  )
                }
              >
                <Text style={styles.secondaryBtnText}>Liên hệ hỗ trợ</Text>
              </Pressable>
            )}

            {canPay ? (
              <Pressable
                style={styles.payBtn}
                onPress={() => router.push(`/buyer/payment?orderId=${order.id}`)}
              >
                <Text style={styles.payBtnText}>Thanh toán ngay</Text>
              </Pressable>
            ) : (
              <Pressable
                style={styles.payBtn}
                onPress={() => router.replace("/(buyer)")}
              >
                <Text style={styles.payBtnText}>Mua thêm nông sản</Text>
              </Pressable>
            )}
          </View>
        </>
      )}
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
    flex: 1,
    textAlign: "center",
    fontFamily: serifFont,
    fontSize: 18,
    color: colors.dark,
    marginHorizontal: 8,
  },
  centerBox: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
    gap: 12,
  },
  errorText: {
    fontSize: fontSize["body-sm"],
    color: colors.error,
    textAlign: "center",
  },
  primaryBtn: {
    minHeight: 44,
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
    justifyContent: "center",
  },
  primaryBtnText: {
    color: colors.onPrimary,
    fontWeight: fontWeight.bold,
    fontSize: fontSize["label-lg"],
  },
  scroll: { padding: spacing.gutter, gap: 12 },
  statusCard: {
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  statusHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  statusTitleRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  statusTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: fontWeight.extrabold,
  },
  typePill: {
    backgroundColor: "rgba(255,255,255,0.88)",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
  },
  typePillText: {
    fontSize: fontSize["label-sm"],
    fontWeight: fontWeight.bold,
    color: colors.dark,
  },
  statusSub: {
    fontSize: fontSize["body-sm"],
  },
  progressRow: {
    flexDirection: "row",
    marginTop: 6,
  },
  progressStep: {
    flex: 1,
    gap: 5,
  },
  progressTrackRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  progressDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  progressLine: {
    flex: 1,
    height: 2,
    marginHorizontal: 3,
  },
  progressLabel: {
    fontSize: fontSize["label-sm"],
  },
  card: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 8,
  },
  cardHeadIcon: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  cardTitle: {
    fontSize: fontSize["title-sm"],
    fontWeight: fontWeight.extrabold,
    color: colors.dark,
  },
  addrName: {
    fontSize: fontSize["body-sm"],
    fontWeight: fontWeight.bold,
    color: colors.dark,
  },
  addrLine: {
    fontSize: fontSize["body-sm"],
    color: colors.textSecondary,
    lineHeight: 19,
  },
  addrNote: {
    fontSize: fontSize["body-sm"],
    color: colors.secondary,
    fontStyle: "italic",
  },
  voHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  voStatusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  voStatusText: {
    fontSize: fontSize["label-sm"],
    fontWeight: fontWeight.bold,
  },
  voCode: {
    fontSize: fontSize["label-sm"],
    color: colors.muted,
  },
  infoNoteBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.greenSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.sm,
  },
  infoNoteText: {
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.semibold,
    color: colors.green,
  },
  vendorNoteText: {
    fontSize: fontSize["body-sm"],
    color: colors.textSecondary,
    fontStyle: "italic",
  },
  rejectBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.badgeRedBg,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.sm,
  },
  rejectText: {
    flex: 1,
    fontSize: fontSize["label-md"],
    color: colors.danger,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  itemThumb: {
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
  itemThumbImg: {
    width: "100%",
    height: "100%",
  },
  itemName: {
    fontSize: fontSize["body-sm"],
    fontWeight: fontWeight.bold,
    color: colors.dark,
  },
  itemMeta: {
    fontSize: fontSize["label-sm"],
    color: colors.muted,
    marginTop: 2,
  },
  itemTotal: {
    fontSize: fontSize["body-sm"],
    fontWeight: fontWeight.bold,
    color: colors.dark,
    ...tabularNums,
  },
  voTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    paddingTop: 8,
  },
  voShip: {
    fontSize: fontSize["label-md"],
    color: colors.muted,
    ...tabularNums,
  },
  voTotal: {
    fontSize: fontSize["body-sm"],
    fontWeight: fontWeight.bold,
    color: colors.primary,
    ...tabularNums,
  },
  sumRow: { flexDirection: "row", justifyContent: "space-between" },
  sumLabel: { fontSize: fontSize["body-sm"], color: colors.muted },
  sumVal: {
    fontSize: fontSize["body-sm"],
    fontWeight: fontWeight.semibold,
    color: colors.dark,
    ...tabularNums,
  },
  divider: { height: 1, backgroundColor: colors.borderLight, marginVertical: 2 },
  grandLabel: {
    fontSize: fontSize["title-sm"],
    fontWeight: fontWeight.extrabold,
    color: colors.dark,
  },
  grandVal: {
    fontSize: 17,
    fontWeight: fontWeight.extrabold,
    color: colors.primary,
    ...tabularNums,
  },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.panel,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingHorizontal: spacing.gutter,
    paddingTop: 10,
    flexDirection: "row",
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: borderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtnText: {
    color: colors.danger,
    fontWeight: fontWeight.bold,
    fontSize: fontSize["label-lg"],
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.bg,
    borderRadius: borderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    color: colors.dark,
    fontWeight: fontWeight.bold,
    fontSize: fontSize["label-lg"],
  },
  payBtn: {
    flex: 1.2,
    minHeight: 44,
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  payBtnText: {
    color: colors.onPrimary,
    fontWeight: fontWeight.bold,
    fontSize: fontSize["label-lg"],
  },
});
