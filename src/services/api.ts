import { Platform } from "react-native";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";

// ============================================
// Kaggri-Trade Backend API Types (Module 1, 2, 3)
// ============================================

export type KaggriRole = "BUYER" | "VENDOR" | "ADMIN";

export interface KaggriUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: KaggriRole;
  accountStatus: string;
  buyerProfile?: {
    buyerType: string;
    companyName: string | null;
    taxCode: string | null;
  } | null;
  vendorProfile?: {
    displayName: string | null;
    approvalStatus: string;
  } | null;
}

export interface KaggriSession {
  accessToken: string;
  refreshToken: string;
  user: KaggriUser;
}

export interface KaggriPage<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages?: number;
  };
}

export interface KaggriCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  displayOrder?: number;
  isActive?: boolean;
}

export interface KaggriProductImage {
  id: string;
  url?: string;
  storageKey?: string;
  altText: string | null;
  displayOrder: number;
  isMain: boolean;
}

export interface KaggriInventory {
  onHandQuantity: string;
  reservedQuantity: string;
  availableQuantity?: number;
  availability?: string;
  version?: number;
}

export interface KaggriRevision {
  id: string;
  revisionNumber: number;
  name: string;
  categoryId: string;
  category?: KaggriCategory;
  description: string;
  status: string;
  saleUnit: string;
  unitPriceVnd: number;
  minimumOrderQuantity: string;
  originProvince?: string;
  originDistrict?: string;
  variety?: string;
  grade?: string;
  packagingDescription?: string;
  storageCondition?: string;
  shelfLifeDays?: number;
  images: KaggriProductImage[];
}

export interface KaggriReview {
  id: string;
  decision: string;
  reason?: string;
  createdAt: string;
  requestedDocumentTypes?: string[];
}

export interface KaggriVendorProduct {
  id: string;
  sku: string;
  slug: string;
  visibility: string;
  revisions: KaggriRevision[];
  publishedRevision?: KaggriRevision | null;
  inventory: KaggriInventory;
  preorderEnabled: boolean;
  preorderLeadDays: number | null;
  reviews?: KaggriReview[];
}

export interface KaggriPublicProduct extends KaggriRevision {
  sku: string;
  slug: string;
  inventory: KaggriInventory;
  preorderEnabled: boolean;
  preorderLeadDays: number | null;
  vendor: {
    displayName: string;
    province?: string;
    businessDescription?: string;
  };
  certificationVerified: boolean;
}

export interface KaggriDocument {
  id: string;
  documentType: string;
  originalFileName: string;
  verificationStatus: string;
  sizeBytes: number;
}

export interface KaggriAgreement {
  id: string;
  agreementNumber: string;
  status: string;
  snapshotHash?: string;
  createdAt?: string;
  effectiveFrom?: string;
  signatures?: { signerRole: string; signedAt: string; method: string }[];
  auditEvents?: { id: string; action: string; createdAt: string }[];
}

export interface KaggriApplication {
  id: string;
  status: string;
  businessType: string;
  legalName: string;
  displayName: string;
  contactPhone: string;
  businessAddress: string;
  province: string;
  district: string;
  representativeName: string;
  representativePosition: string;
  registrationNumber: string;
  taxCode: string;
  businessDescription: string;
  submittedAt?: string;
  documents: KaggriDocument[];
  reviews: KaggriReview[];
  agreement?: KaggriAgreement | null;
  vendor?: { user: { email: string; fullName: string } };
}

export interface KaggriProgress {
  application: KaggriApplication | null;
  requiredDocuments: string[];
  missingDocuments: string[];
  nextActions: string[];
}

export interface KaggriSigningSession {
  id: string;
  expectedDocumentHash: string;
  expiresAt: string;
}

export interface KaggriEligibility {
  eligible: boolean;
  requirements: {
    applicationApproved: boolean;
    agreementSigned: boolean;
    accountActive: boolean;
  };
  reasons: string[];
}

export interface KaggriAdjustment {
  id: string;
  changeQuantity: string;
  previousQuantity: string;
  newQuantity: string;
  reason: string;
  createdAt: string;
}

// ============================================
// Cart, Checkout, Order & Payment Types (Module 4 & 5)
// ============================================

export type KaggriAvailability = "IN_STOCK" | "PREORDER" | "UNAVAILABLE";
export type KaggriCheckoutType = "IN_STOCK" | "PREORDER";

export interface KaggriCartItem {
  id: string;
  productId: string;
  productName: string;
  slug: string;
  mainImageUrl: string | null;
  saleUnit: string;
  unitPriceVnd: number;
  minimumOrderQuantity: number;
  quantity: number;
  lineSubtotalVnd: number;
  vendor: {
    id: string;
    displayName: string;
  };
  availableQuantity: number;
  preorderEnabled: boolean;
  preorderLeadDays: number | null;
  availability: KaggriAvailability;
  isValidForCheckout: boolean;
  validationIssues: string[];
}

export interface KaggriCart {
  id: string;
  buyerId: string;
  items: KaggriCartItem[];
  totalItems: number;
  totalVendors: number;
  estimatedMerchandiseSubtotalVnd: number;
}

export interface KaggriDeliveryAddress {
  recipientName: string;
  recipientPhone: string;
  province: string;
  district?: string;
  ward: string;
  addressLine: string;
  deliveryNote?: string;
}

export interface KaggriQuoteItem {
  id: string;
  productId: string;
  vendorId: string;
  publishedRevisionId: string;
  productNameSnapshot: string;
  saleUnitSnapshot: string;
  unitPriceVnd: number;
  quantity: number;
  minimumOrderQuantitySnapshot: number;
  lineSubtotalVnd: number;
  availabilityAtPreview: KaggriCheckoutType;
  sourceCartItemId?: string | null;
  sourceCartItemUpdatedAt?: string | null;
}

export interface KaggriQuoteVendorGroup {
  id: string;
  vendorId: string;
  vendorDisplayName: string;
  merchandiseSubtotalVnd: number;
  shippingFeeVnd: number;
  totalVnd: number;
  items: KaggriQuoteItem[];
}

export interface KaggriCheckoutQuote {
  id: string;
  buyerId: string;
  checkoutType: KaggriCheckoutType;
  deliveryAddress: KaggriDeliveryAddress;
  merchandiseSubtotalVnd: number;
  shippingFeeVnd: number;
  totalVnd: number;
  expiresAt: string;
  consumedAt: string | null;
  isExpired: boolean;
  isConsumed: boolean;
  vendorGroups: KaggriQuoteVendorGroup[];
  items: KaggriQuoteItem[];
}

export interface KaggriCheckoutPreviewResponse {
  quotes: KaggriCheckoutQuote[];
  totalQuotes: number;
}

export interface KaggriOrderItem {
  id: string;
  productId: string;
  productNameSnapshot: string;
  saleUnitSnapshot: string;
  unitPriceVnd: number;
  quantity: number;
  lineSubtotalVnd: number;
}

export type KaggriDebtPaymentMode =
  | "FULL_PAYMENT"
  | "DEPOSIT_ON_RECEIPT"
  | "PARTIAL_CREDIT"
  | "FULL_CREDIT";

export interface KaggriVendorOrder {
  id: string;
  orderNumber: string;
  vendorId: string;
  vendorDisplayName: string;
  status: string;
  merchandiseSubtotalVnd: number;
  shippingFeeVnd: number;
  totalVnd: number;
  confirmedAt?: string | null;
  rejectionReason?: string | null;
  estimatedReadyAt?: string | null;
  vendorNote?: string | null;
  paymentMode?: KaggriDebtPaymentMode;
  financialStatus?: string;
  requiredUpfrontGoodsVnd?: number;
  requiredUpfrontTotalVnd?: number;
  creditAmountVnd?: number;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  acceptedAt?: string | null;
  acceptedGoodsAmountVnd?: number | null;
  acceptanceRef?: string | null;
  items: KaggriOrderItem[];
}

export interface KaggriParentOrder {
  id: string;
  orderNumber: string;
  buyerId: string;
  checkoutType: KaggriCheckoutType;
  status: string;
  paymentStatus: string;
  paymentMode?: KaggriDebtPaymentMode;
  financialStatus?: string;
  policyVersionId?: string | null;
  merchandiseSubtotalVnd: number;
  shippingFeeVnd: number;
  totalVnd: number;
  requiredUpfrontGoodsVnd?: number;
  requiredUpfrontTotalVnd?: number;
  creditAmountVnd?: number;
  deliveryAddress: KaggriDeliveryAddress;
  paymentExpiresAt?: string | null;
  confirmationExpiresAt?: string | null;
  createdAt: string;
  vendorOrders: KaggriVendorOrder[];
}

export interface KaggriOrderListResponse {
  items: KaggriParentOrder[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface KaggriVendorOrderListResponse {
  items: KaggriVendorOrder[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface KaggriOrderStatusHistory {
  id: string;
  actorType: string;
  fromStatus?: string | null;
  toStatus: string;
  note?: string | null;
  createdAt: string;
}

export interface KaggriPaymentInitiation {
  paymentId: string;
  attemptId: string;
  orderId: string;
  provider: string;
  paymentReference: string;
  amountVnd: number;
  currency: string;
  status: string;
  expiresAt: string;
  qrCodeUrl?: string;
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
}

export interface KaggriOrderPayment {
  orderId: string;
  orderNumber: string;
  paymentId: string | null;
  status: string;
  amountVnd: number;
  currency: string;
  provider: string | null;
  paymentReference: string | null;
  paidAt: string | null;
  paymentExpiresAt: string | null;
  remainingSeconds: number;
  refund: {
    refundedVnd: number;
    pendingRefundVnd: number;
  };
}

export interface KaggriPaymentAttempt {
  id: string;
  provider: string;
  paymentReference: string;
  status: string;
  amountVnd: number;
  expiresAt: string;
  completedAt: string | null;
  failureCode: string | null;
  createdAt: string;
}

export interface KaggriPaymentTransaction {
  id: string;
  providerTransactionId: string;
  transactionType: string;
  amountVnd: number;
  status: string;
  occurredAt: string;
}

// ============================================
// Credit & Debt Types (Module Debt / Debt-Core)
// ============================================

export type VndAmount = number | string;

export function toVndNumber(val: VndAmount | null | undefined): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (typeof val === "string") {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export interface KaggriCheckoutPaymentOption {
  mode: KaggriDebtPaymentMode;
  supported: boolean;
  eligible: boolean;
  blockedReasons: string[];
  minUpfrontBps: number;
  maxUpfrontBps: number;
  defaultUpfrontBps: number;
  upfrontGoodsVnd: number;
  shippingFeeVnd: number;
  payNowVnd: number;
  remainingGoodsVnd: number;
  effectiveTermDays: number;
  dueLabel: string;
  policyVersionId: string | null;
  policyFingerprint: string;
}

export interface KaggriCheckoutVendorGroupPaymentOptions {
  vendorGroupId: string;
  vendorId: string;
  vendorName: string;
  goodsAmountVnd: number;
  shippingFeeVnd: number;
  availableCreditVnd: number;
  storePolicyVersionId: string | null;
  policyFingerprint: {
    fullPayment: string;
    credit: string;
  };
  options: KaggriCheckoutPaymentOption[];
}

export interface KaggriCheckoutPaymentOptionsResponse {
  checkoutQuoteId: string;
  goodsAmountVnd: number;
  shippingFeeVnd: number;
  totalVnd: number;
  expiresAt: string;
  vendorGroups: KaggriCheckoutVendorGroupPaymentOptions[];
  mockEnabled?: boolean;
  payosEnabled?: boolean;
}

export interface KaggriCheckoutVendorSelection {
  vendorGroupId: string;
  paymentMode: KaggriDebtPaymentMode;
  upfrontBps?: number;
  policyVersionId?: string;
  policyFingerprint: string;
}

export interface KaggriCreditPolicySummary {
  id: string;
  versionNumber: number;
  creditLimitVnd: number;
  minUpfrontBps: number;
  depositOnReceiptAllowed: boolean;
  minReceiptDepositBps: number;
  partialCreditAllowed: boolean;
  fullCreditAllowed: boolean;
  termDays: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  overdueBlock: boolean;
  graceMinutes: number;
  acceptedAt: string | null;
}

export interface KaggriBuyerCreditAccount {
  id: string | null;
  vendorId: string;
  vendorName: string | null;
  status: string;
  applicationStatus: string | null;
  creditLimitVnd: number;
  outstandingAmountVnd: number;
  reservedAmountVnd: number;
  availableCreditVnd: number;
  overdueAmountVnd: number;
  policy: KaggriCreditPolicySummary | null;
  blockedReasons: string[];
  allowedActions: string[];
  version: number;
}

export interface KaggriCreditApplication {
  id: string;
  buyerId: string;
  vendorId: string;
  vendorName?: string | null;
  status: string;
  requestedLimitVnd: number;
  purpose: string;
  verificationRef: string;
  reviewReason?: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface KaggriBuyerDebtSummaryVendor {
  vendorId: string;
  vendorName: string | null;
  creditLimit: VndAmount;
  availableCredit: VndAmount;
  outstandingAmount: VndAmount;
  reservedAmount: VndAmount;
  overdueAmount: VndAmount;
  status: string;
}

export interface KaggriBuyerDebtsSummary {
  totalOutstanding: VndAmount;
  totalOverdue: VndAmount;
  byVendor: KaggriBuyerDebtSummaryVendor[];
  creditLimit: VndAmount;
  reservedAmount: VndAmount;
  outstandingAmount: VndAmount;
  availableCredit: VndAmount;
  overdueAmount: VndAmount;
  dueNowAmount: VndAmount;
  paidThisMonth: VndAmount;
  asOf: string;
}

export interface KaggriReceivable {
  id: string;
  buyerId: string;
  creditorVendorId: string;
  vendorOrderId: string;
  vendorOrderNumber?: string;
  acceptanceRef?: string | null;
  policyVersionId?: string | null;
  paymentMode: KaggriDebtPaymentMode;
  originalAmountVnd: VndAmount;
  outstandingAmountVnd: VndAmount;
  disputedAmountVnd: VndAmount;
  collectableAmountVnd: VndAmount;
  recognizedAt: string;
  dueAt: string;
  originalDueAt: string;
  paymentStatus: string;
  dueStatus: string;
  recordStatus: string;
  version: number;
  allowedActions: string[];
}

export interface KaggriReceivableListResponse {
  items: KaggriReceivable[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export type KaggriDebtPaymentPurpose = "RECEIPT_BALANCE" | "DEBT_COLLECTION";
export type KaggriDebtCollectionStrategy = "SELECTED" | "AUTO";

export interface KaggriDebtPaymentAllocationPlanItem {
  receivableId: string;
  vendorOrderId: string;
  paymentMode: KaggriDebtPaymentMode;
  dueAt: string;
  outstandingAmountVnd: VndAmount;
  collectableAmountVnd: VndAmount;
  allocatedAmountVnd: VndAmount;
  remainingAfterVnd: VndAmount;
}

export interface KaggriDebtPaymentPreviewResponse {
  vendorId: string;
  quoteVersion: string;
  expiresAt: string;
  purpose: KaggriDebtPaymentPurpose;
  strategy: KaggriDebtCollectionStrategy;
  requestedAmountVnd: VndAmount;
  amountVnd: VndAmount;
  totalAllocatedVnd: VndAmount;
  totalCollectableVnd: VndAmount;
  remainingAfterVnd: VndAmount;
  allocations: KaggriDebtPaymentAllocationPlanItem[];
  mockEnabled?: boolean;
  payosEnabled?: boolean;
}

export interface KaggriDebtPaymentAllocationItem {
  id: string;
  receivableId: string;
  amountVnd: VndAmount;
  status: string;
}

export interface KaggriDebtPayment {
  id: string;
  buyerId: string;
  vendorId: string;
  quoteVersion: string;
  purpose: KaggriDebtPaymentPurpose;
  strategy: KaggriDebtCollectionStrategy;
  provider: "MOCK" | "PAYOS";
  providerReference: string | null;
  amountVnd: VndAmount;
  appliedAmountVnd: VndAmount;
  unappliedAmountVnd: VndAmount;
  currency: string;
  status: string;
  checkoutUrl: string | null;
  failureReason: string | null;
  expiresAt: string | null;
  paidAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  allocations: KaggriDebtPaymentAllocationItem[];
  allowedActions: string[];
}

export interface KaggriDebtPaymentListResponse {
  items: KaggriDebtPayment[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface KaggriExtensionRequest {
  id: string;
  receivableId: string;
  requestedDueAt: string;
  approvedDueAt?: string | null;
  reason: string;
  reviewReason?: string | null;
  status: string;
  version: number;
  createdAt: string;
}

// ============================================
// Vendor Credit, Policy, Debt & Settlement Types
// ============================================

export interface KaggriStoreSalesPaymentPolicy {
  id: string | null;
  vendorId?: string;
  versionNo: number;
  receiptDepositMinBps: number;
  partialCreditEnabled: boolean;
  partialMinUpfrontBps: number | null;
  partialMaxTermDays: number | null;
  fullCreditEnabled: boolean;
  fullMaxTermDays: number | null;
  fullPaymentRequired: boolean;
  depositOnReceiptRequired: boolean;
  effectiveFrom: string | null;
  effectiveTo: string | null;
}

export interface KaggriVendorCreditApplication extends KaggriCreditApplication {
  buyer?: {
    id: string;
    email: string;
    fullName: string;
    phone?: string | null;
    buyerProfile?: {
      buyerType?: string;
      companyName?: string | null;
      taxCode?: string | null;
    } | null;
  };
}

export interface KaggriVendorCreditApplicationListResponse {
  items: KaggriVendorCreditApplication[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface KaggriVendorCreditAccount {
  id: string;
  buyerId: string;
  vendorId: string;
  buyerName?: string | null;
  buyerEmail?: string | null;
  buyerCompanyName?: string | null;
  buyer?: {
    id: string;
    fullName: string;
    email: string;
    buyerProfile?: { companyName?: string | null } | null;
  };
  status: string;
  creditLimitVnd: VndAmount;
  outstandingAmountVnd: VndAmount;
  reservedAmountVnd: VndAmount;
  availableCreditVnd: VndAmount;
  overdueAmountVnd?: VndAmount;
  version: number;
  updatedAt?: string;
}

export interface KaggriVendorCreditAccountListResponse {
  items: KaggriVendorCreditAccount[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface KaggriVendorDebtSummary {
  vendorReceivableOutstanding: VndAmount;
  overdueReceivable: VndAmount;
  pendingCollectionsGross: VndAmount;
  heldNet: VndAmount;
  availableNet: VndAmount;
  finalizedUnpaidNet: VndAmount;
  settlementPayableTotal: VndAmount;
  paidOutThisMonth: VndAmount;
  commissionWithheldThisMonth: VndAmount;
  nextSettlementDate: string | null;
  asOf: string;
}

export interface KaggriVendorPayable {
  id: string;
  vendorOrderId: string;
  vendorOrderNumber?: string;
  originalAmountVnd?: VndAmount;
  outstandingAmountVnd: VndAmount;
  pendingAmountVnd?: VndAmount;
  heldAmountVnd?: VndAmount;
  availableAmountVnd?: VndAmount;
  finalizedUnpaidAmountVnd?: VndAmount;
  dueAt?: string;
  status?: string;
  recordStatus?: string;
}

export interface KaggriVendorPayableListResponse {
  items: KaggriVendorPayable[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface KaggriVendorExtensionRequest extends KaggriExtensionRequest {
  receivable?: {
    id: string;
    buyerId: string;
    vendorOrderId: string;
    dueAt: string;
    originalDueAt: string;
    outstandingAmountVnd: VndAmount;
    recordStatus: string;
  };
}

export interface KaggriVendorExtensionListResponse {
  items: KaggriVendorExtensionRequest[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface KaggriVendorBankAccount {
  id: string;
  vendorId: string;
  bankName: string;
  accountHolder: string;
  maskedAccountNumber: string;
  accountLast4: string;
  isDefault: boolean;
  createdAt: string;
}

export interface KaggriVendorSettlement {
  id: string;
  vendorId: string;
  periodStart: string;
  periodEnd: string;
  netPayableVnd: VndAmount;
  paidAmountVnd: VndAmount;
  heldAfterFinalizationVnd: VndAmount;
  remainingPayableVnd: VndAmount;
  status: string;
  payoutStatus: string | null;
  revision: number;
  finalizedAt: string | null;
  vendorConfirmedRevision: number | null;
  vendorDisputeReason: string | null;
  allowedActions?: string[];
}

export interface KaggriVendorSettlementListResponse {
  items: KaggriVendorSettlement[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface KaggriVendorPayout {
  id: string;
  settlementId: string;
  amountVnd: VndAmount;
  status: string;
  externalReference?: string | null;
  failureReason?: string | null;
  createdAt: string;
  paidAt?: string | null;
  bankAccountSnapshot?: {
    bankName: string;
    accountHolder: string;
    maskedAccountNumber: string;
  } | null;
}

export interface KaggriVendorPayoutListResponse {
  items: KaggriVendorPayout[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ============================================
// Base URL & Session State
// ============================================

function isPrivateLanIpv4(host: string): boolean {
  return (
    /^192\.168\.\d{1,3}\.\d{1,3}$/.test(host) ||
    /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(host)
  );
}

function getExpoLanHost(): string | null {
  const rawHostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as unknown as { expoGoConfig?: { debuggerHost?: string } }).expoGoConfig
      ?.debuggerHost;
  if (!rawHostUri) return null;
  const host = rawHostUri.split(":")[0]?.trim();
  if (!host || !isPrivateLanIpv4(host)) return null;
  return host;
}

function resolveDefaultBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim().replace(/\/$/, "");
  if (Platform.OS === "web") {
    return envUrl || "http://localhost:3000/api/v1";
  }

  let envPort = "3000";
  let envPath = "/api/v1";

  if (envUrl) {
    try {
      const parsed = new URL(envUrl);
      const isLocalOrLan =
        parsed.hostname === "localhost" ||
        parsed.hostname === "127.0.0.1" ||
        parsed.hostname === "10.0.2.2" ||
        isPrivateLanIpv4(parsed.hostname);

      // Public domain / HTTPS / tunnel URL takes absolute precedence
      if (!isLocalOrLan || parsed.protocol === "https:") {
        return envUrl;
      }
      if (parsed.port) envPort = parsed.port;
      if (parsed.pathname && parsed.pathname !== "/") {
        envPath = parsed.pathname.replace(/\/$/, "");
      }
    } catch {
      return envUrl;
    }
  }

  // Auto-detect current LAN IP from Expo Go / Dev Client when running on a physical device
  const lanHost = getExpoLanHost();
  if (lanHost) {
    return `http://${lanHost}:${envPort}${envPath}`;
  }

  if (envUrl) {
    return envUrl;
  }
  if (Platform.OS === "android") {
    return "http://10.0.2.2:3000/api/v1";
  }
  return "http://localhost:3000/api/v1";
}

export const API_BASE_URL = resolveDefaultBaseUrl();
export const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1\/?$/, "");

const SESSION_STORAGE_KEY = "kaggri_mobile_session_v1";

let currentSession: KaggriSession | null = null;
const sessionListeners = new Set<(session: KaggriSession | null) => void>();

async function persistSession(session: KaggriSession | null): Promise<void> {
  try {
    if (Platform.OS === "web") {
      if (typeof globalThis.localStorage === "undefined") return;
      if (session) {
        globalThis.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        globalThis.localStorage.removeItem(SESSION_STORAGE_KEY);
      }
      return;
    }
    if (session) {
      await SecureStore.setItemAsync(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      await SecureStore.deleteItemAsync(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or unavailability errors
  }
}

export async function hydrateSession(): Promise<KaggriSession | null> {
  try {
    let raw: string | null = null;
    if (Platform.OS === "web") {
      raw =
        typeof globalThis.localStorage !== "undefined"
          ? globalThis.localStorage.getItem(SESSION_STORAGE_KEY)
          : null;
    } else {
      raw = await SecureStore.getItemAsync(SESSION_STORAGE_KEY);
    }
    if (!raw) return null;
    const parsed = JSON.parse(raw) as KaggriSession;
    if (!parsed?.accessToken || !parsed?.user?.id || !parsed?.user?.role) {
      await persistSession(null);
      return null;
    }
    currentSession = parsed;
    sessionListeners.forEach((fn) => fn(currentSession));
    return parsed;
  } catch {
    await persistSession(null);
    return null;
  }
}

export function getSession(): KaggriSession | null {
  return currentSession;
}

export function setSession(session: KaggriSession | null): void {
  currentSession = session;
  void persistSession(session);
  sessionListeners.forEach((fn) => fn(currentSession));
}

export function subscribeSession(fn: (session: KaggriSession | null) => void) {
  sessionListeners.add(fn);
  return () => {
    sessionListeners.delete(fn);
  };
}

// ============================================
// API Error & Helpers
// ============================================

export class ApiError extends Error {
  status: number;
  code: string;
  details: unknown;
  requestId?: string;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown,
    requestId?: string
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export function query(
  params: Record<string, string | number | boolean | undefined | null>
): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") {
      search.set(k, String(v));
    }
  });
  const s = search.toString();
  return s ? `?${s}` : "";
}

export const IMAGE_USER_AGENT =
  "KaggriTradeMobile/1.0 (https://github.com/kaggri-trade/mobile; contact@kaggri-trade.local) Expo/58";

export type WikimediaThumbWidth = 330 | 500 | 960;

export function isPresignedCloudUrl(url: string): boolean {
  return /[?&](X-Amz-Signature|X-Goog-Signature|GoogleAccessId|Signature|sig)=/i.test(
    url
  );
}

export function imageUrl(
  path?: string | null,
  preferredWidth?: WikimediaThumbWidth
): string {
  if (!path) return "";
  const trimmed = path.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    // Normalize Wikimedia thumbnail proxy host to official upload CDN for mobile reliability
    let normalized = trimmed.replace(
      /^https?:\/\/thumb\.wikimedia\.org\//i,
      "https://upload.wikimedia.org/"
    );
    if (
      preferredWidth &&
      /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\//i.test(
        normalized
      )
    ) {
      normalized = normalized.replace(/\/(\d+)px-([^/]+)$/, `/${preferredWidth}px-$2`);
    }
    return normalized;
  }
  return `${API_ORIGIN}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
}

export function getImageRequestHeaders(
  url: string
): Record<string, string> | undefined {
  if (!url || isPresignedCloudUrl(url)) return undefined;
  const isWikimedia = /wikimedia\.org/i.test(url);
  const isBackendImageEndpoint =
    url.startsWith(API_ORIGIN) && /\/api\/v1\/products\/[^/]+\/images\//i.test(url);

  if (isWikimedia || isBackendImageEndpoint) {
    return {
      "User-Agent": IMAGE_USER_AGENT,
      Accept: "image/jpeg,image/png,image/webp,image/*;q=0.8",
    };
  }
  return undefined;
}

/**
 * Resolves a product image URL from either a public endpoint (`url`)
 * or a vendor endpoint (`storageKey` / `id` fallback).
 */
export function resolveProductImageUrl(
  productId?: string,
  img?: Pick<KaggriProductImage, "id" | "url" | "storageKey"> | null
): string | undefined {
  if (!img) return undefined;
  if (img.url) {
    const resolved = imageUrl(img.url);
    return resolved || undefined;
  }
  if (
    img.storageKey &&
    (img.storageKey.startsWith("http://") || img.storageKey.startsWith("https://"))
  ) {
    const resolved = imageUrl(img.storageKey);
    return resolved || undefined;
  }
  if (productId && img.id) {
    const resolved = imageUrl(`/api/v1/products/${productId}/images/${img.id}`);
    return resolved || undefined;
  }
  return undefined;
}

/**
 * Returns an ImageSourcePropType-compatible object.
 * - For internal backend URLs and future Cloud Storage/CDN URLs: returns `{ uri }` without
 *   custom headers so React Native's native disk cache and signed URLs work untouched.
 * - For Wikimedia Commons URLs and backend product-image redirect endpoints: attaches a
 *   policy-compliant User-Agent header.
 */
export function resolveImageSource(
  uri?: string | null,
  preferredWidth?: WikimediaThumbWidth
): { uri: string; headers?: Record<string, string> } | undefined {
  if (!uri) return undefined;
  const normalized = imageUrl(uri, preferredWidth);
  if (!normalized) return undefined;
  const headers = getImageRequestHeaders(normalized);
  return headers ? { uri: normalized, headers } : { uri: normalized };
}

async function rawRequest<T>(
  path: string,
  init: RequestInit = {},
  token?: string
): Promise<T> {
  const headers = new Headers(init.headers);
  const isFormData =
    typeof FormData !== "undefined" && init.body instanceof FormData;
  if (!isFormData && init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Không thể kết nối máy chủ Kaggri-Trade. Vui lòng kiểm tra kết nối hoặc bật backend tại cổng 3000."
    );
  }

  if (res.status === 204) return undefined as T;

  const isJson = res.headers.get("content-type")?.includes("application/json");
  const body = isJson ? await res.json() : await res.text();

  if (!res.ok) {
    const err = body?.error;
    throw new ApiError(
      res.status,
      err?.code || "API_ERROR",
      err?.message || `Yêu cầu không thành công (${res.status})`,
      err?.details,
      body?.meta?.requestId
    );
  }

  return (body?.data ?? body) as T;
}

export function createIdempotencyKey(): string {
  // RFC4122-like v4 UUID for Idempotency-Key headers
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

let inflightRefresh: Promise<KaggriSession> | null = null;

async function refreshSessionOnce(refreshToken: string): Promise<KaggriSession> {
  if (!inflightRefresh) {
    inflightRefresh = rawRequest<KaggriSession>("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refreshToken }),
    })
      .then((refreshed) => {
        setSession(refreshed);
        return refreshed;
      })
      .finally(() => {
        inflightRefresh = null;
      });
  }
  return inflightRefresh;
}

export async function api<T>(
  path: string,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = "GET",
  body?: unknown,
  extraHeaders?: Record<string, string>
): Promise<T> {
  const session = getSession();
  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData;
  const init: RequestInit = {
    method,
    headers: extraHeaders,
    body:
      body === undefined
        ? undefined
        : isFormData
          ? (body as FormData)
          : JSON.stringify(body),
  };

  try {
    return await rawRequest<T>(path, init, session?.accessToken);
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 401 &&
      session?.refreshToken &&
      !path.startsWith("/auth/")
    ) {
      try {
        const refreshed = await refreshSessionOnce(session.refreshToken);
        return await rawRequest<T>(path, init, refreshed.accessToken);
      } catch {
        setSession(null);
      }
    }
    throw error;
  }
}
