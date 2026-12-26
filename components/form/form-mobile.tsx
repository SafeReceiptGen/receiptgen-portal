import React, { RefObject, useState, useEffect, useMemo, useRef } from "react";
import {
  ChevronRight,
  ChevronLeft,
  Plus,
  Trash2,
  ReceiptCent,
  Loader2,
  Save,
  Store as StoreIcon,
  ChevronDown,
  Sparkles,
} from "lucide-react";
import { ReceiptData, LineItem } from "@/types";
import { ReceiptPreview } from "./receipt-preview";
import { useExpandableScreen } from "@/components/ui/expandable-screen";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { ReceiptDateTimeField } from "./receipt-datetime-field";
import { ActionState } from "./actions";
import Link from "next/link";
import { Store } from "@/lib/api";
import { PAYMENT_METHOD_OPTIONS } from "@/lib/payment-methods";
import { CatalogProductPicker } from "./catalog-product-picker";
import { GiftReceiptToggle } from "./gift-receipt-toggle";
import type { ReceiptPriceVariant } from "@/lib/receipt-price-variant";
import { CategoryCombobox } from "./category-combobox";
import { categoryOptions as mergeCategoryOptions } from "@/lib/catalog-categories";
import { returnWindowEnum } from "@/types/enums";
import { trackCtaClick } from "@/lib/analytics";
import { DISCOUNT_REASONS, type DiscountReason } from "@/lib/discount";
import {
  balanceDueFrom,
  deriveReceiptPaymentStatus,
  roundMoney,
} from "@/lib/receipt-payment";
import { formatReceiptPaymentStatusLabel } from "@/lib/receipt-display-labels";
import { CustomerPicker } from "./customer-picker";
import { RedeemRewardControl } from "./redeem-reward-control";
import { draftPayableTotal } from "@/lib/loyalty-redeem";
import { StorePickerStatus } from "./store-picker-status";
import {
  validateReceiptDraftStep,
  type ReceiptDraftStep,
} from "@/lib/receipt-draft-validation";
import {
  fieldErrorMessage,
  mobileStepForTab,
  receiptErrorTarget,
} from "@/lib/receipt-field-errors";

interface MobileWizardProps {
  data: ReceiptData;
  ref: RefObject<HTMLDivElement | null>;
  onChange: (data: ReceiptData) => void;
  formAction: (payload: FormData) => void;
  pending: boolean;
  generateLocked: boolean;
  onGenerateStart: () => void;
  actionState: ActionState;
  isAuthenticated: boolean;
  onGuestSave: () => void;
  guestSaved: boolean;
  userStores: Store[];
  storesLoading: boolean;
  previewVariant: ReceiptPriceVariant;
  onPreviewVariantChange: (variant: ReceiptPriceVariant) => void;
  storesError?: boolean;
  onRetryStores?: () => void;
}

const STEPS = [
  { id: "general", title: "General Info" },
  { id: "items", title: "Add Items" },
  { id: "policy", title: "Policy" },
  { id: "preview", title: "Preview" },
];

const CURRENCIES = [
  { value: "USD", label: "US Dollar ($)" },
  { value: "EUR", label: "Euro (€)" },
  { value: "GBP", label: "British Pound (£)" },
  { value: "GHS", label: "Ghanaian Cedi (₵)" },
  { value: "NGN", label: "Nigerian Naira (₦)" },
  { value: "KES", label: "Kenyan Shilling (KSh)" },
  { value: "ZAR", label: "South African Rand (R)" },
];

const RETURN_CONDITIONS = [
  "Unused",
  "Original Packaging",
  "Any Condition",
  "Defective Only",
];

const REFUND_TYPES = [
  "Full Refund",
  "Partial Refund",
  "Store Credit",
  "Exchange Only",
];

export const MobileWizard: React.FC<MobileWizardProps> = ({
  ref,
  data,
  onChange,
  formAction,
  pending,
  generateLocked,
  onGenerateStart,
  actionState,
  isAuthenticated,
  onGuestSave,
  guestSaved,
  userStores,
  storesLoading,
  previewVariant,
  onPreviewVariantChange,
  storesError = false,
  onRetryStores,
}) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [stepError, setStepError] = useState<string | null>(null);
  const fieldErrors = actionState.errors;
  const generateError =
    !actionState.success && actionState.message
      ? receiptErrorTarget(actionState)
      : null;
  const generateErrorKey = generateError
    ? `${generateError.tab}:${generateError.message}`
    : null;
  const [handledGenerateErrorKey, setHandledGenerateErrorKey] = useState<
    string | null
  >(null);
  if (generateErrorKey !== handledGenerateErrorKey) {
    setHandledGenerateErrorKey(generateErrorKey);
    if (generateError) {
      setCurrentStep(mobileStepForTab(generateError.tab));
      setStepError(generateError.message);
    }
  }
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});
  const [moneyDrafts, setMoneyDrafts] = useState<Record<string, string>>({});
  const { isExiting, isOpening } = useExpandableScreen();

  const selectedStore = userStores.find((s) => s.id === data.storeId);
  const savedProducts = selectedStore?.storeCatalog || [];
  const productsLoading = storesLoading;
  const categoryOptions = useMemo(
    () =>
      mergeCategoryOptions([
        ...savedProducts.map((product) => product.category),
        ...data.items.map((item) => item.category),
      ]),
    [savedProducts, data.items],
  );

  const dataRef = useRef(data);
  dataRef.current = data;
  const isPolicyDisabled = !!data.storeId;

  useEffect(() => {
    if (
      !isAuthenticated ||
      storesLoading ||
      storesError ||
      userStores.length !== 1
    )
      return;
    if (dataRef.current.storeId) return;
    const s = userStores[0];
    const policy = s.returnPolicy;

    const mapReturnWindow = (val: any) => ({"0": "No returns", none: "No returns", "1": "3 days", "3_days": "3 days", "2": "7 days", "7_days": "7 days", "3": "14 days", "14_days": "14 days", "4": "30 days", "30_days": "30 days", "5": "Custom", custom: "Custom"})[String(val)] || "30 days";
    const mapReturnCondition = (val: any) => ({"0": "Unused", unused: "Unused", "1": "Original Packaging", original_packaging: "Original Packaging", "2": "Any Condition", any_condition: "Any Condition", "3": "Defective Only", defective_only: "Defective Only"})[String(val)] || "Original Packaging";
    const mapRefundType = (val: any) => ({"0": "Full Refund", full_refund: "Full Refund", "1": "Partial Refund", partial_refund: "Partial Refund", "2": "Store Credit", store_credit: "Store Credit", "3": "Exchange Only", exchange_only: "Exchange Only"})[String(val)] || "Store Credit";

    // Keep storeName as the retailer brand (hydrated in form-screen).
    // Location name (s.name) must not overwrite the receipt header identity.
    onChange({
      ...dataRef.current,
      storeId: s.id,
      storeLocation: s.name,
      storePhone: s.phone ?? "",
      ...(policy && {
        returnWindow: mapReturnWindow(policy.returnWindow),
        customReturnWindow: policy.customWindowDays
          ? `${policy.customWindowDays} days`
          : "",
        returnCondition: mapReturnCondition(policy.returnCondition),
        refundType: mapRefundType(policy.refundType),
      }),
    });
  }, [isAuthenticated, storesLoading, storesError, userStores, onChange]);

  const handleChange = (field: keyof ReceiptData, value: any) => {
    onChange({ ...data, [field]: value });
  };

  const handleItemChange = (id: string, field: keyof LineItem, value: any) => {
    const newItems = data.items.map((item) => {
      if (item.id !== id) return item;
      if (field === "quantity") {
        const qty = Number(value);
        return {
          ...item,
          quantity: Number.isFinite(qty) ? Math.max(1, Math.trunc(qty)) : 1,
        };
      }
      if (field === "originalPrice") {
        const originalPrice = Number(value) || 0;
        if (item.discountEnabled) {
          return { ...item, originalPrice };
        }
        return { ...item, originalPrice, price: originalPrice };
      }
      if (field === "price" && item.discountEnabled) {
        const originalPrice = item.originalPrice ?? item.price;
        const sale = Number(value);
        const saleCents = Math.round(sale * 100);
        const originalCents = Math.round(originalPrice * 100);
        // Empty/invalid sale falls back to original (no false discount).
        // saleCents === 0 is allowed (100% discount / free item).
        if (
          !Number.isFinite(sale) ||
          saleCents < 0 ||
          saleCents > originalCents
        ) {
          return { ...item, price: originalPrice };
        }
        return { ...item, price: sale };
      }
      return { ...item, [field]: value };
    });
    handleChange("items", newItems);
  };

  const enableDiscount = (id: string) => {
    const newItems = data.items.map((item) => {
      if (item.id !== id) return item;
      const originalPrice = item.originalPrice ?? item.price;
      return {
        ...item,
        discountEnabled: true,
        originalPrice,
        price: originalPrice,
        discountReason: null,
      };
    });
    handleChange("items", newItems);
  };

  const disableDiscount = (id: string) => {
    const newItems = data.items.map((item) => {
      if (item.id !== id) return item;
      const originalPrice = item.originalPrice ?? item.price;
      return {
        ...item,
        discountEnabled: false,
        originalPrice,
        price: originalPrice,
        discountReason: null,
      };
    });
    handleChange("items", newItems);
  };

  const addItem = (
    name = "New Item",
    detail = "",
    price = 0,
    priceFixed = false,
    extras?: { sku?: string | null; category?: string | null },
  ) => {
    const newItem: LineItem = {
      id: Math.random().toString(36).substr(2, 9),
      name,
      detail,
      sku: extras?.sku ?? null,
      category: extras?.category ?? null,
      quantity: 1,
      price,
      originalPrice: price,
      discountEnabled: false,
      discountReason: null,
      priceFixed,
    };
    handleChange("items", [...data.items, newItem]);
  };

  const removeItem = (id: string) => {
    setQtyDrafts((prev) => {
      if (prev[id] === undefined) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setMoneyDrafts((prev) => {
      const originalKey = `originalPrice:${id}`;
      const priceKey = `price:${id}`;
      if (prev[originalKey] === undefined && prev[priceKey] === undefined) {
        return prev;
      }
      const next = { ...prev };
      delete next[originalKey];
      delete next[priceKey];
      return next;
    });
    handleChange(
      "items",
      data.items.filter((item) => item.id !== id),
    );
  };

  const handleQtyChange = (id: string, raw: string) => {
    if (raw === "") {
      setQtyDrafts((prev) => ({ ...prev, [id]: "" }));
      return;
    }
    const parsed = parseInt(raw, 10);
    if (!Number.isFinite(parsed)) return;
    setQtyDrafts((prev) => {
      if (prev[id] === undefined) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    handleItemChange(id, "quantity", parsed);
  };

  const handleQtyBlur = (id: string) => {
    if (qtyDrafts[id] === undefined) return;
    handleItemChange(id, "quantity", 1);
    setQtyDrafts((prev) => {
      if (prev[id] === undefined) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleMoneyChange = (
    key: string,
    raw: string,
    commit: (value: number) => void,
    emptyFallback?: number,
  ) => {
    if (raw === "") {
      setMoneyDrafts((prev) => ({ ...prev, [key]: "" }));
      if (emptyFallback !== undefined) {
        commit(emptyFallback);
      }
      return;
    }
    const parsed = parseFloat(raw);
    if (!Number.isFinite(parsed)) return;
    setMoneyDrafts((prev) => {
      if (prev[key] === undefined) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    commit(parsed);
  };

  const handleMoneyBlur = (
    key: string,
    commit: (value: number) => void,
    emptyFallback = 0,
  ) => {
    if (moneyDrafts[key] === undefined) return;
    commit(emptyFallback);
    setMoneyDrafts((prev) => {
      if (prev[key] === undefined) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const moneyInputValue = (key: string, committed: number) =>
    moneyDrafts[key] !== undefined ? moneyDrafts[key] : committed;

  const storesLoaded = !storesLoading && !storesError;
  const draftValidationOptions = {
    isAuthenticated,
    storesLoaded,
    storeCount: userStores.length,
    storesError,
  };

  const validateStep = (step: ReceiptDraftStep) =>
    validateReceiptDraftStep(data, step, draftValidationOptions);

  const nextStep = () => {
    const stepId = STEPS[currentStep]?.id as ReceiptDraftStep | undefined;
    if (!stepId) return;
    const error = validateStep(stepId);
    if (error) {
      setStepError(error);
      return;
    }
    setStepError(null);
    if (currentStep < STEPS.length - 1) setCurrentStep((c) => c + 1);
  };

  const prevStep = () => {
    setStepError(null);
    if (currentStep > 0) setCurrentStep((c) => c - 1);
  };

  const guardPreviewSubmit = (event?: { preventDefault: () => void }) => {
    const error = validateStep("preview");
    if (error) {
      event?.preventDefault();
      setStepError(error);
      return false;
    }
    setStepError(null);
    return true;
  };

  return (
    <div className="flex w-full md:hidden flex-col h-full min-h-0 overflow-hidden">
      {/* Step Progress Header */}
      <div className="shrink-0 border-b border-slate-200 bg-white/80 px-6 pt-6 pb-3 pr-16 backdrop-blur dark:border-white/10 dark:bg-[#061124]/80">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
            SafeReceipts
          </h1>
          <span className="text-xs font-mono text-slate-500 dark:text-white/50">
            Step {currentStep + 1}/{STEPS.length}
          </span>
        </div>
        <div className="flex gap-1 h-1">
          {STEPS.map((step, idx) => (
            <div
              key={step.id}
              className={`h-full rounded-full flex-1 transition-all duration-150 motion-reduce:transition-none ${idx <= currentStep ? "bg-blue-500" : "bg-slate-200 dark:bg-white/10"}`}
            />
          ))}
        </div>
        <div className="mt-4 flex justify-between items-center">
          <h2 className="text-xl font-bold text-slate-900 tracking-tight animate-in fade-in duration-150 motion-reduce:animate-none dark:text-white">
            {STEPS[currentStep].title}
          </h2>
        </div>
      </div>

      {/* Step Content */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-6">
        {currentStep === 0 && (
          <div
            className={`space-y-6 ${!isExiting && !isOpening ? "animate-in fade-in duration-150 motion-reduce:animate-none" : ""}`}
          >
            {/* Store picker — authenticated users */}
            {isAuthenticated && (
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5 text-sm text-slate-600 dark:text-white/70">
                  <StoreIcon size={13} />
                  Your Store
                </Label>
                {storesLoading || storesError || userStores.length === 0 ? (
                  <StorePickerStatus
                    storesLoading={storesLoading}
                    storesError={storesError}
                    storeCount={userStores.length}
                    onRetryStores={onRetryStores}
                    loadingLabel="Loading stores…"
                  />
                ) : userStores.length > 0 ? (
                  <div className="relative">
                    <select
                      className="w-full appearance-none rounded-xl bg-slate-50 border border-slate-200 px-4 py-3.5 pr-10 text-base text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20 dark:bg-white/5 dark:border-white/10 dark:text-white"
                      value={
                        data.storeId &&
                        userStores.some((s) => s.id === data.storeId)
                          ? data.storeId
                          : ""
                      }
                      onChange={(e) => {
                        const selected = userStores.find(
                          (s) => s.id === e.target.value,
                        );
                        if (selected) {
                          const policy = selected.returnPolicy;

                          const mapReturnWindow = (val: any) => ({"0": "No returns", none: "No returns", "1": "3 days", "3_days": "3 days", "2": "7 days", "7_days": "7 days", "3": "14 days", "14_days": "14 days", "4": "30 days", "30_days": "30 days", "5": "Custom", custom: "Custom"})[String(val)] || "30 days";
                          const mapReturnCondition = (val: any) => ({"0": "Unused", unused: "Unused", "1": "Original Packaging", original_packaging: "Original Packaging", "2": "Any Condition", any_condition: "Any Condition", "3": "Defective Only", defective_only: "Defective Only"})[String(val)] || "Original Packaging";
                          const mapRefundType = (val: any) => ({"0": "Full Refund", full_refund: "Full Refund", "1": "Partial Refund", partial_refund: "Partial Refund", "2": "Store Credit", store_credit: "Store Credit", "3": "Exchange Only", exchange_only: "Exchange Only"})[String(val)] || "Store Credit";

                          onChange({
                            ...data,
                            storeId: selected.id,
                            // Preserve brand in storeName; selector binds location + policy.
                            storeLocation: selected.name,
                            storePhone: selected.phone ?? "",
                            ...(policy && {
                              returnWindow: mapReturnWindow(policy.returnWindow),
                              customReturnWindow: policy.customWindowDays
                                ? `${policy.customWindowDays} days`
                                : "",
                              returnCondition: mapReturnCondition(policy.returnCondition),
                              refundType: mapRefundType(policy.refundType),
                            }),
                          });
                        }
                      }}
                    >
                      <option value="" disabled>
                        Pick a store…
                      </option>
                      {userStores.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={16}
                      className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-white/40"
                    />
                  </div>
                ) : null}
                {generateError?.field === "storeId" ? (
                  <p className="text-xs text-destructive">{generateError.message}</p>
                ) : null}
              </div>
            )}

            <div className="space-y-2">
              <Label className="text-sm text-slate-600 dark:text-white/70">
              Store Name
              </Label>
              <Input
                type="text"
                value={data.storeName}
                onChange={(e) =>
                  onChange({
                    ...data,
                    storeName: e.target.value,
                  })
                }
                className="w-full rounded-xl bg-slate-50 border-slate-200 p-4 text-lg text-slate-900 placeholder:text-slate-400 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white dark:placeholder:text-white/35"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm text-slate-600 dark:text-white/70">
                Store Phone
              </Label>
              <Input
                type="text"
                value={data.storePhone}
                onChange={(e) =>
                  onChange({
                    ...data,
                    storePhone: e.target.value,
                  })
                }
                className="w-full rounded-xl bg-slate-50 border-slate-200 p-4 text-lg text-slate-900 placeholder:text-slate-400 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white dark:placeholder:text-white/35"
              />
            </div>
            {isAuthenticated ? (
              <div className="space-y-2">
                <Label className="text-sm text-slate-600 dark:text-white/70">
                  Select customer
                </Label>
                <CustomerPicker
                  selectedCustomerId={data.customerId}
                  customerName={data.customerName}
                  customerPhone={data.customerPhone}
                  className="rounded-xl px-4 py-4 text-lg"
                  onSelect={(customer) =>
                    onChange({
                      ...data,
                      customerId: customer.id,
                      customerName: customer.name?.trim() ?? "",
                      customerPhone: customer.phone?.trim() ?? "",
                    })
                  }
                  onClear={() =>
                    onChange({
                      ...data,
                      customerId: undefined,
                      customerName: "",
                      customerPhone: "",
                    })
                  }
                />
              </div>
            ) : null}
            <div className="space-y-2">
              <Label className="text-sm text-slate-600 dark:text-white/70">
                Customer Name <span className="text-destructive">*</span>
              </Label>
              <Input
                type="text"
                value={data.customerName || ""}
                onChange={(e) => handleChange("customerName", e.target.value)}
                placeholder="e.g. Emma Doe"
                aria-invalid={Boolean(
                  fieldErrorMessage(fieldErrors, "customerName") ||
                    generateError?.field === "customerName",
                )}
                className="w-full rounded-xl bg-slate-50 border-slate-200 p-4 text-lg text-slate-900 placeholder:text-slate-400 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white dark:placeholder:text-white/35"
              />
              {fieldErrorMessage(fieldErrors, "customerName") ||
              generateError?.field === "customerName" ? (
                <p className="text-xs text-destructive">
                  {fieldErrorMessage(fieldErrors, "customerName") ||
                    generateError?.message}
                </p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label className="text-sm text-slate-600 dark:text-white/70">
                Customer Phone <span className="text-destructive">*</span>
              </Label>
              <Input
                type="tel"
                value={data.customerPhone || ""}
                onChange={(e) =>
                  handleChange("customerPhone", e.target.value)
                }
                placeholder="e.g. +233 24 444 4444"
                aria-invalid={Boolean(
                  fieldErrorMessage(fieldErrors, "customerPhone") ||
                    generateError?.field === "customerPhone",
                )}
                className="w-full rounded-xl bg-slate-50 border-slate-200 p-4 text-lg text-slate-900 placeholder:text-slate-400 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white dark:placeholder:text-white/35"
              />
              {fieldErrorMessage(fieldErrors, "customerPhone") ||
              generateError?.field === "customerPhone" ? (
                <p className="text-xs text-destructive">
                  {fieldErrorMessage(fieldErrors, "customerPhone") ||
                    generateError?.message}
                </p>
              ) : null}
            </div>
            <RedeemRewardControl
              data={data}
              onChange={onChange}
              isAuthenticated={isAuthenticated}
              compact
            />
            <ReceiptDateTimeField
              value={data.date}
              onChange={(iso) => handleChange("date", iso)}
              variant="mobile"
            />
            <div className="space-y-2">
              <Label className="text-sm text-slate-600 dark:text-white/70">
                Currency
              </Label>
              <Select
                value={data.currency}
                onValueChange={(value) => handleChange("currency", value)}
              >
                <SelectTrigger className="w-full rounded-xl bg-slate-50 border-slate-200 p-4 text-lg text-slate-900 h-auto focus:ring-blue-400 focus:ring-offset-0 focus:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white">
                  <SelectValue placeholder="Select currency" />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm text-slate-600 dark:text-white/70">
                Payment Method
              </Label>
              <Select
                value={data.paymentMethod}
                onValueChange={(value) => handleChange("paymentMethod", value)}
              >
                <SelectTrigger className="w-full rounded-xl bg-slate-50 border-slate-200 p-4 text-lg text-slate-900 h-auto focus:ring-blue-400 focus:ring-offset-0 focus:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white">
                  <SelectValue placeholder="Select payment method" />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHOD_OPTIONS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {(() => {
              const payable = draftPayableTotal(data);
              const amountPaid = roundMoney(data.amountPaid);
              const balanceDue = balanceDueFrom(payable, amountPaid);
              const paymentStatus = deriveReceiptPaymentStatus(
                payable,
                amountPaid,
              );
              return (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/5">
                  <div className="space-y-2">
                    <Label className="text-sm text-slate-600 dark:text-white/70">
                      Amount Paid
                    </Label>
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      max={payable}
                      value={moneyInputValue(
                        "amountPaid",
                        Number.isFinite(amountPaid) ? amountPaid : 0,
                      )}
                      onChange={(e) =>
                        handleMoneyChange(
                          "amountPaid",
                          e.target.value,
                          (value) =>
                            onChange({
                              ...data,
                              amountPaid: Math.max(0, value),
                              amountPaidTouched: true,
                            }),
                        )
                      }
                      onBlur={() =>
                        handleMoneyBlur("amountPaid", (value) =>
                          onChange({
                            ...data,
                            amountPaid: Math.max(0, value),
                            amountPaidTouched: true,
                          }),
                        )
                      }
                      className="w-full rounded-xl bg-white border-slate-200 p-4 text-lg text-slate-900 h-auto focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white"
                    />
                  </div>
                  <div className="flex justify-between text-sm text-slate-600 dark:text-white/60">
                    <span>Balance due</span>
                    <span className="font-medium text-slate-900 dark:text-white">
                      {balanceDue.toFixed(2)} {data.currency}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-600 dark:text-white/60">
                      Payment status
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-xs font-semibold uppercase tracking-wide",
                        data.items.length === 0
                          ? "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-white/50"
                          : paymentStatus === "paid_in_full" &&
                              "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
                        data.items.length > 0 &&
                          paymentStatus === "partially_paid" &&
                          "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
                        data.items.length > 0 &&
                          paymentStatus === "unpaid" &&
                          "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
                      )}
                    >
                      {data.items.length === 0
                        ? "Add items to calculate"
                        : formatReceiptPaymentStatusLabel(paymentStatus)}
                    </span>
                  </div>
                  {data.amountPaidTouched ? (
                    <button
                      type="button"
                      className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
                      onClick={() =>
                        onChange({
                          ...data,
                          amountPaid: payable,
                          amountPaidTouched: false,
                        })
                      }
                    >
                      Reset to paid in full
                    </button>
                  ) : null}
                </div>
              );
            })()}
          </div>
        )}

        {currentStep === 1 && (
          <div
            className={`space-y-5 ${!isExiting && !isOpening ? "animate-in fade-in duration-150 motion-reduce:animate-none" : ""}`}
          >
            <GiftReceiptToggle
              checked={data.includeGiftReceipt === true}
              onCheckedChange={(includeGiftReceipt) =>
                onChange({ ...data, includeGiftReceipt })
              }
            />

            {/* ── Saved Products Strip ───────────────────────────────── */}
            {isAuthenticated && data.storeId && (
              <div className="space-y-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-white/40">
                    Saved Products
                  </span>
                </div>

                <CatalogProductPicker
                  products={savedProducts}
                  currency={data.currency}
                  isLoading={productsLoading}
                  onSelect={(p) =>
                    addItem(
                      p.name,
                      p.description ?? "",
                      p.defaultPrice ? parseFloat(p.defaultPrice) : 0,
                      !!p.defaultPrice,
                      { sku: p.sku, category: p.category },
                    )
                  }
                />

                <div className="border-b border-slate-100 dark:border-white/8" />
              </div>
            )}

            {data.items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center dark:border-white/10">
                <p className="text-base font-semibold text-slate-900 dark:text-white">
                  Add the first item
                </p>
                <p className="mt-1 text-sm text-slate-500 dark:text-white/50">
                  Add at least one product before continuing.
                </p>
              </div>
            ) : null}
            {generateError?.tab === "items" ? (
              <p className="text-xs text-destructive">{generateError.message}</p>
            ) : null}

            {/* ── Added Items ────────────────────────────────────────── */}
            {data.items.map((item) => (
              <div
                key={item.id}
                className="relative rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/4"
              >
                <button
                  onClick={() => removeItem(item.id)}
                  className="absolute top-2 right-2 rounded-md p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:text-white/45 dark:hover:bg-red-500/10 dark:hover:text-red-300"
                >
                  <Trash2 size={15} />
                </button>
                <div className="space-y-3">
                  <Input
                    type="text"
                    placeholder="Item Name"
                    value={item.name}
                    onChange={(e) =>
                      handleItemChange(item.id, "name", e.target.value)
                    }
                    className="w-full border-b border-slate-200 bg-transparent pb-2 text-lg font-medium text-slate-900 placeholder:text-slate-400 focus-visible:border-blue-400 border-0 rounded-none px-0 focus-visible:ring-0 dark:border-white/10 dark:text-white dark:placeholder:text-white/30"
                  />
                  <Input
                    type="text"
                    placeholder="Details (e.g. 200g, Medium Roast)"
                    value={item.detail}
                    onChange={(e) =>
                      handleItemChange(item.id, "detail", e.target.value)
                    }
                    className="w-full border-b border-slate-200 bg-transparent pb-2 text-sm text-slate-600 placeholder:text-slate-400 focus-visible:border-blue-400 border-0 rounded-none px-0 focus-visible:ring-0 dark:border-white/10 dark:text-white/60 dark:placeholder:text-white/25"
                  />
                  <div>
                    <Label className="text-xs text-slate-400 uppercase dark:text-white/50">
                      Category
                    </Label>
                    <CategoryCombobox
                      value={item.category ?? null}
                      categories={categoryOptions}
                      onChange={(next) =>
                        handleItemChange(item.id, "category", next)
                      }
                      className="mt-1 rounded-lg border-slate-200 bg-slate-50 text-slate-900 shadow-none focus-visible:border-blue-400 focus-visible:ring-blue-400/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
                    />
                  </div>
                  <div className="flex gap-4">
                    <div className="flex-1">
                      <Label className="text-xs text-slate-400 uppercase dark:text-white/50">
                        Qty
                      </Label>
                      <Input
                        type="number"
                        min={1}
                        step={1}
                        inputMode="numeric"
                        value={
                          qtyDrafts[item.id] !== undefined
                            ? qtyDrafts[item.id]
                            : item.quantity
                        }
                        onChange={(e) =>
                          handleQtyChange(item.id, e.target.value)
                        }
                        onBlur={() => handleQtyBlur(item.id)}
                        className="mt-1 w-full rounded-lg bg-slate-50 border-slate-200 p-2 text-center text-slate-900 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white"
                      />
                    </div>
                    <div className="flex-2">
                      <Label className="text-xs text-slate-400 uppercase dark:text-white/50">
                        Original Price
                      </Label>
                      <Input
                        type="number"
                        value={moneyInputValue(
                          `originalPrice:${item.id}`,
                          item.originalPrice ?? item.price,
                        )}
                        disabled={item.priceFixed || item.discountEnabled}
                        onChange={(e) =>
                          handleMoneyChange(
                            `originalPrice:${item.id}`,
                            e.target.value,
                            (value) =>
                              handleItemChange(item.id, "originalPrice", value),
                          )
                        }
                        onBlur={() =>
                          handleMoneyBlur(
                            `originalPrice:${item.id}`,
                            (value) =>
                              handleItemChange(item.id, "originalPrice", value),
                          )
                        }
                        className="mt-1 w-full rounded-lg bg-slate-50 border-slate-200 p-2 text-slate-900 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white/5 dark:border-white/10 dark:text-white"
                      />
                    </div>
                  </div>

                  {!item.discountEnabled ? (
                    <button
                      type="button"
                      onClick={() => enableDiscount(item.id)}
                      className="text-left text-xs font-medium text-blue-600 hover:text-blue-500 dark:text-blue-400 dark:hover:text-blue-300"
                    >
                      Apply Discounted Price
                    </button>
                  ) : (
                    <div className="space-y-3 rounded-xl border border-blue-200/80 bg-blue-50/60 p-3 dark:border-blue-500/20 dark:bg-blue-500/10">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                          Discounted Price
                        </span>
                        <button
                          type="button"
                          onClick={() => disableDiscount(item.id)}
                          className="text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-white/50 dark:hover:text-white/80"
                        >
                          Remove
                        </button>
                      </div>
                      <div className="space-y-3">
                        <div>
                          <Label className="text-xs text-slate-500 uppercase dark:text-white/50">
                            Sale Price
                          </Label>
                          <Input
                            type="number"
                            min={0}
                            step="0.01"
                            value={moneyInputValue(
                              `price:${item.id}`,
                              item.price,
                            )}
                            onChange={(e) =>
                              handleMoneyChange(
                                `price:${item.id}`,
                                e.target.value,
                                (value) =>
                                  handleItemChange(item.id, "price", value),
                                item.originalPrice ?? item.price,
                              )
                            }
                            onBlur={() =>
                              handleMoneyBlur(
                                `price:${item.id}`,
                                (value) =>
                                  handleItemChange(item.id, "price", value),
                                item.originalPrice ?? item.price,
                              )
                            }
                            className="mt-1 w-full rounded-lg bg-white border-slate-200 p-2 text-slate-900 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white"
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-slate-500 uppercase dark:text-white/50">
                            Discount Reason
                          </Label>
                          <Select
                            value={item.discountReason ?? undefined}
                            onValueChange={(value) =>
                              handleItemChange(
                                item.id,
                                "discountReason",
                                value as DiscountReason,
                              )
                            }
                          >
                            <SelectTrigger className="mt-1 w-full rounded-lg bg-white border-slate-200 text-slate-900 focus:ring-blue-400 focus:ring-offset-0 dark:bg-white/5 dark:border-white/10 dark:text-white">
                              <SelectValue placeholder="Select reason" />
                            </SelectTrigger>
                            <SelectContent>
                              {DISCOUNT_REASONS.map((reason) => (
                                <SelectItem
                                  key={reason.value}
                                  value={reason.value}
                                >
                                  {reason.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}

            <button
              onClick={() => addItem()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 py-4 text-slate-600 transition-colors hover:bg-slate-50 active:scale-95 dark:border-white/15 dark:text-white/70 dark:hover:bg-white/4"
            >
              <Plus size={20} />{" "}
              {data.items.length === 0 ? "Add Item" : "Add another item"}
            </button>
          </div>
        )}

        {currentStep === 2 && (
          <div
            className={`space-y-6 ${!isExiting && !isOpening ? "animate-in fade-in duration-150 motion-reduce:animate-none" : ""}`}
          >
            {isPolicyDisabled && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-700 flex gap-3 items-start dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400">
                <StoreIcon size={16} className="shrink-0 mt-0.5" />
                <p className="leading-snug text-xs">
                  Store return policy applied automatically.{" "}
                  <Link href={`/dashboard/stores/${data.storeId}`} className="font-semibold underline hover:text-blue-800 dark:hover:text-blue-300">
                    Modify defaults in your Store settings
                  </Link>.
                </p>
              </div>
            )}
            <div className="space-y-2">
              <Label className="text-sm text-slate-600 dark:text-white/70">
                Return Window
              </Label>
              <Select
                disabled={isPolicyDisabled}
                value={data.returnWindow}
                onValueChange={(value) => handleChange("returnWindow", value)}
              >
                <SelectTrigger className="w-full rounded-xl bg-slate-50 border-slate-200 p-4 text-slate-900 h-auto focus:ring-blue-400 focus:ring-offset-0 focus:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white">
                  <SelectValue placeholder="Select return window" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="No returns">No returns</SelectItem>
                  <SelectItem value="3 days">3 days</SelectItem>
                  <SelectItem value="7 days">7 days</SelectItem>
                  <SelectItem value="14 days">14 days</SelectItem>
                  <SelectItem value="30 days">30 days</SelectItem>
                  <SelectItem value="Custom">Custom</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {data.returnWindow === "Custom" && (
              <Input
                disabled={isPolicyDisabled}
                type="text"
                placeholder="e.g. 45 days"
                value={data.customReturnWindow}
                onChange={(e) =>
                  handleChange("customReturnWindow", e.target.value)
                }
                className="w-full rounded-xl bg-slate-50 border-slate-200 p-4 text-slate-900 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white"
              />
            )}

            <div className="space-y-2">
              <Label className="text-sm text-slate-600 dark:text-white/70">
                Return Condition
              </Label>
              <Select
                disabled={isPolicyDisabled}
                value={data.returnCondition}
                onValueChange={(value) =>
                  handleChange("returnCondition", value)
                }
              >
                <SelectTrigger className="w-full rounded-xl bg-slate-50 border-slate-200 p-4 text-slate-900 h-auto focus:ring-blue-400 focus:ring-offset-0 focus:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white">
                  <SelectValue placeholder="Select return condition" />
                </SelectTrigger>
                <SelectContent>
                  {RETURN_CONDITIONS.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-sm text-slate-600 dark:text-white/70">
                Refund Type
              </Label>
              <Select
                disabled={isPolicyDisabled}
                value={data.refundType}
                onValueChange={(value) => handleChange("refundType", value)}
              >
                <SelectTrigger className="w-full rounded-xl bg-slate-50 border-slate-200 p-4 text-slate-900 h-auto focus:ring-blue-400 focus:ring-offset-0 focus:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white">
                  <SelectValue placeholder="Select refund type" />
                </SelectTrigger>
                <SelectContent>
                  {REFUND_TYPES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-sm text-slate-600 dark:text-white/70">
                Marketing / Additional Note
              </Label>
              <Textarea
                value={data.marketingText}
                onChange={(e) => handleChange("marketingText", e.target.value)}
                className="h-24 w-full resize-none rounded-xl bg-slate-50 border-slate-200 p-4 text-slate-900 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white"
              />
            </div>
          </div>
        )}

        {currentStep === 3 && (
          <div className="h-full -mx-6 -mt-6">
            <ReceiptPreview
              data={data}
              ref={ref}
              variant={previewVariant}
              onVariantChange={onPreviewVariantChange}
              draft
              isAuthenticated={isAuthenticated}
              showQr={
                isAuthenticated &&
                !!(data.qrCodeToken?.trim() || data.qrUrl?.trim())
              }
            />
          </div>
        )}
      </div>

      {/* Navigation Footer */}
      <div className="shrink-0 border-t border-slate-200 bg-white/90 p-4 backdrop-blur dark:border-white/10 dark:bg-[#061124]/90">
        {/* Error message */}
        {stepError ? (
          <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400">
            {stepError}
          </div>
        ) : actionState.message && !actionState.success ? (
          <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400">
            {actionState.message}
          </div>
        ) : null}
        <div className="flex gap-3">
          {currentStep > 0 && (
            <button
              type="button"
              onClick={prevStep}
              aria-label="Back"
              className="flex size-11 min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 px-4 py-4 font-semibold text-slate-600 transition-transform duration-150 active:scale-[0.97] motion-reduce:active:scale-100 dark:border-white/10 dark:bg-white/5 dark:text-white/70"
            >
              <ChevronLeft />
            </button>
          )}
          {currentStep < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={nextStep}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-linear-to-b from-blue-500 to-blue-700 py-4 text-lg font-bold text-white shadow-lg shadow-blue-500/20 ring-1 ring-white/10 transition-transform duration-150 active:scale-[0.97] motion-reduce:active:scale-100 dark:shadow-blue-900/20"
            >
              Next Step <ChevronRight size={20} />
            </button>
          ) : isAuthenticated ? (
            <form
              action={formAction}
              className="flex-1"
              onSubmit={(event) => {
                if (!guardPreviewSubmit(event)) return;
                onGenerateStart();
                trackCtaClick("generate_receipt");
              }}
            >
              <button
                type="submit"
                disabled={pending || generateLocked}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-4 text-lg font-bold text-white shadow-lg ring-1 ring-black/5 transition-transform duration-150 active:scale-[0.97] motion-reduce:active:scale-100 disabled:opacity-60 disabled:cursor-not-allowed dark:bg-white dark:text-[#071427]"
              >
                {pending || generateLocked ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    Generating…
                  </>
                ) : (
                  <>
                    <ReceiptCent size={20} /> Generate Receipt
                  </>
                )}
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (!guardPreviewSubmit()) return;
                trackCtaClick("save_download");
                onGuestSave();
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 py-4 text-lg font-bold text-slate-700 ring-1 ring-slate-200 transition-transform duration-150 active:scale-[0.97] motion-reduce:active:scale-100 dark:border-white/10 dark:bg-white/5 dark:text-white/80"
            >
              {guestSaved ? (
                <>
                  <Save size={20} className="text-green-500" /> Saved!
                </>
              ) : (
                <>
                  <Save size={20} /> Save & Download
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
