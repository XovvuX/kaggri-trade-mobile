import React from "react";
import { View, Text, StyleSheet, ViewStyle } from "react-native";
import { colors, fontWeight, borderRadius } from "@/theme";
import { getStatusLabelVi } from "@/utils/labels";

export type BadgeStatus =
  | "pending"
  | "preparing"
  | "shipping"
  | "completed"
  | "cancelled"
  | "selling"
  | "outofstock"
  | "hidden"
  | "accepted"
  | "expired"
  // Kaggri-Trade native statuses
  | "APPROVED"
  | "ACTIVE"
  | "SIGNED"
  | "IN_STOCK"
  | "ACCEPTED"
  | "REJECTED"
  | "SUSPENDED"
  | "OUT_OF_STOCK"
  | "CANCELLED"
  | "DRAFT"
  | "HIDDEN"
  | "ARCHIVED"
  | "PENDING_REVIEW"
  | "SUBMITTED"
  | "PREORDER";

export type StatusBadgeStatus = BadgeStatus;

const STATUS_MAP: Record<string, { label: string; bg: string; text: string }> = {
  // Kaggri green tone
  APPROVED: { label: "Đã duyệt", bg: colors.badgeGreenBg, text: colors.badgeGreenText },
  ACTIVE: { label: "Đang hiển thị", bg: colors.badgeGreenBg, text: colors.badgeGreenText },
  SIGNED: { label: "Đã ký kết", bg: colors.badgeGreenBg, text: colors.badgeGreenText },
  IN_STOCK: { label: "Sẵn hàng", bg: colors.badgeGreenBg, text: colors.badgeGreenText },
  ACCEPTED: { label: "Đã chấp nhận", bg: colors.badgeGreenBg, text: colors.badgeGreenText },
  FINALIZED: { label: "Đã chốt", bg: colors.badgeGreenBg, text: colors.badgeGreenText },
  PAID: { label: "Đã thanh toán", bg: colors.badgeGreenBg, text: colors.badgeGreenText },
  SUCCEEDED: { label: "Thành công", bg: colors.badgeGreenBg, text: colors.badgeGreenText },
  selling: { label: "Sẵn hàng", bg: colors.badgeGreenBg, text: colors.badgeGreenText },
  completed: { label: "Hoàn thành", bg: colors.badgeGreenBg, text: colors.badgeGreenText },
  accepted: { label: "Đã chấp nhận", bg: colors.badgeGreenBg, text: colors.badgeGreenText },

  // Kaggri amber tone
  PENDING_REVIEW: { label: "Chờ xét duyệt", bg: colors.badgeAmberBg, text: colors.badgeAmberText },
  SUBMITTED: { label: "Chờ duyệt", bg: colors.badgeAmberBg, text: colors.badgeAmberText },
  UNDER_REVIEW: { label: "Đang xem xét", bg: colors.badgeAmberBg, text: colors.badgeAmberText },
  UPLOADED: { label: "Đã tải lên", bg: colors.badgeAmberBg, text: colors.badgeAmberText },
  NEEDS_INFORMATION: { label: "Cần bổ sung", bg: colors.badgeAmberBg, text: colors.badgeAmberText },
  NEEDS_CHANGES: { label: "Cần chỉnh sửa", bg: colors.badgeAmberBg, text: colors.badgeAmberText },
  PENDING_PLATFORM_SIGNATURE: { label: "Chờ Kaggri ký", bg: colors.badgeAmberBg, text: colors.badgeAmberText },
  PENDING_VENDOR_SIGNATURE: { label: "Chờ ký kết", bg: colors.badgeAmberBg, text: colors.badgeAmberText },
  PENDING_ACCEPTANCE: { label: "Chờ xác nhận", bg: colors.badgeAmberBg, text: colors.badgeAmberText },
  PREORDER: { label: "Đặt trước", bg: colors.badgeAmberBg, text: colors.badgeAmberText },
  PREORDER_AVAILABLE: { label: "Đặt trước", bg: colors.badgeAmberBg, text: colors.badgeAmberText },
  pending: { label: "Chờ xác nhận", bg: colors.badgeAmberBg, text: colors.badgeAmberText },
  preparing: { label: "Đang chuẩn bị", bg: colors.badgeAmberBg, text: colors.badgeAmberText },
  shipping: { label: "Đang giao", bg: colors.badgeGreenBg, text: colors.badgeGreenText },

  // Kaggri red tone
  REJECTED: { label: "Đã từ chối", bg: colors.badgeRedBg, text: colors.badgeRedText },
  SUSPENDED: { label: "Tạm khóa", bg: colors.badgeRedBg, text: colors.badgeRedText },
  OUT_OF_STOCK: { label: "Tạm hết", bg: colors.badgeRedBg, text: colors.badgeRedText },
  CANCELLED: { label: "Đã hủy", bg: colors.badgeRedBg, text: colors.badgeRedText },
  FAILED: { label: "Thất bại", bg: colors.badgeRedBg, text: colors.badgeRedText },
  OVERDUE: { label: "Quá hạn", bg: colors.badgeRedBg, text: colors.badgeRedText },
  cancelled: { label: "Đã hủy", bg: colors.badgeRedBg, text: colors.badgeRedText },
  outofstock: { label: "Tạm hết", bg: colors.badgeRedBg, text: colors.badgeRedText },

  // Kaggri gray tone
  DRAFT: { label: "Bản nháp", bg: colors.badgeGrayBg, text: colors.badgeGrayText },
  NOT_SUBMITTED: { label: "Chưa nộp hồ sơ", bg: colors.badgeGrayBg, text: colors.badgeGrayText },
  HIDDEN: { label: "Đang ẩn", bg: colors.badgeGrayBg, text: colors.badgeGrayText },
  ARCHIVED: { label: "Đã lưu trữ", bg: colors.badgeGrayBg, text: colors.badgeGrayText },
  EXPIRED: { label: "Đã hết hạn", bg: colors.badgeGrayBg, text: colors.badgeGrayText },
  CLOSED: { label: "Đã tất toán", bg: colors.badgeGrayBg, text: colors.badgeGrayText },
  hidden: { label: "Đang ẩn", bg: colors.badgeGrayBg, text: colors.badgeGrayText },
  expired: { label: "Hết hạn", bg: colors.badgeGrayBg, text: colors.badgeGrayText },
};

type Props = {
  status: BadgeStatus | string;
  label?: string;
  style?: ViewStyle;
};

export function StatusBadge({ status, label, style }: Props) {
  const cfg = STATUS_MAP[status] ?? {
    label: getStatusLabelVi(String(status)),
    bg: colors.badgeAmberBg,
    text: colors.badgeAmberText,
  };
  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg }, style]}>
      <Text style={[styles.text, { color: cfg.text }]}>{label ?? cfg.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
    alignSelf: "flex-start",
  },
  text: {
    fontSize: 10,
    fontWeight: fontWeight.extrabold,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
});
