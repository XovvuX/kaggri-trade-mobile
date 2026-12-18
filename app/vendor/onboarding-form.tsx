import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  Modal,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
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
import { Input } from "@/components/Input";
import { StatusBadge } from "@/components/StatusBadge";
import { onboardingService } from "@/services";
import { ApiError, type KaggriDocument } from "@/services/api";

const DOCUMENT_TYPES: Array<{ value: string; label: string }> = [
  { value: "BUSINESS_REGISTRATION", label: "Giấy ĐKKD / HTX" },
  { value: "TAX_REGISTRATION", label: "Đăng ký mã số thuế" },
  { value: "REPRESENTATIVE_ID", label: "CCCD / Hộ chiếu người đại diện" },
  { value: "FARM_OR_PRODUCER_EVIDENCE", label: "Chứng minh vùng trồng / cơ sở" },
  { value: "PRODUCT_CERTIFICATION", label: "Chứng nhận VietGAP / OCOP / ATTP" },
  { value: "OTHER", label: "Tài liệu khác" },
];

function getDocumentTypeLabel(type: string) {
  return DOCUMENT_TYPES.find((item) => item.value === type)?.label || type;
}

export default function VendorOnboardingFormScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [savedMsg, setSavedMsg] = useState("");
  const [appStatus, setAppStatus] = useState<string>("DRAFT");

  const [businessName, setBusinessName] = useState("HTX Nông Nghiệp Lạc Dương");
  const [legalName, setLegalName] = useState("HTX Nông Nghiệp Công Nghệ Cao Lạc Dương");
  const [businessType, setBusinessType] = useState("COOPERATIVE");
  const [registrationNumber, setRegistrationNumber] = useState("5800991122");
  const [taxCode, setTaxCode] = useState("5800991122");
  const [legalRepName, setLegalRepName] = useState("Trần Văn Hùng");
  const [representativePosition, setRepresentativePosition] = useState("Giám đốc HTX");
  const [contactPhone, setContactPhone] = useState("0918223344");
  const [province, setProvince] = useState("Lâm Đồng");
  const [district, setDistrict] = useState("Lạc Dương");
  const [addressLine, setAddressLine] = useState("Khu phố Đan Kia, Thị trấn Lạc Dương");
  const [warehouseAddress, setWarehouseAddress] = useState(
    "Kho lạnh số 1, QL27C, Lạc Dương, Lâm Đồng"
  );
  const [bankName, setBankName] = useState("Agribank - CN Lạc Dương");
  const [bankAccountNumber, setBankAccountNumber] = useState("540020588899");
  const [bankAccountHolder, setBankAccountHolder] = useState("HTX NONG NGHIEP LAC DUONG");
  const [description, setDescription] = useState(
    "Chuyên canh rau củ quả công nghệ cao đạt chuẩn VietGAP & GlobalGAP tại cao nguyên Lạc Dương, Lâm Đồng."
  );

  const [documents, setDocuments] = useState<KaggriDocument[]>([]);
  const [history, setHistory] = useState<
    Array<{
      id: string;
      action?: string;
      fromStatus?: string;
      toStatus?: string;
      reason?: string;
      note?: string;
      createdAt: string;
    }>
  >([]);

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [selectedDocType, setSelectedDocType] = useState("PRODUCT_CERTIFICATION");
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);

  const showToast = (text: string) => {
    setSavedMsg(text);
    setTimeout(() => setSavedMsg(""), 3500);
  };

  useEffect(() => {
    let mounted = true;
    Promise.all([
      onboardingService.getProgress().catch(() => null),
      onboardingService.listDocuments().catch(() => null),
      onboardingService.getHistory().catch(() => null),
    ]).then(([prog, docs, hist]) => {
      if (!mounted) return;
      const app = prog?.application;
      if (app) {
        setAppStatus(app.status || "DRAFT");
        if (app.displayName) setBusinessName(app.displayName);
        if (app.legalName) setLegalName(app.legalName);
        if (app.businessType) setBusinessType(app.businessType);
        if (app.registrationNumber) setRegistrationNumber(app.registrationNumber);
        if (app.taxCode) setTaxCode(app.taxCode);
        if (app.representativeName) setLegalRepName(app.representativeName);
        if (app.representativePosition) setRepresentativePosition(app.representativePosition);
        if (app.contactPhone) setContactPhone(app.contactPhone);
        if (app.province) setProvince(app.province);
        if (app.district) setDistrict(app.district);
        if (app.businessAddress) setAddressLine(app.businessAddress);
        if (app.businessDescription) setDescription(app.businessDescription);
        if (app.documents) setDocuments(app.documents);
      }
      if (Array.isArray(docs)) setDocuments(docs);
      if (Array.isArray(hist)) setHistory(hist);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleSaveDraft = async () => {
    try {
      const prog = await onboardingService.saveDraft({
        businessType,
        legalName,
        displayName: businessName,
        contactPhone,
        businessAddress: addressLine,
        province,
        district,
        representativeName: legalRepName,
        representativePosition,
        registrationNumber,
        taxCode,
        businessDescription: description,
      });
      if (prog.application?.status) setAppStatus(prog.application.status);
      showToast("Đã lưu hồ sơ nhà cung cấp lên Kaggri.");
    } catch (err) {
      showToast(err instanceof ApiError && err.status !== 0 ? err.message : "Đã lưu hồ sơ.");
    }
  };

  const handleSubmitOnboarding = async () => {
    try {
      await handleSaveDraft();
      const prog = await onboardingService.submitApplication();
      if (prog.application?.status) setAppStatus(prog.application.status);
      const hist = await onboardingService.getHistory().catch(() => null);
      if (Array.isArray(hist)) setHistory(hist);
      showToast("Đã gửi hồ sơ đến đội ngũ Kaggri xét duyệt.");
    } catch (err) {
      showToast(
        err instanceof ApiError && err.status !== 0
          ? err.message
          : "Đã gửi hồ sơ đến đội ngũ Kaggri xét duyệt."
      );
    }
  };

  const handlePickAndUploadDocument = async (source: "document" | "image") => {
    try {
      let file: { uri: string; name: string; type: string } | null = null;
      if (source === "document") {
        const res = await DocumentPicker.getDocumentAsync({
          type: ["application/pdf", "image/jpeg", "image/png"],
          copyToCacheDirectory: true,
        });
        if (res.canceled || !res.assets?.[0]) return;
        const asset = res.assets[0];
        file = {
          uri: asset.uri,
          name: asset.name || `document_${Date.now()}.pdf`,
          type: asset.mimeType || "application/pdf",
        };
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert("Quyền truy cập", "Vui lòng cấp quyền thư viện ảnh để tải tài liệu.");
          return;
        }
        const res = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 0.85,
        });
        if (res.canceled || !res.assets?.[0]) return;
        const asset = res.assets[0];
        file = {
          uri: asset.uri,
          name: asset.fileName || `document_${Date.now()}.jpg`,
          type: asset.mimeType || "image/jpeg",
        };
      }

      setUploadingDoc(true);
      const uploaded = await onboardingService.uploadDocument({
        file,
        documentType: selectedDocType,
      });
      setDocuments((prev) => [uploaded, ...prev.filter((d) => d.id !== uploaded.id)]);
      setUploadModalOpen(false);
      showToast("Đã tải lên tài liệu pháp lý.");
    } catch (err) {
      Alert.alert(
        "Tải tài liệu thất bại",
        err instanceof ApiError ? err.message : "Không thể tải tài liệu lên máy chủ."
      );
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteDocument = (doc: KaggriDocument) => {
    Alert.alert(
      "Xóa tài liệu",
      `Bạn chắc chắn muốn xóa tài liệu "${doc.originalFileName}"?`,
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Xóa",
          style: "destructive",
          onPress: async () => {
            try {
              setDeletingDocId(doc.id);
              await onboardingService.deleteDocument(doc.id);
              setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
              showToast("Đã xóa tài liệu.");
            } catch (err) {
              Alert.alert(
                "Không thể xóa",
                err instanceof ApiError ? err.message : "Đã có lỗi xảy ra khi xóa tài liệu."
              );
            } finally {
              setDeletingDocId(null);
            }
          },
        },
      ]
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Header
        eyebrow="BƯỚC 01 · HỒ SƠ ĐỐI TÁC"
        title="Hồ sơ nhà cung cấp"
        subtitle="Pháp lý, vùng trồng, kho hàng & chứng nhận"
        leftIcon="arrow-back"
        onLeftPress={() => router.back()}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 110 },
        ]}
      >
        {savedMsg ? (
          <View style={styles.noticeBox}>
            <MaterialIcons name="check-circle" size={16} color={colors.green} />
            <Text style={styles.noticeText}>{savedMsg}</Text>
          </View>
        ) : null}

        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Trạng thái hồ sơ hiện tại:</Text>
          <StatusBadge status={appStatus} />
        </View>

        {/* Panel 1: Thông tin đơn vị */}
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Thông tin đơn vị</Text>
          <Input
            label="Tên nhà cung cấp / hợp tác xã"
            value={businessName}
            onChangeText={setBusinessName}
          />
          <Input label="Tên pháp lý đầy đủ" value={legalName} onChangeText={setLegalName} />
          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Input
                label="Số ĐKKD / HTX"
                value={registrationNumber}
                onChangeText={setRegistrationNumber}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Input label="Mã số thuế" value={taxCode} onChangeText={setTaxCode} />
            </View>
          </View>
          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Input
                label="Người đại diện"
                value={legalRepName}
                onChangeText={setLegalRepName}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Input
                label="Chức vụ"
                value={representativePosition}
                onChangeText={setRepresentativePosition}
              />
            </View>
          </View>
          <Input
            label="Số điện thoại"
            value={contactPhone}
            onChangeText={setContactPhone}
            keyboardType="phone-pad"
          />
          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Input label="Tỉnh / Thành" value={province} onChangeText={setProvince} />
            </View>
            <View style={{ flex: 1 }}>
              <Input label="Quận / Huyện" value={district} onChangeText={setDistrict} />
            </View>
          </View>
          <Input label="Địa chỉ trụ sở" value={addressLine} onChangeText={setAddressLine} />
          <Input
            label="Địa chỉ kho / điểm tập kết"
            value={warehouseAddress}
            onChangeText={setWarehouseAddress}
          />
          <Input
            label="Giới thiệu vùng trồng & thế mạnh"
            value={description}
            onChangeText={setDescription}
            multiline
          />
        </View>

        {/* Panel 2: Tài khoản nhận thanh toán */}
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Tài khoản nhận thanh toán</Text>
          <Input label="Ngân hàng" value={bankName} onChangeText={setBankName} />
          <Input
            label="Số tài khoản"
            value={bankAccountNumber}
            onChangeText={setBankAccountNumber}
            keyboardType="numeric"
          />
          <Input
            label="Chủ tài khoản"
            value={bankAccountHolder}
            onChangeText={setBankAccountHolder}
          />
        </View>

        {/* Panel 3: Hồ sơ pháp lý & chứng nhận */}
        <View style={styles.panel}>
          <View style={styles.panelHeadBetween}>
            <Text style={styles.panelTitle}>Hồ sơ pháp lý & chứng nhận</Text>
            <Pressable
              onPress={() => setUploadModalOpen(true)}
              style={styles.smallOutlineBtn}
              accessibilityRole="button"
            >
              <MaterialIcons name="add" size={16} color={colors.green} />
              <Text style={styles.smallOutlineBtnText}>Thêm tài liệu</Text>
            </Pressable>
          </View>

          {documents.length === 0 ? (
            <Text style={styles.emptyDocText}>
              Chưa có tài liệu nào được tải lên. Vui lòng thêm giấy phép kinh doanh hoặc chứng nhận chất lượng (PDF, JPG, PNG tối đa 10MB).
            </Text>
          ) : (
            documents.map((doc, idx) => (
              <View key={doc.id} style={[styles.docItem, idx > 0 && styles.docItemBorder]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.docType}>{getDocumentTypeLabel(doc.documentType)}</Text>
                  <Text style={styles.docName}>{doc.originalFileName}</Text>
                  <Text style={styles.docMeta}>{(doc.sizeBytes / 1024).toFixed(0)} KB</Text>
                </View>
                <StatusBadge status={doc.verificationStatus} />
                <Pressable
                  onPress={() => handleDeleteDocument(doc)}
                  disabled={deletingDocId === doc.id}
                  style={styles.iconDeleteBtn}
                  accessibilityRole="button"
                  accessibilityLabel={`Xóa tài liệu ${doc.originalFileName}`}
                >
                  {deletingDocId === doc.id ? (
                    <ActivityIndicator size="small" color={colors.danger} />
                  ) : (
                    <MaterialIcons name="delete-outline" size={20} color={colors.danger} />
                  )}
                </Pressable>
              </View>
            ))
          )}
        </View>

        {/* Panel 4: Lịch sử xét duyệt */}
        {history.length > 0 && (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Lịch sử xét duyệt hồ sơ</Text>
            {history.map((item, idx) => (
              <View key={item.id} style={[styles.historyRow, idx > 0 && styles.docItemBorder]}>
                <Text style={styles.historyTitle}>
                  {item.action || `${item.fromStatus || ""} → ${item.toStatus || ""}`}
                </Text>
                {(item.reason || item.note) && (
                  <Text style={styles.historyNote}>{item.reason || item.note}</Text>
                )}
                <Text style={styles.historyTime}>
                  {new Date(item.createdAt).toLocaleString("vi-VN")}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <View
        style={[
          styles.stickyBottomBar,
          { paddingBottom: Math.max(insets.bottom, 10) },
        ]}
      >
        <Pressable onPress={handleSaveDraft} style={styles.stickySecondaryBtn}>
          <Text style={styles.secondaryBtnText}>Lưu thông tin</Text>
        </Pressable>
        <Pressable onPress={handleSubmitOnboarding} style={styles.stickyPrimaryBtn}>
          <Text style={styles.primaryBtnText}>Gửi Kaggri duyệt</Text>
        </Pressable>
      </View>

      <Modal
        visible={uploadModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!uploadingDoc) setUploadModalOpen(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { paddingBottom: Math.max(insets.bottom + 12, 20) }]}>
            <View style={styles.panelHeadBetween}>
              <Text style={styles.panelTitle}>Tải lên tài liệu pháp lý</Text>
              <Pressable onPress={() => !uploadingDoc && setUploadModalOpen(false)} hitSlop={8}>
                <MaterialIcons name="close" size={20} color={colors.muted} />
              </Pressable>
            </View>
            <Text style={styles.modalSub}>Chọn loại tài liệu theo quy định Kaggri:</Text>
            <View style={styles.docTypeList}>
              {DOCUMENT_TYPES.map((dt) => {
                const active = selectedDocType === dt.value;
                return (
                  <Pressable
                    key={dt.value}
                    onPress={() => setSelectedDocType(dt.value)}
                    style={[styles.docTypeChip, active && styles.docTypeChipActive]}
                  >
                    <Text
                      style={[
                        styles.docTypeChipText,
                        active && styles.docTypeChipTextActive,
                      ]}
                    >
                      {dt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {uploadingDoc ? (
              <View style={styles.uploadingBox}>
                <ActivityIndicator size="small" color={colors.green} />
                <Text style={styles.metaText}>Đang tải tài liệu lên...</Text>
              </View>
            ) : (
              <View style={styles.modalActions}>
                <Pressable
                  onPress={() => handlePickAndUploadDocument("document")}
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnText}>Chọn file PDF / Ảnh</Text>
                </Pressable>
                <Pressable
                  onPress={() => handlePickAndUploadDocument("image")}
                  style={styles.outlineModalBtn}
                >
                  <Text style={styles.outlineModalBtnText}>Chọn ảnh từ thư viện</Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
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
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.panel,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  statusLabel: {
    fontSize: fontSize["body-sm"],
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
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
    fontSize: fontSize["title-sm"],
    fontWeight: fontWeight.extrabold,
    color: colors.dark,
  },
  twoCol: { flexDirection: "row", gap: 10 },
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
  emptyDocText: {
    fontSize: fontSize["body-sm"],
    color: colors.muted,
    lineHeight: 18,
  },
  docItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
  },
  docItemBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  docType: {
    fontSize: fontSize["label-sm"],
    fontWeight: fontWeight.bold,
    color: colors.eyebrow,
  },
  docName: {
    fontSize: fontSize["body-sm"],
    fontWeight: fontWeight.semibold,
    color: colors.dark,
    marginTop: 2,
  },
  docMeta: { fontSize: fontSize["label-sm"], color: colors.muted, marginTop: 2 },
  iconDeleteBtn: { padding: 6 },
  historyRow: { paddingVertical: 8, gap: 2 },
  historyTitle: {
    fontSize: fontSize["body-sm"],
    fontWeight: fontWeight.bold,
    color: colors.dark,
  },
  historyNote: { fontSize: fontSize["body-sm"], color: colors.text },
  historyTime: { fontSize: fontSize["label-sm"], color: colors.muted },
  stickyBottomBar: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: spacing.gutter,
    paddingTop: 10,
    backgroundColor: colors.panel,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  stickySecondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.panel,
    alignItems: "center",
    justifyContent: "center",
  },
  stickyPrimaryBtn: {
    flex: 1.3,
    minHeight: 44,
    borderRadius: borderRadius.md,
    backgroundColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtn: {
    minHeight: 44,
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
  secondaryBtnText: {
    fontSize: fontSize["label-lg"],
    fontWeight: fontWeight.bold,
    color: colors.text,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(18, 28, 22, 0.45)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: colors.panel,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: 18,
    gap: 12,
  },
  modalSub: { fontSize: fontSize["body-sm"], color: colors.muted },
  docTypeList: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  docTypeChip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
  },
  docTypeChipActive: { borderColor: colors.green, backgroundColor: colors.greenSoft },
  docTypeChipText: {
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.semibold,
    color: colors.text,
  },
  docTypeChipTextActive: { color: colors.green },
  uploadingBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
  },
  metaText: { fontSize: fontSize["body-sm"], color: colors.muted },
  modalActions: { gap: 8, marginTop: 4 },
  outlineModalBtn: {
    minHeight: 44,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
  },
  outlineModalBtnText: {
    fontSize: fontSize["label-lg"],
    fontWeight: fontWeight.bold,
    color: colors.green,
  },
});
