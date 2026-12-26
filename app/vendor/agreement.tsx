import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  Image,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import {
  colors,
  fontSize,
  fontWeight,
  spacing,
  borderRadius,
} from "@/theme";
import { Header } from "@/components/Header";
import { StatusBadge } from "@/components/StatusBadge";
import { onboardingService } from "@/services";
import { ApiError, type KaggriAgreement } from "@/services/api";
import {
  getActorRoleLabelVi,
  getAgreementAuditLabelVi,
  getStatusLabelVi,
} from "@/utils/labels";

export default function VendorAgreementScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [agreements, setAgreements] = useState<KaggriAgreement[]>([]);
  const [legalRepName, setLegalRepName] = useState("Người đại diện pháp luật");
  const [agreementSigned, setAgreementSigned] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(true);
  const [signatureAsset, setSignatureAsset] = useState<{
    uri: string;
    name: string;
    type: string;
  } | null>(null);
  const [signing, setSigning] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [auditTrail, setAuditTrail] = useState<
    Array<{
      id: string;
      action: string;
      actorRole?: string;
      createdAt: string;
    }>
  >([]);

  const showToast = (text: string) => {
    setSavedMsg(text);
    setTimeout(() => setSavedMsg(""), 3500);
  };

  useEffect(() => {
    let mounted = true;
    Promise.all([
      onboardingService.getProgress().catch(() => null),
      onboardingService.listAgreements().catch(() => null),
    ]).then(([prog, ags]) => {
      if (!mounted) return;
      if (prog?.application?.representativeName) {
        setLegalRepName(prog.application.representativeName);
      }
      if (ags && ags.length > 0) {
        setAgreements(ags);
        setAgreementSigned(ags[0].status === "ACTIVE" || ags[0].status === "SIGNED");
        onboardingService
          .getAgreementAuditTrail(ags[0].id)
          .then((trail) => {
            if (mounted && Array.isArray(trail)) setAuditTrail(trail);
          })
          .catch(() => {});
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handlePickSignature = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("Quyền truy cập", "Vui lòng cấp quyền thư viện ảnh để chọn ảnh chữ ký.");
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.85,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setSignatureAsset({
        uri: asset.uri,
        name: asset.fileName || `signature_${Date.now()}.png`,
        type: asset.mimeType || "image/png",
      });
    } catch {
      Alert.alert("Lỗi", "Không thể chọn ảnh chữ ký.");
    }
  };

  const handleCompleteSigning = async () => {
    const activeAgreement = agreements[0];
    if (!activeAgreement?.id) {
      Alert.alert(
        "Chưa có thỏa thuận",
        "Hệ thống chưa tạo bản thỏa thuận hợp tác cho hồ sơ của bạn."
      );
      return;
    }
    if (!agreedTerms) {
      Alert.alert("Chưa xác nhận điều khoản", "Vui lòng tích đồng ý với điều khoản hợp tác.");
      return;
    }
    if (!signatureAsset) {
      Alert.alert("Thiếu ảnh chữ ký", "Vui lòng chọn ảnh chữ ký (PNG/JPEG) trước khi ký.");
      return;
    }
    try {
      setSigning(true);
      const session = await onboardingService.createSigningSession(activeAgreement.id);
      await onboardingService.completeSigning({
        sessionId: session.id,
        file: signatureAsset,
        method: "UPLOADED",
        expectedDocumentHash: session.expectedDocumentHash,
        consent: true,
      });
      const [ags, trail] = await Promise.all([
        onboardingService.listAgreements().catch(() => null),
        onboardingService.getAgreementAuditTrail(activeAgreement.id).catch(() => null),
      ]);
      if (ags && ags.length > 0) {
        setAgreements(ags);
        setAgreementSigned(ags[0].status === "ACTIVE" || ags[0].status === "SIGNED");
      } else {
        setAgreementSigned(true);
      }
      if (Array.isArray(trail)) setAuditTrail(trail);
      setSignatureAsset(null);
      showToast("Đã ký xác nhận thỏa thuận hợp tác thành công.");
    } catch (err) {
      Alert.alert(
        "Ký thỏa thuận thất bại",
        err instanceof ApiError ? err.message : "Không thể hoàn tất phiên ký thỏa thuận."
      );
    } finally {
      setSigning(false);
    }
  };

  return (
    <View style={styles.container}>
      <Header
        eyebrow="BƯỚC 02 · ĐỒNG HÀNH BỀN VỮNG"
        title="Thỏa thuận hợp tác"
        subtitle="Minh bạch nguồn gốc, chất lượng nông sản & đối soát"
        leftIcon="arrow-back"
        onLeftPress={() => router.back()}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 32 },
        ]}
      >
        {savedMsg ? (
          <View style={styles.noticeBox}>
            <MaterialIcons name="check-circle" size={16} color={colors.green} />
            <Text style={styles.noticeText}>{savedMsg}</Text>
          </View>
        ) : null}

        <View style={styles.panel}>
          <View style={styles.panelHeadBetween}>
            <Text style={styles.panelTitle}>Khung hợp tác nhà cung cấp Kaggri v1.0</Text>
            <StatusBadge status={agreementSigned ? "SIGNED" : "DRAFT"} />
          </View>

          <View style={styles.termsBox}>
            <Text style={styles.termsHeading}>ĐIỀU KHOẢN HỢP TÁC CÙNG KAGGRI TRADE</Text>
            <Text style={styles.termsParagraph}>
              1. Minh bạch nguồn gốc: Nhà cung cấp cam kết kê khai trung thực vùng trồng, giống, phân loại, quy cách đóng gói và chứng nhận chất lượng (VietGAP, GlobalGAP, OCOP).
            </Text>
            <Text style={styles.termsParagraph}>
              2. Đảm bảo sản lượng & tồn kho: Cập nhật kịp thời số lượng tồn thực tế và khả năng nhận đặt trước để các đơn đặt hàng thu mua sỉ diễn ra thuận lợi.
            </Text>
            <Text style={styles.termsParagraph}>
              3. Phối hợp kiểm định & đối soát: Đồng hành cùng Kaggri trong khâu kiểm tra chất lượng khi giao nhận và đối soát thanh toán minh bạch qua tài khoản ngân hàng đã đăng ký.
            </Text>
          </View>

          <Pressable
            onPress={() => setAgreedTerms(!agreedTerms)}
            style={styles.checkboxRow}
          >
            <View style={[styles.checkbox, agreedTerms && styles.checkboxChecked]}>
              {agreedTerms && <MaterialIcons name="check" size={14} color={colors.white} />}
            </View>
            <Text style={styles.checkboxLabel}>
              Tôi đã đọc, hiểu và đồng ý với thỏa thuận hợp tác nhà cung cấp Kaggri.
            </Text>
          </Pressable>

          <View style={styles.agreementMeta}>
            <Text style={styles.metaText}>
              Mã thỏa thuận: {agreements[0]?.agreementNumber || "Chưa phát hành"}
            </Text>
            <Text style={styles.metaText}>Người đại diện ký: {legalRepName}</Text>
            <Text style={styles.metaText}>
              Trạng thái:{" "}
              {getStatusLabelVi(
                agreements[0]?.status || (agreementSigned ? "SIGNED" : "DRAFT")
              )}
            </Text>
          </View>

          {!agreementSigned && (
            <View style={styles.signatureBox}>
              <View style={styles.panelHeadBetween}>
                <Text style={styles.signatureLabel}>Ảnh chữ ký điện tử (PNG/JPG)</Text>
                <Pressable onPress={handlePickSignature} style={styles.smallOutlineBtn}>
                  <MaterialIcons name="draw" size={14} color={colors.green} />
                  <Text style={styles.smallOutlineBtnText}>
                    {signatureAsset ? "Đổi chữ ký" : "Chọn ảnh chữ ký"}
                  </Text>
                </Pressable>
              </View>
              {signatureAsset ? (
                <View style={styles.signaturePreviewWrap}>
                  <Image
                    source={{ uri: signatureAsset.uri }}
                    style={styles.signaturePreview}
                    resizeMode="contain"
                  />
                  <Text style={styles.metaText}>{signatureAsset.name}</Text>
                </View>
              ) : (
                <Text style={styles.metaText}>
                  Chọn ảnh chữ ký tay của người đại diện để hoàn tất ký số.
                </Text>
              )}
            </View>
          )}

          <Pressable
            onPress={handleCompleteSigning}
            disabled={agreementSigned || signing}
            style={[styles.primaryBtn, (agreementSigned || signing) && styles.btnDisabled]}
          >
            <Text style={styles.primaryBtnText}>
              {signing
                ? "Đang xử lý phiên ký..."
                : agreementSigned
                ? "Đã ký thỏa thuận hợp tác"
                : "Ký thỏa thuận hợp tác"}
            </Text>
          </Pressable>
        </View>

        {auditTrail.length > 0 && (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Nhật ký kiểm toán chữ ký</Text>
            {auditTrail.map((ev, idx) => (
              <View key={ev.id} style={[styles.historyRow, idx > 0 && styles.rowBorder]}>
                <Text style={styles.historyTitle}>
                  {getAgreementAuditLabelVi(ev.action)}
                  {ev.actorRole ? ` (${getActorRoleLabelVi(ev.actorRole)})` : ""}
                </Text>
                <Text style={styles.historyTime}>
                  {new Date(ev.createdAt).toLocaleString("vi-VN")}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { padding: spacing.gutter, gap: 14 },
  noticeBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
    backgroundColor: colors.greenSoft,
    borderWidth: 1,
    borderColor: colors.primaryFixedDim,
  },
  noticeText: {
    flex: 1,
    fontSize: fontSize["body-sm"],
    fontWeight: fontWeight.semibold,
    color: colors.dark,
  },
  panel: {
    backgroundColor: colors.panel,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 12,
  },
  panelHeadBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  panelTitle: {
    flex: 1,
    fontSize: fontSize["title-sm"],
    fontWeight: fontWeight.extrabold,
    color: colors.dark,
  },
  termsBox: {
    backgroundColor: colors.cream,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 13,
    gap: 8,
  },
  termsHeading: {
    fontSize: fontSize["label-sm"],
    fontWeight: fontWeight.extrabold,
    color: colors.dark,
    letterSpacing: 0.5,
  },
  termsParagraph: { fontSize: fontSize["body-sm"], lineHeight: 19, color: colors.text },
  checkboxRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: { backgroundColor: colors.green, borderColor: colors.green },
  checkboxLabel: {
    flex: 1,
    fontSize: fontSize["body-sm"],
    color: colors.text,
    lineHeight: 18,
  },
  agreementMeta: {
    backgroundColor: colors.bg,
    padding: 12,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 4,
  },
  metaText: { fontSize: fontSize["body-sm"], color: colors.muted },
  signatureBox: {
    backgroundColor: colors.bg,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    gap: 8,
  },
  signatureLabel: {
    fontSize: fontSize["body-sm"],
    fontWeight: fontWeight.bold,
    color: colors.dark,
  },
  smallOutlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.green,
    backgroundColor: colors.greenSoft,
  },
  smallOutlineBtnText: {
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.bold,
    color: colors.green,
  },
  signaturePreviewWrap: { alignItems: "center", gap: 6, paddingVertical: 6 },
  signaturePreview: {
    width: "100%",
    height: 90,
    backgroundColor: colors.white,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.line,
  },
  primaryBtn: {
    minHeight: 46,
    borderRadius: borderRadius.md,
    backgroundColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    fontSize: fontSize["label-lg"],
    fontWeight: fontWeight.bold,
    color: colors.white,
  },
  btnDisabled: { opacity: 0.6 },
  historyRow: { paddingVertical: 8, gap: 2 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.borderLight },
  historyTitle: {
    fontSize: fontSize["body-sm"],
    fontWeight: fontWeight.bold,
    color: colors.dark,
  },
  historyTime: { fontSize: fontSize["label-sm"], color: colors.muted },
});
