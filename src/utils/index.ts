import type { Product, Vendor, PriceTier, CartItem } from "@/types";
import type { KaggriParentOrder } from "@/services/api";

export function formatVND(value: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatVNDShort(value: number): string {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)} tỷ`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)} tr`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(0)}k`;
  return value.toString();
}

export function formatDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getPriceTierForQuantity(product: Product, qty?: number): PriceTier {
  const target = qty ?? product.qty;
  return (
    product.priceTiers.find((tier) => {
      if (tier.maxQty === null) return target >= tier.minQty;
      return target >= tier.minQty && target <= tier.maxQty;
    }) ?? product.priceTiers[0]
  );
}

export function getUnitPriceForQty(product: Product, qty: number): number {
  return getPriceTierForQuantity(product, qty).unitPrice;
}

export function getVendorById(vendors: Vendor[], id: string): Vendor | undefined {
  return vendors.find((v) => v.id === id);
}

export function getProductById(products: Product[], id: string): Product | undefined {
  return products.find((p) => p.id === id);
}

export function calculateCartItemAmount(item: CartItem): number {
  return item.qty * item.unitPrice;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

export function getMinPreorderDate(leadDays = 7): string {
  const d = new Date(Date.now() + leadDays * 86400_000);
  return d.toISOString().split("T")[0];
}

export function groupCartByVendor<T extends { vendorId: string }>(items: T[]): Record<string, T[]> {
  return items.reduce<Record<string, T[]>>((acc, item) => {
    if (!acc[item.vendorId]) acc[item.vendorId] = [];
    acc[item.vendorId].push(item);
    return acc;
  }, {});
}

export function getParentOrderStatusText(status: string): string {
  const map: Record<string, string> = {
    AWAITING_PAYMENT: "Chờ thanh toán",
    PENDING_PAYMENT: "Chờ thanh toán",
    READY_FOR_PAYMENT: "Sẵn sàng thanh toán",
    PAYMENT_PROCESSING: "Đang xử lý thanh toán",
    AWAITING_VENDOR_CONFIRMATION: "Chờ nhà cung cấp duyệt",
    PENDING_SUPPLIER_CONFIRMATION: "Chờ nhà cung cấp duyệt",
    PARTIALLY_CONFIRMED: "Xác nhận một phần",
    CONFIRMED: "Đã xác nhận nguồn cung",
    FINANCIAL_AUTHORIZED: "Đã duyệt công nợ",
    PARTIALLY_PAID: "Thanh toán một phần",
    PAID: "Đã thanh toán",
    PROCESSING: "Đang xử lý",
    PREPARING: "Đang chuẩn bị",
    READY_TO_SHIP: "Sẵn sàng giao",
    SHIPPED: "Đang giao hàng",
    DELIVERED: "Đã giao hàng",
    COMPLETED: "Hoàn tất",
    CANCELLED: "Đã hủy",
    EXPIRED: "Đã hết hạn",
    PAYMENT_EXPIRED: "Hết hạn thanh toán",
    CONFIRMATION_EXPIRED: "Hết hạn xác nhận",
    REJECTED: "Nhà cung cấp từ chối",
  };
  return map[status] || "Đang cập nhật";
}

export function getVendorOrderStatusText(status: string): string {
  const map: Record<string, string> = {
    AWAITING_CONFIRMATION: "Chờ xác nhận nguồn cung",
    CONFIRMED: "Đã xác nhận nguồn cung",
    PENDING_PAYMENT: "Chờ người mua thanh toán",
    FINANCIAL_AUTHORIZED: "Đã duyệt công nợ ",
    PAID: "Đã thanh toán ",
    PREPARING: "Đang chuẩn bị hàng",
    READY_TO_SHIP: "Sẵn sàng giao",
    SHIPPED: "Đang vận chuyển",
    DELIVERED: "Đã giao hàng",
    COMPLETED: "Hoàn thành",
    CANCELLED: "Đã hủy",
    PENDING_CONFIRMATION: "Chờ xác nhận",
    ACCEPTED: "Đã chấp nhận",
    REJECTED: "Đã từ chối",
    COMMITTED: "Đã cam kết",
    SCHEDULED: "Đã lên lịch",
  };
  return map[status] || status;
}

export function getStatusChipColor(status: string): string {
  const map: Record<string, string> = {
    AWAITING_CONFIRMATION: "#f59e0b",
    AWAITING_VENDOR_CONFIRMATION: "#f59e0b",
    CONFIRMED: "#10b981",
    PENDING_PAYMENT: "#f59e0b",
    READY_FOR_PAYMENT: "#f59e0b",
    FINANCIAL_AUTHORIZED: "#059669",
    PAID: "#059669",
    PROCESSING: "#3b82f6",
    PREPARING: "#3b82f6",
    READY_TO_SHIP: "#6366f1",
    SHIPPED: "#8b5cf6",
    DELIVERED: "#10b981",
    COMPLETED: "#10b981",
    CANCELLED: "#ef4444",
    PAYMENT_EXPIRED: "#ef4444",
    CONFIRMATION_EXPIRED: "#ef4444",
    PENDING_CONFIRMATION: "#f59e0b",
    ACCEPTED: "#10b981",
    REJECTED: "#ef4444",
    COMMITTED: "#10b981",
    SCHEDULED: "#8b5cf6",
  };
  return map[status] || "#6b7280";
}

/**
 * Computes upfront goods amount matching backend BigInt integer floor division:
 * Number((BigInt(goodsAmountVnd) * BigInt(upfrontBps)) / 10000n)
 */
export function computeUpfrontGoodsVnd(
  goodsAmountVnd: number,
  upfrontBps: number
): number {
  if (!Number.isFinite(goodsAmountVnd) || goodsAmountVnd <= 0) return 0;
  if (!Number.isFinite(upfrontBps) || upfrontBps <= 0) return 0;
  if (upfrontBps >= 10000) return Math.floor(goodsAmountVnd);
  return Math.floor((Math.floor(goodsAmountVnd) * Math.floor(upfrontBps)) / 10000);
}

export function getPaymentModeLabel(mode?: string | null): string {
  switch (mode) {
    case "FULL_PAYMENT":
      return "Thanh toán toàn bộ";
    case "DEPOSIT_ON_RECEIPT":
      return "Đặt cọc · Trả phần còn lại khi nhận hàng";
    case "PARTIAL_CREDIT":
      return "Trả trước một phần · Mua chịu phần còn lại";
    case "FULL_CREDIT":
      return "Mua chịu toàn bộ tiền hàng";
    default:
      return mode || "Thanh toán toàn bộ";
  }
}

export function getCreditBlockedReasonText(reason: string): string {
  switch (reason) {
    case "MODE_NOT_SUPPORTED":
      return "Nhà cung cấp chưa bật phương thức này";
    case "POLICY_NOT_ACCEPTED":
      return "Chưa xác nhận chấp nhận chính sách tín dụng";
    case "CREDIT_NOT_APPROVED":
      return "Chưa có hạn mức mua chịu được duyệt";
    case "CREDIT_SUSPENDED":
      return "Tài khoản tín dụng đang tạm khóa";
    case "OVERDUE_DEBT":
      return "Đang có khoản nợ quá hạn cần thanh toán";
    case "POLICY_NOT_EFFECTIVE":
      return "Chính sách tín dụng chưa đến ngày hiệu lực";
    case "MODE_NOT_ALLOWED":
      return "Chính sách tín dụng không cho phép hình thức này";
    case "CREDIT_LIMIT_EXCEEDED":
      return "Hạn mức khả dụng không đủ";
    default:
      return reason;
  }
}

export type BuyerOrderTabKey =
  | "ALL"
  | "AWAITING_PAYMENT"
  | "PENDING_SUPPLIER_CONFIRMATION"
  | "PREPARING"
  | "SHIPPING"
  | "COMPLETED"
  | "CANCELLED";

export function matchesBuyerOrderTab(
  order: KaggriParentOrder,
  tab: BuyerOrderTabKey
): boolean {
  if (tab === "ALL") return true;
  const vendorStatuses = order.vendorOrders.map((vo) => vo.status);

  if (tab === "AWAITING_PAYMENT") {
    return (
      order.status === "AWAITING_PAYMENT" ||
      order.status === "PENDING_PAYMENT" ||
      order.status === "READY_FOR_PAYMENT" ||
      order.status === "PAYMENT_PROCESSING" ||
      vendorStatuses.includes("PENDING_PAYMENT")
    );
  }
  if (tab === "PENDING_SUPPLIER_CONFIRMATION") {
    return (
      order.status === "AWAITING_VENDOR_CONFIRMATION" ||
      order.status === "PENDING_SUPPLIER_CONFIRMATION" ||
      order.status === "PARTIALLY_CONFIRMED" ||
      vendorStatuses.includes("AWAITING_CONFIRMATION")
    );
  }
  if (tab === "PREPARING") {
    return (
      order.status === "PAID" ||
      order.status === "FINANCIAL_AUTHORIZED" ||
      order.status === "PROCESSING" ||
      order.status === "READY_TO_SHIP" ||
      order.status === "CONFIRMED" ||
      vendorStatuses.some(
        (s) =>
          s === "PAID" ||
          s === "FINANCIAL_AUTHORIZED" ||
          s === "PREPARING" ||
          s === "READY_TO_SHIP"
      )
    );
  }
  if (tab === "SHIPPING") {
    return order.status === "SHIPPED" || vendorStatuses.includes("SHIPPED");
  }
  if (tab === "COMPLETED") {
    return (
      order.status === "COMPLETED" ||
      order.status === "DELIVERED" ||
      (vendorStatuses.length > 0 &&
        vendorStatuses.every((s) => s === "DELIVERED" || s === "COMPLETED"))
    );
  }
  if (tab === "CANCELLED") {
    return (
      order.status === "CANCELLED" ||
      order.status === "REJECTED" ||
      order.status === "EXPIRED" ||
      order.status === "PAYMENT_EXPIRED" ||
      order.status === "CONFIRMATION_EXPIRED" ||
      (vendorStatuses.length > 0 &&
        vendorStatuses.every((s) => s === "CANCELLED" || s === "REJECTED"))
    );
  }
  return order.status === tab;
}

export function countBuyerOrdersByTab(
  orders: KaggriParentOrder[]
): Record<BuyerOrderTabKey, number> {
  const keys: BuyerOrderTabKey[] = [
    "ALL",
    "AWAITING_PAYMENT",
    "PENDING_SUPPLIER_CONFIRMATION",
    "PREPARING",
    "SHIPPING",
    "COMPLETED",
    "CANCELLED",
  ];
  const counts = {} as Record<BuyerOrderTabKey, number>;
  for (const key of keys) {
    counts[key] = orders.filter((o) => matchesBuyerOrderTab(o, key)).length;
  }
  return counts;
}

/**
 * Normalizes a Vietnamese phone number to the format accepted by the Backend
 * (`^\+?[1-9]\d{7,14}$`), e.g. `0912 345 678` -> `+84912345678`.
 * Returns an empty string for blank input and `null` when the value is invalid.
 */
export function normalizeVnPhone(raw?: string | null): string | null {
  const cleaned = (raw ?? "").replace(/[\s.\-()]/g, "");
  if (!cleaned) return "";

  let normalized: string;
  if (cleaned.startsWith("+")) {
    normalized = cleaned;
  } else if (cleaned.startsWith("0")) {
    normalized = `+84${cleaned.slice(1)}`;
  } else if (cleaned.startsWith("84") && cleaned.length >= 10) {
    normalized = `+${cleaned}`;
  } else {
    normalized = `+84${cleaned}`;
  }

  return /^\+?[1-9]\d{7,14}$/.test(normalized) ? normalized : null;
}
