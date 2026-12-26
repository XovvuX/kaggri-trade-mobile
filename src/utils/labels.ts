/**
 * Centralized Vietnamese labels for Backend status, role, audit & payment enums
 * so raw SCREAMING_SNAKE_CASE values never appear in the mobile UI.
 */

const STATUS_LABELS: Record<string, string> = {
  // Account & vendor onboarding / agreements
  ACTIVE: "Đang hoạt động",
  ONBOARDING_REQUIRED: "Cần hoàn thiện hồ sơ",
  NOT_SUBMITTED: "Chưa nộp hồ sơ",
  NEEDS_INFORMATION: "Cần bổ sung thông tin",
  NEEDS_CHANGES: "Cần chỉnh sửa",
  UPLOADED: "Đã tải lên",
  ACCEPTED: "Đã chấp nhận",
  PENDING_PLATFORM_SIGNATURE: "Chờ Kaggri ký",
  PENDING_VENDOR_SIGNATURE: "Chờ nhà cung cấp ký",
  SIGNED: "Đã ký kết",

  // Credit applications & extensions
  SUBMITTED: "Chờ duyệt",
  UNDER_REVIEW: "Đang xem xét",
  PENDING: "Chờ xử lý",
  APPROVED: "Đã phê duyệt",
  REJECTED: "Đã từ chối",
  CANCELLED: "Đã hủy",

  // Credit accounts
  PENDING_ACCEPTANCE: "Chờ chấp nhận chính sách",
  SUSPENDED: "Đang tạm khóa",
  CLOSED: "Đã tất toán",
  NONE: "Chưa cấp hạn mức",

  // Settlements, payables, payouts, receivables
  DRAFT: "Bản nháp",
  CALCULATED: "Đã tính toán",
  CONFIRMED: "Đã xác nhận",
  FINALIZED: "Đã chốt số liệu",
  RECONCILED: "Đã đối soát",
  DISPUTED: "Đang phản hồi lệch",
  CREATED: "Đã khởi tạo",
  PROCESSING: "Đang xử lý",
  PAID: "Đã thanh toán",
  PAID_OUT: "Đã chi trả",
  OPEN: "Chưa thanh toán",
  UNPAID: "Chưa thanh toán",
  VOIDED: "Đã hủy bỏ",
  HELD: "Đang tạm giữ",
  AVAILABLE: "Khả dụng",
  FINALIZED_UNPAID: "Đã chốt · Chờ chi",
  SETTLED: "Đã tất toán",
  OVERDUE: "Quá hạn",
  DUE_TODAY: "Đến hạn hôm nay",
  DUE_SOON: "Sắp đến hạn",
  NOT_DUE: "Trong hạn",
  PARTIALLY_PAID: "Trả một phần",

  // Payment status
  NOT_REQUESTED: "Chưa yêu cầu",
  SUCCEEDED: "Thành công",
  FAILED: "Thất bại",
  EXPIRED: "Đã hết hạn",
  PAYMENT_EXPIRED: "Hết hạn thanh toán",
  CONFIRMATION_EXPIRED: "Hết hạn xác nhận",
  UNKNOWN: "Đang đối soát",
  REVERSED: "Đã hoàn tác",
  REFUND_REQUIRED: "Cần hoàn tiền",
  REFUND_PENDING: "Đang hoàn tiền",
  REFUNDED: "Đã hoàn tiền",
  PARTIALLY_REFUNDED: "Hoàn tiền một phần",

  // Product review & visibility
  PENDING_REVIEW: "Chờ xét duyệt",
  HIDDEN: "Đang ẩn",
  ARCHIVED: "Đã lưu trữ",
  IN_STOCK: "Sẵn hàng",
  OUT_OF_STOCK: "Tạm hết",
  PREORDER: "Đặt trước",
  PREORDER_AVAILABLE: "Đặt trước",
  UNAVAILABLE: "Tạm ngưng",
};

const PROVIDER_LABELS: Record<string, string> = {
  PAYOS: "PayOS VietQR",
  SEPAY: "Chuyển khoản SePay",
  MOCK: "Thanh toán mô phỏng",
};

const STRATEGY_LABELS: Record<string, string> = {
  AUTO: "Phân bổ tự động",
  MANUAL: "Chọn khoản cụ thể",
  SELECTED: "Chọn khoản cụ thể",
  SINGLE: "Trả từng khoản",
};

const AGREEMENT_AUDIT_LABELS: Record<string, string> = {
  AGREEMENT_CREATED: "Khởi tạo bản thỏa thuận",
  SIGNING_SESSION_CREATED: "Tạo phiên ký điện tử",
  PLATFORM_SIGNED: "Kaggri đã ký xác nhận",
  VENDOR_SIGNED: "Nhà cung cấp đã ký xác nhận",
  AGREEMENT_FINALIZED: "Hoàn tất thỏa thuận hợp tác",
  AGREEMENT_CANCELLED: "Hủy bản thỏa thuận",
};

const ACTOR_ROLE_LABELS: Record<string, string> = {
  PLATFORM: "Hệ thống Kaggri",
  VENDOR: "Nhà cung cấp",
  BUYER: "Người mua",
  ADMIN: "Quản trị viên",
  SYSTEM: "Hệ thống",
};

export function getStatusLabelVi(status?: string | null): string {
  if (!status) return "Chưa xác định";
  const key = status.trim().toUpperCase();
  return STATUS_LABELS[key] ?? "Đang cập nhật";
}

export function getProviderLabelVi(provider?: string | null): string {
  if (!provider) return "Thanh toán trực tuyến";
  const key = provider.trim().toUpperCase();
  return PROVIDER_LABELS[key] ?? provider;
}

export function getStrategyLabelVi(strategy?: string | null): string {
  if (!strategy) return "";
  const key = strategy.trim().toUpperCase();
  return STRATEGY_LABELS[key] ?? strategy;
}

export function getAgreementAuditLabelVi(action?: string | null): string {
  if (!action) return "Cập nhật thỏa thuận";
  const key = action.trim().toUpperCase();
  return AGREEMENT_AUDIT_LABELS[key] ?? getStatusLabelVi(key);
}

export function getActorRoleLabelVi(role?: string | null): string {
  if (!role) return "";
  const key = role.trim().toUpperCase();
  return ACTOR_ROLE_LABELS[key] ?? role;
}
