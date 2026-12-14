/**
 * Typed API client for all non-auth Express backend calls.
 * Auth flows (sign-in, sign-up, OAuth) are handled separately via authClient.
 */

import type { PublicReturnBundle } from "@/lib/return-mappers";
import {
  serverRequest,
  serverRequestFormData,
  SerializableRequestOptions,
} from "./server-request";
import {
  refundTypeEnum,
  returnConditionEnum,
  returnWindowEnum,
} from "@/types/enums";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

interface ApiError {
  success: false;
  message: string;
  details?: Record<string, string[]>;
}

class ApiRequestError extends Error {
  status: number;
  details?: Record<string, string[]>;
  data?: unknown;

  constructor(
    message: string,
    status: number,
    details?: Record<string, string[]>,
    data?: unknown,
  ) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.details = details;
    this.data = data;
  }
}

async function request<T>(
  path: string,
  options: SerializableRequestOptions = {},
): Promise<T> {
  const result = await serverRequest<T>(path, options);
  if (result.error) {
    throw new ApiRequestError(
      result.message,
      result.status,
      result.details,
      result.data,
    );
  }
  return result.data;
}

async function requestWithTotalCount<T>(
  path: string,
  options: SerializableRequestOptions = {},
): Promise<{ data: T; totalCount?: number }> {
  const result = await serverRequest<T>(path, options);
  if (result.error) {
    throw new ApiRequestError(
      result.message,
      result.status,
      result.details,
      result.data,
    );
  }
  return { data: result.data, totalCount: result.totalCount };
}

// ─── Retailer ───────────────────────────────────────────────────────────────

export interface StoreInput {
  name: string;
  phone?: string;
  address?: string;
  returnWindow?: string;
  returnCondition?: string;
  refundType?: string;
}

export interface OnboardPayload {
  businessName: string;
  stores: StoreInput[];
}

export interface Retailer {
  id: string;
  name: string;
  companyName?: string;
  tin?: string;
  website?: string;
  /** Public URL of retailer-wide brand logo (receipts, PDFs). */
  logoUrl?: string | null;
}

export interface LoyaltyProgram {
  id: string | null;
  retailerId: string;
  enabled: boolean;
  spendAmount: string;
  pointsAwarded: number;
  rewardThreshold: number;
  rewardAmount: string;
}

export interface LoyaltyProgramInput {
  enabled: boolean;
  spendAmount: number | string;
  pointsAwarded: number;
  rewardThreshold: number;
  rewardAmount: number | string;
}

export const retailerApi = {
  onboard: (payload: OnboardPayload) =>
    request<{ retailer: Retailer }>("/retailer/onboard", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  get: () => request<{ retailer: Retailer }>("/retailer"),

  update: (
    payload: Partial<
      Pick<
        Retailer,
        "name" | "companyName" | "tin" | "website" | "logoUrl"
      >
    >,
  ) =>
    request<{ retailer: Retailer }>("/retailer", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  getLoyalty: () =>
    request<{ loyaltyProgram: LoyaltyProgram }>("/retailer/loyalty"),

  getRedeemOffer: (phone: string, subtotal: number) =>
    request<{ offer: RedeemOffer | null }>(
      `/retailer/loyalty/redeem-offer?phone=${encodeURIComponent(phone)}&subtotal=${encodeURIComponent(String(subtotal))}`,
    ),

  upsertLoyalty: (payload: LoyaltyProgramInput) =>
    request<{ loyaltyProgram: LoyaltyProgram }>("/retailer/loyalty", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
};

// ─── Dashboard (retailer overview) ───────────────────────────────────────────

export interface DashboardStats {
  receiptsToday: number;
  totalReceipts: number;
  pendingReturns: number;
  returnRate: number;
  timeseries: { date: string; receipts: number; returns: number }[];
}

export interface LoyaltyReturningCustomer {
  id: string;
  name: string | null;
  phone: string | null;
  receiptCount: number;
  pointsBalance: number;
}

export interface LoyaltyDashboardSummary {
  members: number;
  totalPointsIssued: number;
  totalPointsRedeemed: number;
  topReturningCustomers: LoyaltyReturningCustomer[];
}

export interface DashboardHome {
  stats: DashboardStats;
  loyaltyProgram: LoyaltyProgram;
  loyaltySummary: LoyaltyDashboardSummary;
}

export const dashboardApi = {
  getHome: (range: "7d" | "30d" = "30d") =>
    request<DashboardHome>(
      `/dashboard/home?range=${encodeURIComponent(range)}`,
    ),
  getStats: (range: "7d" | "30d" = "30d") =>
    request<DashboardStats>(
      `/dashboard/stats?range=${encodeURIComponent(range)}`,
    ),
  getLoyaltySummary: () =>
    request<LoyaltyDashboardSummary>("/dashboard/loyalty"),
};

// ─── Customers ───────────────────────────────────────────────────────────────

export interface RetailerCustomer {
  id: string;
  retailerId: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  pointsBalance: number;
  lifetimePointsEarned: number;
  lifetimePointsRedeemed: number;
  createdAt: string;
}

export interface CustomerLoyaltySummary {
  pointsBalance: number;
  lifetimePointsEarned: number;
  lifetimePointsRedeemed: number;
  rewardThreshold?: number;
  rewardAmount?: string;
  pointsToGo?: number;
}

export interface CustomerReceiptSummary {
  id: string;
  receiptNumber: string;
  date: string;
  total: string;
  currency: string;
  status: string;
}

export interface CustomerLoyaltyActivity {
  id: string;
  type: "earn" | "redeem" | "adjust" | "reversal";
  points: number;
  balanceAfter: number;
  createdAt: string;
  receiptId: string | null;
  receiptNumber: string | null;
}

export interface RetailerCustomerProfile extends RetailerCustomer {
  receipts: CustomerReceiptSummary[];
  loyalty: CustomerLoyaltySummary;
  loyaltyActivity: CustomerLoyaltyActivity[];
}

export interface ListCustomersResponse {
  customers: RetailerCustomer[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export const customersApi = {
  list: (params?: { search?: string; page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === null || value === "") continue;
        qs.set(key, String(value));
      }
    }
    const query = qs.toString();
    return request<ListCustomersResponse>(
      `/customers${query ? `?${query}` : ""}`,
    );
  },

  get: (id: string) =>
    request<{ customer: RetailerCustomerProfile }>(`/customers/${id}`).then(
      (r) => r.customer,
    ),

  create: (body: { name: string; phone: string }) =>
    request<{ customer: RetailerCustomer }>("/customers", {
      method: "POST",
      body: JSON.stringify(body),
    }).then((r) => r.customer),

  update: (id: string, body: { name: string; phone: string }) =>
    request<{ customer: RetailerCustomer }>(`/customers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }).then((r) => r.customer),
};

// ─── Receipts ────────────────────────────────────────────────────────────────

export interface ReceiptLineItem {
  name: string;
  sku?: string | null;
  category?: string | null;
  detail?: string;
  quantity: number;
  /** Charged / sale price. */
  price: number;
  /** Listed price before discount. Defaults to price on the API when omitted. */
  originalPrice?: number;
  discountReason?:
    | "customer_negotiation"
    | "promotion_sale"
    | "loyalty_customer"
    | "damaged_open_box"
    | "other"
    | null;
}

export interface CreateReceiptPayload {
  storeId: string;
  receiptNumber?: string;
  date: string;
  orderId?: string;
  currency: string;
  vatRate: number;
  paymentMethod: string;
  /** Amount received at issuance. Omitted → paid in full. */
  amountPaid?: number;
  items: ReceiptLineItem[];
  customerId?: string;
  customerName: string;
  customerPhone: string;
  marketingText?: string;
  redeemRewards?: boolean;
  includeGiftReceipt?: boolean;
}

export interface RedeemOffer {
  pointsBalance: number;
  rewardThreshold: number;
  rewardAmount: string;
  count: number;
  pointsDeducted: number;
  discount: string;
  pointsBalanceAfter: number;
}

export interface LoyaltySnapshot {
  pointsEarned: number;
  pointsRedeemed: number;
  pointsBalance: number;
  rewardThreshold: number;
  rewardAmount: string;
  pointsToGo: number;
  discountApplied: string;
}

export interface CreatedReceipt {
  id: string;
  receiptNumber: string;
  qrCodeToken: string;
  includeGiftReceipt?: boolean;
  giftQrToken?: string | null;
  total: string;
  loyaltyDiscount?: string;
  loyalty?: LoyaltySnapshot | null;
}

export type ReceiptPaymentStatus =
  | "unpaid"
  | "partially_paid"
  | "paid_in_full";

export type ReceiptLifecycleStatus =
  | "issued"
  | "voided"
  | "returned"
  | "return_requested"
  | "return_completed"
  | "adjustment";

export type LineItemRole = "sale" | "remaining" | "replacement";

export type ReceiptAdjustmentView = {
  kind: "return" | "exchange" | null;
  refundAmount: string;
  additionalPayment: string;
  originalReceipt: {
    id: string;
    receiptNumber: string;
    qrCodeToken: string;
  } | null;
  adjustments: Array<{
    id: string;
    receiptNumber: string;
    qrCodeToken: string;
    adjustmentKind: "return" | "exchange";
    refundAmount: string;
    additionalPayment: string;
    total: string;
  }>;
  returnedItems: Array<{
    name: string;
    quantity: number;
    amount: string;
  }>;
};

export interface ReceiptPaymentLedgerEntry {
  id: string;
  amount: string;
  paymentMethod:
    | "check"
    | "cash"
    | "mobile_money"
    | "card"
    | "bank_transfer"
    | "wallet";
  /** External provider / transfer reference when applicable. */
  reference?: string | null;
  note: string | null;
  recordedBy?: string | null;
  createdAt: string;
}

export interface ListReceipt {
  id: string;
  receiptNumber: string;
  date: string;
  total: string;
  amountPaid: string;
  balanceDue: string;
  paymentStatus: ReceiptPaymentStatus;
  currency: "GHS" | "USD" | "EUR" | "GBP" | "NGN" | "KES" | "ZAR";
  status: ReceiptLifecycleStatus;
  paymentMethod:
    | "check"
    | "cash"
    | "mobile_money"
    | "card"
    | "bank_transfer"
    | "wallet";
  store: {
    id: string;
    name: string;
  };
  customer: {
    id: string;
    name: string | null;
    phone: string | null;
  } | null;
}

export interface ListReceiptsResponse {
  data: ListReceipt[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface SingleReceiptItem {
  id: string;
  name: string;
  sku?: string | null;
  category?: string | null;
  detail: string | null;
  quantity: number;
  originalPrice?: string;
  unitPrice: string;
  lineTotal: string;
  discountReason?:
    | "customer_negotiation"
    | "promotion_sale"
    | "loyalty_customer"
    | "damaged_open_box"
    | "other"
    | null;
  role?: LineItemRole | null;
}

export interface SingleReceipt {
  items: SingleReceiptItem[];
  /** Retailer-wide logo URL for receipts; null if unset. */
  retailerLogoUrl?: string | null;
  retailerName?: string | null;
  id: string;
  receiptNumber: string;
  date: string;
  currency: "GHS" | "USD" | "EUR" | "GBP" | "NGN" | "KES" | "ZAR";
  paymentMethod:
    | "check"
    | "cash"
    | "mobile_money"
    | "card"
    | "bank_transfer"
    | "wallet";
  subtotal: string;
  vatRate: string;
  vatAmount: string;
  total: string;
  loyaltyDiscount?: string;
  amountPaid: string;
  balanceDue: string;
  paymentStatus: ReceiptPaymentStatus;
  marketingText: string | null;
  qrCodeToken: string;
  includeGiftReceipt?: boolean;
  giftQrToken?: string | null;
  status: ReceiptLifecycleStatus;
  returnDeadline: string | null;
  createdAt: string;
  payments?: ReceiptPaymentLedgerEntry[];
  store: {
    id: string;
    name: string;
    phone: string | null;
    address: string | null;
  };
  customer: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
  } | null;
  returnPolicy: Record<string, unknown> | null;
  loyalty?: LoyaltySnapshot | null;
  adjustment?: ReceiptAdjustmentView | null;
}

export const receiptsApi = {
  create: (payload: CreateReceiptPayload) =>
    request<{ receipt: CreatedReceipt; qrUrl: string }>("/receipts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  list: (params?: {
    storeId?: string;
    page?: number;
    status?: string;
    limit?: number;
    paymentMethod?: string;
    paymentStatus?: string;
    outstanding?: boolean | string;
    search?: string;
    from?: string;
    to?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === null || value === "") continue;
        qs.set(key, String(value));
      }
    }
    const query = qs.toString();
    return request<ListReceiptsResponse>(`/receipts${query ? `?${query}` : ""}`);
  },

  get: (id: string) => request<SingleReceipt>(`/receipts/${id}`),

  recordPayment: (
    id: string,
    payload: {
      amount: number;
      paymentMethod?: string;
      reference?: string;
      note?: string;
    },
  ) =>
    request<SingleReceipt>(`/receipts/${id}/payments`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  settlePayment: (
    id: string,
    payload?: {
      paymentMethod?: string;
      reference?: string;
      note?: string;
    },
  ) =>
    request<SingleReceipt>(`/receipts/${id}/payments/settle`, {
      method: "POST",
      body: JSON.stringify(payload ?? {}),
    }),
};

// ─── Stores ──────────────────────────────────────────────────────────────────

export interface Store {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  retailerId: string;
  isActive: boolean;
  phone: string | null;
  address: string | null;
  storeCatalog: SavedProduct[];
  returnPolicy: {
    id: string;
    createdAt: Date;
    isActive: boolean;
    storeId: string;
    returnWindow: returnWindowEnum;
    customWindowDays: number | null;
    returnCondition: returnConditionEnum;
    refundType: refundTypeEnum;
  };
}

export const storesApi = {
  list: () => request<{ stores: Store[] }>("/stores"),

  get: (id: string) => request<{ store: Store }>(`/stores/${id}`),

  update: (
    id: string,
    payload: Partial<Pick<Store, "name" | "phone" | "address">>,
  ) =>
    request<{ store: Store }>(`/stores/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  updatePolicy: (
    id: string,
    payload: {
      returnWindow?: string;
      customWindowDays?: number;
      returnCondition?: string;
      refundType?: string;
    },
  ) =>
    request<{ policy: Store["returnPolicy"] }>(`/stores/${id}/policy`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  create: (
    payload: Pick<Store, "name" | "phone" | "address"> & {
      returnWindow?: string;
      customWindowDays?: number;
      returnCondition?: string;
      refundType?: string;
    },
  ) =>
    request<{ store: Store }>("/stores", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  addToCatalog: (
    storeId: string,
    products: Pick<
      SavedProduct,
      "name" | "description" | "defaultPrice" | "sku" | "category"
    >[],
  ) =>
    request<{ products: SavedProduct[] }>(`/stores/${storeId}/catalog`, {
      method: "POST",
      body: JSON.stringify([...products]),
    }),

  updateCatalogItem: (
    storeId: string,
    productId: string,
    payload: {
      name: string;
      defaultPrice: string | null;
      description: string | null;
      category: string | null;
    },
  ) =>
    request<{ item: SavedProduct }>(`/stores/${storeId}/catalog/${productId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  removeFromCatalog: (storeId: string, productId: string) =>
    request<{ message: string }>(`/stores/${storeId}/catalog/${productId}`, {
      method: "DELETE",
    }),
};

// ─── Store Catalog ───────────────────────────────────────────────────────────

export interface SavedProduct {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  storeId: string;
  sku?: string | null;
  category?: string | null;
  description: string | null;
  defaultPrice: string | null;
}

/** Placeholder mock data keyed by storeId — replace with a real endpoint later. */
const MOCK_SAVED_PRODUCTS: Record<string, SavedProduct[]> = {
  default: [
    // { id: "sp-1",storeId:"1", name: "Nike Air Force 1", description: "White, High Top" },
    // { id: "sp-2", name: "Nike Jordan 1 Retro", description: "Red/Black, Size 43" },
    // { id: "sp-3", name: "Adidas Ultraboost 22", description: "Core Black" },
    // {
    //   id: "sp-4",
    //   name: "Samsung Galaxy Buds FE",
    //   description: "Graphite, Wireless",
    // },
    // { id: "sp-5", name: "Anker PowerCore 20000", description: "USB-C" },
    // { id: "sp-6", name: "Blue Phoenix Coffee", description: "Medium Roast, 200g" },
    // {
    //   id: "sp-7",
    //   name: "Jet Lag Ground Coffee",
    //   description: "70/30 Arabica/Robusta, 200g",
    // },
  ],
};

export const savedProductsApi = {
  /**
   * Fetches saved product names for a store.
   * Currently mocked — swap the body for a real API call when the endpoint exists:
   *   return request<{ products: SavedProduct[] }>(`/stores/${storeId}/products`);
   */
  list: (storeId: string): Promise<{ products: SavedProduct[] }> =>
    new Promise((resolve) =>
      setTimeout(() => {
        const products =
          MOCK_SAVED_PRODUCTS[storeId] ?? MOCK_SAVED_PRODUCTS["default"];
        resolve({ products });
      }, 500),
    ),
};

// ─── Returns ─────────────────────────────────────────────────────────────────

export interface SubmitReturnPayload {
  receiptToken: string;
  items: { lineItemId: string; quantity: number }[];
  reason?:
    | "defective"
    | "wrong_item"
    | "changed_mind"
    | "damaged_in_delivery"
    | "other";
  description?: string;
  photoUrls?: string[];
  returnPhoto?: {
    url: string;
    capturedAt: string;
    signature: string;
  };
  logistics?: {
    method: "home_pickup" | "drop_off" | "retailer_dropoff";
    pudoPointId?: string;
    timeSlot: string;
    phoneNumber: string;
    phoneCountry: string;
    pickupAddress?: {
      line1: string;
      line2?: string;
      city?: string;
      region?: string;
      postalCode?: string;
      landmark?: string;
      latitude?: number;
      longitude?: number;
    };
    parcel?: {
      packageCount?: number;
      description: string;
      weightKg?: number;
    };
  };
  /** Coming-soon methods. Not a booking and not `logistics.method`. */
  interests?: Array<"drop_off" | "home_pickup">;
  serviceFee?: number;
}

/** Response from GET /returns/eligibility — mirrors backend eligibility service */
export interface ReturnEligibilityResponse {
  eligible: boolean;
  reasons: string[];
  /** Present when another return for this receipt is still active. */
  activeReturn: {
    id: string;
    returnNumber: string;
  } | null;
  receipt: {
    id: string;
    receiptNumber: string;
    currency: string;
    total: string;
    purchaseDate: string;
    storeName: string;
    retailerName: string;
    retailerLogo: string | null;
    customerName: string | null;
  } | null;
  policy: {
    returnWindow: string;
    returnCondition: string;
    refundType: string;
    deadlineDate: string | null;
    daysRemaining: number | null;
  } | null;
  /** True when the API requires a live camera photo before submit. */
  photoRequired: boolean;
  items: Array<{
    id: string;
    name: string;
    detail: string | null;
    quantity: number;
    originalPrice?: string;
    unitPrice: string;
    lineTotal: string;
    discountReason?:
      | "customer_negotiation"
      | "promotion_sale"
      | "loyalty_customer"
      | "damaged_open_box"
      | "other"
      | null;
    alreadyReturned: number;
    returnable: number;
  }>;
}

export interface ReturnListRow {
  returnRequest: Record<string, unknown>;
  receipt: Record<string, unknown>;
  store: Record<string, unknown>;
  customer: Record<string, unknown> | null;
  itemCount: number;
  photoCount: number;
}

/** Authenticated GET /returns/:id — same shape as backend `getReturnById` bundle */
export interface RetailerReturnBundle {
  returnRequest: Record<string, unknown>;
  receipt: Record<string, unknown>;
  store: Record<string, unknown>;
  customer: Record<string, unknown> | null;
  retailer: Record<string, unknown>;
  items: Array<{
    returnItem: Record<string, unknown>;
    lineItem: Record<string, unknown>;
  }>;
  photos: Array<{
    id: string;
    url: string;
    sortOrder: number;
    capturedAt?: string | null;
    createdAt?: string | null;
  }>;
  payments: Record<string, unknown>[];
}

async function requestWithoutJsonBody<T>(
  path: string,
  formData: FormData,
  options: Omit<SerializableRequestOptions, "body"> = {},
): Promise<T> {
  const result = await serverRequestFormData<T>(path, formData, options);
  if (result.error) {
    throw new ApiRequestError(result.message, result.status, result.details);
  }
  return result.data;
}

export interface UploadedReturnPhoto {
  url: string;
  capturedAt: string;
  signature: string;
}

/**
 * Upload one live return photo (multipart). Call before POST /returns.
 */
export async function uploadReturnPhotoFromDataUrl(
  dataUrl: string,
  receiptToken: string,
): Promise<UploadedReturnPhoto> {
  const match = /^data:(.+?);base64,(.+)$/.exec(dataUrl);
  if (!match) {
    throw new Error("The item photo could not be read. Take it again.");
  }
  const mime = match[1] || "image/jpeg";
  const buf = Buffer.from(match[2], "base64");
  const form = new FormData();
  form.append("receiptToken", receiptToken);
  form.append("photo", new Blob([buf], { type: mime }), "item.jpg");
  return requestWithoutJsonBody<UploadedReturnPhoto>("/uploads/return-photos", form, {
    method: "POST",
  });
}

/** Multipart upload for retailer-wide brand logo (auth required). */
export async function uploadRetailerLogo(
  file: File,
): Promise<{ url: string }> {
  const form = new FormData();
  form.append("logo", file);
  return requestWithoutJsonBody<{ url: string }>("/uploads/retailer-logo", form, {
    method: "POST",
  });
}

export const returnsApi = {
  submit: (payload: SubmitReturnPayload, idempotencyKey: string) =>
    request<{
      returnRequest: { id: string; returnNumber: string; status: string };
    }>("/returns", {
      method: "POST",
      body: JSON.stringify(payload),
      headers: { "Idempotency-Key": idempotencyKey },
    }),

  getEligibility: (receiptToken: string) =>
    request<ReturnEligibilityResponse>(
      `/returns/eligibility?token=${encodeURIComponent(receiptToken)}`,
    ),

  getPublic: (returnId: string, receiptToken: string) =>
    request<{ returnRequest: PublicReturnBundle }>(
      `/returns/public/${encodeURIComponent(returnId)}?token=${encodeURIComponent(receiptToken)}`,
    ).then((d) => d.returnRequest),

  confirmPayment: (
    returnId: string,
    body: {
      paymentType: "service_fee" | "refund";
      provider: string;
      reference: string;
    },
  ) =>
    request<{ payment: unknown }>(
      `/returns/public/${encodeURIComponent(returnId)}/payment`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    ),

  list: (params?: {
    page?: number;
    limit?: number;
    status?: string;
    reason?: string;
    from?: string;
    to?: string;
    search?: string;
    /** Maps to backend `pending_review` — statuses pending or pickup_scheduled */
    pending_review?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v === undefined || v === "") return;
        if (k === "pending_review") {
          if (v === true || v === "true") qs.set("pending_review", "true");
          return;
        }
        qs.set(k, String(v));
      });
    }
    const q = qs.toString();
    return requestWithTotalCount<{ returns: ReturnListRow[] }>(
      `/returns${q ? `?${q}` : ""}`,
    ).then(({ data, totalCount }) => ({
      returns: data.returns,
      totalCount,
    }));
  },

  get: (id: string) =>
    request<{ returnRequest: RetailerReturnBundle }>(
      `/returns/${encodeURIComponent(id)}`,
    ).then((d) => d.returnRequest),

  approve: (id: string) =>
    request<{ refundAmount: number }>(
      `/returns/${encodeURIComponent(id)}/approve`,
      {
        method: "PATCH",
      },
    ),

  reject: (id: string, reason: string) =>
    request<{ message: string }>(`/returns/${encodeURIComponent(id)}/reject`, {
      method: "PATCH",
      body: JSON.stringify({ reason }),
    }),

  markReceived: (
    id: string,
    replacementItems?: Array<{
      name: string;
      quantity: number;
      unitPrice: number;
    }>,
  ) =>
    request<{
      status: string;
      receiptId: string;
      receiptNumber: string;
      qrCodeToken: string;
    }>(`/returns/${encodeURIComponent(id)}/mark-received`, {
      method: "PATCH",
      body: JSON.stringify(
        replacementItems && replacementItems.length > 0
          ? { replacementItems }
          : {},
      ),
    }),
};

// ─── Verify (Public) ─────────────────────────────────────────────────────────

export interface VerifiedReceiptItem {
  id: string;
  receiptId: string;
  name: string;
  detail: string | null;
  quantity: number;
  originalPrice?: string;
  unitPrice: string;
  lineTotal: string;
  discountReason?:
    | "customer_negotiation"
    | "promotion_sale"
    | "loyalty_customer"
    | "damaged_open_box"
    | "other"
    | null;
  role?: LineItemRole | null;
  sortOrder: number;
}

export interface GiftVerifiedReceiptItem {
  name: string;
  detail: string | null;
  quantity: number;
  sku?: string | null;
  category?: string | null;
}

/** Public gift view. Money, payment, customer, and the priced token are omitted. */
export interface GiftVerifiedReceipt {
  view: "gift";
  date: string;
  status: string;
  returnDeadline: string | null;
  receiptNumber: string;
  /** Per-location / branch name (`stores.name`). */
  storeName: string;
  storePhone?: string | null;
  /** Brand / trading name (`retailers.name`). */
  retailerName?: string | null;
  retailerLogoUrl?: string | null;
  /** Display label such as "Original Packaging". Absent when the store has no policy. */
  returnCondition?: string | null;
  items: GiftVerifiedReceiptItem[];
}

export interface VerifiedReceipt {
  view?: "original";
  /** Present when this sale also has a gift receipt. */
  giftUrl?: string | null;
  id: string;
  date: string;
  total: string;
  loyaltyDiscount?: string;
  amountPaid: string;
  balanceDue: string;
  paymentStatus: ReceiptPaymentStatus;
  currency: string;
  status: string;
  returnDeadline: string | null;
  receiptNumber: string;
  paymentMethod: string;
  /** Per-location / branch name (`stores.name`). */
  storeName: string;
  storePhone?: string | null;
  customerName?: string | null;
  /** Brand / trading name (`retailers.name`) — primary identity on receipts. */
  retailerName?: string | null;
  retailerLogoUrl?: string | null;
  items: VerifiedReceiptItem[];
  /** Append-only payment ledger (newest first). */
  payments?: ReceiptPaymentLedgerEntry[];
  loyalty?: LoyaltySnapshot | null;
  adjustment?: ReceiptAdjustmentView | null;
}

export const verifyApi = {
  getByToken: (token: string) =>
    request<{ receipt: VerifiedReceipt | GiftVerifiedReceipt }>(
      `/verify/${token}`,
    ),
};

// ─── Reports ─────────────────────────────────────────────────────────────────

export interface ReportTotals {
  totalSales: number;
  transactionCount: number;
  avgTransactionValue: number;
  unitsSold: number;
  otherCurrencyCount: number;
}

export interface ReportTopProduct {
  name: string;
  sku: string | null;
  units: number;
  sales: number;
}

export interface ReportTopCategory {
  category: string;
  units: number;
  sales: number;
}

export interface ReportReturns {
  count: number;
  value: number;
  exchanges: number;
  completed: number;
}

export interface ReportCustomers {
  unique: number;
  new: number;
  returning: number;
}

export interface ReportTimeseriesPoint {
  date: string;
  sales: number;
}

export interface ReportSummary {
  range: { from: string; to: string };
  totals: ReportTotals;
  previousPeriod: ReportTotals | null;
  topProducts: ReportTopProduct[];
  topCategories: ReportTopCategory[];
  hasUncategorized: boolean;
  returns: ReportReturns;
  customers: ReportCustomers;
  timeseries: ReportTimeseriesPoint[];
}

export const reportsApi = {
  getSummary: (params?: { from?: string; to?: string; storeId?: string }) => {
    const qs = new URLSearchParams();
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === null || value === "") continue;
        qs.set(key, value);
      }
    }
    const query = qs.toString();
    return request<ReportSummary>(`/reports/summary${query ? `?${query}` : ""}`);
  },
};

export { ApiRequestError };
