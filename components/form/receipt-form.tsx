"use client";
import { useState, useEffect, useMemo, useRef } from "react";
import {
  Plus,
  Trash2,
  Settings,
  ShoppingCart,
  RefreshCcw,
  Store as StoreIcon,
  ChevronDown,
  Sparkles,
} from "lucide-react";
import { ReceiptData, LineItem } from "@/types";
import {
  Tabs,
  TabsContent,
  TabsContents,
  TabsList,
  TabsTrigger,
} from "@/components/animated/components/animate/tabs";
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
import { CategoryCombobox } from "./category-combobox";
import { categoryOptions as mergeCategoryOptions } from "@/lib/catalog-categories";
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
  fieldErrorMessage,
  receiptErrorTarget,
} from "@/lib/receipt-field-errors";

interface ReceiptFormProps {
  data: ReceiptData;
  onChange: (data: ReceiptData) => void;
  actionState?: ActionState;
  isAuthenticated?: boolean;
  userStores: Store[];
  storesLoading: boolean;
  storesError?: boolean;
  onRetryStores?: () => void;
}

const CURRENCIES = [
  { value: "GHS", label: "Ghanaian Cedi (₵)" },
  { value: "USD", label: "US Dollar ($)" },
  { value: "EUR", label: "Euro (€)" },
  { value: "GBP", label: "British Pound (£)" },
  { value: "NGN", label: "Nigerian Naira (₦)" },
  { value: "KES", label: "Kenyan Shilling (KSh)" },
  { value: "ZAR", label: "South African Rand (R)" },
];

const RETURN_WINDOWS = [
  "No returns",
  "3 days",
  "7 days",
  "14 days",
  "30 days",
  "Custom",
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

type Tab = "general" | "items" | "returns";

export const ReceiptForm: React.FC<ReceiptFormProps> = ({
  data,
  onChange,
  actionState,
  isAuthenticated = false,
  userStores,
  storesLoading,
  storesError = false,
  onRetryStores,
}) => {
  const [activeTab, setActiveTab] = useState<Tab>("general");
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});
  const [moneyDrafts, setMoneyDrafts] = useState<Record<string, string>>({});
  const { isExiting, isOpening } = useExpandableScreen();
  const fieldErrors = actionState?.errors;
  const generateError =
    actionState && !actionState.success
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
    if (generateError) setActiveTab(generateError.tab);
  }
  
  const selectedStore = userStores.find(s => s.id === data.storeId);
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

  // Auto-select the only store when the user has exactly one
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
        customReturnWindow: policy.customWindowDays ? `${policy.customWindowDays} days` : "",
        returnCondition: mapReturnCondition(policy.returnCondition),
        refundType: mapRefundType(policy.refundType),
      })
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
    name = "New Product",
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

  return (
    <Tabs
      value={activeTab}
      onValueChange={(v) => setActiveTab(v as Tab)}
      className="flex h-full min-h-0 flex-col gap-0 text-white/80"
    >
      {/* Tabs */}
      <div className="shrink-0 border-b border-slate-200 p-4 dark:border-white/10">
        <TabsList className="w-full">
          <TabsTrigger value="general" className="gap-2">
            <Settings size={14} /> General
          </TabsTrigger>
          <TabsTrigger value="items" className="gap-2">
            <ShoppingCart size={14} /> Items
          </TabsTrigger>
          <TabsTrigger value="returns" className="gap-2">
            <RefreshCcw size={14} /> Policy
          </TabsTrigger>
        </TabsList>
      </div>

      {/* Content Area */}
      <TabsContents className="min-h-0 flex-1" animateHeight={false}>
        <TabsContent value="general" className="h-full">
          <div className="h-full min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar p-6 space-y-8">
            <section className="space-y-4">
              <h3 className="border-b border-slate-200 pb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:text-white/50">
                Store Info
              </h3>

              {isAuthenticated ? (
                <StorePickerStatus
                  storesLoading={storesLoading}
                  storesError={storesError}
                  storeCount={userStores.length}
                  onRetryStores={onRetryStores}
                  loadingLabel="Loading your stores…"
                />
              ) : null}

              {/* Store selector — authenticated users pick from their stores */}
              {isAuthenticated &&
              !storesLoading &&
              !storesError &&
              userStores.length > 0 && (
                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-white/60">
                    <StoreIcon size={12} />
                    Select Store
                  </label>
                  <div className="relative">
                    <select
                      className="w-full appearance-none rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 pr-8 text-sm text-slate-900 outline-none transition-colors focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
                      disabled={storesLoading}
                      value={
                        data.storeId &&
                        userStores.some((s) => s.id === data.storeId)
                          ? data.storeId
                          : ""
                      }
                      aria-invalid={generateError?.field === "storeId"}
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
                              customReturnWindow: policy.customWindowDays ? `${policy.customWindowDays} days` : "",
                              returnCondition: mapReturnCondition(policy.returnCondition),
                              refundType: mapRefundType(policy.refundType),
                            })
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
                      size={14}
                      className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-white/40"
                    />
                  </div>
                  {generateError?.field === "storeId" ? (
                    <p className="text-xs text-destructive">{generateError.message}</p>
                  ) : null}
                  <p className="text-[10px] text-slate-400 dark:text-white/35">
                    Or edit the fields below to override.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-slate-600 dark:text-white/60">
                    Brand / Store Name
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
                    className="w-full bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white dark:placeholder:text-white/20"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-slate-600 dark:text-white/60">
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
                    className="w-full bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white dark:placeholder:text-white/20"
                  />
                </div>
              </div>

              {isAuthenticated ? (
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-slate-600 dark:text-white/60">
                    Select customer
                  </Label>
                  <CustomerPicker
                    selectedCustomerId={data.customerId}
                    customerName={data.customerName}
                    customerPhone={data.customerPhone}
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

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-600 dark:text-white/60">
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
                  className="w-full bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white dark:placeholder:text-white/20"
                />
                {fieldErrorMessage(fieldErrors, "customerName") ||
                generateError?.field === "customerName" ? (
                  <p className="text-xs text-destructive">
                    {fieldErrorMessage(fieldErrors, "customerName") ||
                      generateError?.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-600 dark:text-white/60">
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
                  className="w-full bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white dark:placeholder:text-white/20"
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
              />

              <ReceiptDateTimeField
                value={data.date}
                onChange={(iso) => handleChange("date", iso)}
              />

              {/* <div className="space-y-1.5">
                <Label className="text-xs font-medium text-white/60">
                  Status Message
                </Label>
                <Textarea
                  value={data.orderStatus}
                  onChange={(e) => handleChange("orderStatus", e.target.value)}
                  className="h-20 w-full resize-none bg-white/5 border-white/10 text-white placeholder:text-white/20 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400"
                />
              </div> */}
            </section>
            <section className="space-y-4">
              <h3 className="border-b border-slate-200 pb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:text-white/50">
                Financials
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-slate-600 dark:text-white/60">
                    Currency
                  </Label>
                  <Select
                    value={data.currency}
                    onValueChange={(value) => handleChange("currency", value)}
                  >
                    <SelectTrigger className="w-full bg-slate-50 border-slate-200 text-slate-900 focus:ring-blue-400 focus:ring-offset-0 focus:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white">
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
                {/* <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-white/60">
                    VAT Rate (%)
                  </Label>
                  <Input
                    type="number"
                    
                    value={data.vatRate}
                    onChange={(e) =>
                      handleChange("vatRate", parseFloat(e.target.value) || 0)
                    }
                    className="w-full bg-white/5 border-white/10 text-white placeholder:text-white/20 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400"
                  />
                </div> */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-slate-600 dark:text-white/60">
                    Payment Method
                  </Label>
                  <Select
                    value={data.paymentMethod}
                    onValueChange={(value) =>
                      handleChange("paymentMethod", value)
                    }
                  >
                    <SelectTrigger className="w-full bg-slate-50 border-slate-200 text-slate-900 focus:ring-blue-400 focus:ring-offset-0 focus:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white">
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
                    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/80 p-3 dark:border-white/10 dark:bg-white/5">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-slate-600 dark:text-white/60">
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
                          className="w-full bg-white border-slate-200 text-slate-900 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white"
                        />
                      </div>
                      <div className="flex justify-between text-xs text-slate-600 dark:text-white/60">
                        <span>Balance due</span>
                        <span className="font-medium text-slate-900 dark:text-white">
                          {balanceDue.toFixed(2)} {data.currency}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-600 dark:text-white/60">
                          Payment status
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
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
                          className="text-[11px] font-medium text-blue-600 hover:underline dark:text-blue-400"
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
            </section>
          </div>
        </TabsContent>

        <TabsContent value="items" className="h-full">
          <div className="h-full min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar p-6 space-y-4">
            {/* ── Saved Products Quick-Add Shelf ─────────────────────── */}
            {isAuthenticated && data.storeId && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-white/40">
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

            <GiftReceiptToggle
              checked={data.includeGiftReceipt === true}
              onCheckedChange={(includeGiftReceipt) =>
                onChange({ ...data, includeGiftReceipt })
              }
            />

            {/* ── Header ──────────────────────────────────────────────── */}
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-white/50">
                Line Items
              </h3>
              <button
                onClick={() => addItem()}
                className="flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs text-white transition-colors hover:bg-blue-500 active:scale-95"
              >
                <Plus size={14} /> Add Item
              </button>
            </div>

            {/* ── Item Cards ─────────────────────────────────────────── */}
            <div className="space-y-4">
              {data.items.map((item) => (
                <div
                  key={item.id}
                  className={`group relative rounded-xl border border-slate-200 bg-slate-50 p-4 pr-12 transition-colors hover:border-slate-300 dark:border-white/10 dark:bg-white/4 dark:hover:border-white/15 ${!isExiting && !isOpening ? "animate-in fade-in slide-in-from-bottom-2" : ""}`}
                >
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label="Remove item"
                    className="absolute top-1 right-1 flex size-11 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/10 dark:text-white/45 dark:hover:text-red-300"
                  >
                    <Trash2 size={16} />
                  </button>
                  <div className="grid grid-cols-1 gap-3">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) =>
                        handleItemChange(item.id, "name", e.target.value)
                      }
                      className="w-full border-b border-slate-200 bg-transparent pb-1 text-sm font-medium text-slate-900 outline-none placeholder-slate-400 focus:border-blue-400 dark:border-white/10 dark:text-white dark:placeholder-white/30"
                      placeholder="Product Name"
                    />
                    <input
                      type="text"
                      value={item.detail}
                      onChange={(e) =>
                        handleItemChange(item.id, "detail", e.target.value)
                      }
                      className="w-full border-b border-slate-200 bg-transparent pb-1 text-xs text-slate-500 outline-none placeholder-slate-400 focus:border-blue-400 dark:border-white/10 dark:text-white/60 dark:placeholder-white/25"
                      placeholder="Details (e.g. 200g, Medium Roast)"
                    />
                    <div>
                      <label className="text-[10px] uppercase text-slate-400 dark:text-white/45">
                        Category
                      </label>
                      <CategoryCombobox
                        value={item.category ?? null}
                        categories={categoryOptions}
                        onChange={(next) =>
                          handleItemChange(item.id, "category", next)
                        }
                        className="mt-1 h-8 rounded-lg border-slate-200 bg-white text-slate-900 shadow-none focus-visible:border-blue-400 focus-visible:ring-blue-400/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
                      />
                    </div>
                    <div className="mt-1 grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-[10px] uppercase text-slate-400 dark:text-white/45">
                          Qty
                        </label>
                        <input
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
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm text-slate-900 outline-none transition-colors focus:border-blue-400 dark:border-white/10 dark:bg-white/5 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] uppercase text-slate-400 dark:text-white/45">
                          Original Price ({data.currency})
                        </label>
                        <input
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
                                handleItemChange(
                                  item.id,
                                  "originalPrice",
                                  value,
                                ),
                            )
                          }
                          onBlur={() =>
                            handleMoneyBlur(
                              `originalPrice:${item.id}`,
                              (value) =>
                                handleItemChange(
                                  item.id,
                                  "originalPrice",
                                  value,
                                ),
                            )
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm text-slate-900 outline-none transition-colors focus:border-blue-400 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-white/5 dark:text-white"
                        />
                      </div>
                    </div>

                    {!item.discountEnabled ? (
                      <button
                        type="button"
                        onClick={() => enableDiscount(item.id)}
                        className="mt-1 text-left text-[11px] font-medium text-blue-600 hover:text-blue-500 dark:text-blue-400 dark:hover:text-blue-300"
                      >
                        Apply Discounted Price
                      </button>
                    ) : (
                      <div className="mt-2 space-y-3 rounded-lg border border-blue-200/80 bg-blue-50/60 p-3 dark:border-blue-500/20 dark:bg-blue-500/10">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                            Discounted Price
                          </span>
                          <button
                            type="button"
                            onClick={() => disableDiscount(item.id)}
                            className="text-[11px] font-medium text-slate-500 hover:text-slate-700 dark:text-white/50 dark:hover:text-white/80"
                          >
                            Remove
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[10px] uppercase text-slate-500 dark:text-white/45">
                              Sale Price ({data.currency})
                            </label>
                            <input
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
                              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm text-slate-900 outline-none transition-colors focus:border-blue-400 dark:border-white/10 dark:bg-white/5 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] uppercase text-slate-500 dark:text-white/45">
                              Discount Reason
                            </label>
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
                              <SelectTrigger className="h-8 w-full bg-white border-slate-200 text-slate-900 focus:ring-blue-400 focus:ring-offset-0 dark:bg-white/5 dark:border-white/10 dark:text-white">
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
            </div>

            {data.items.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center text-slate-400 dark:border-white/10 dark:text-white/45">
                <p className="text-sm">
                  {isAuthenticated && data.storeId
                    ? "Pick a saved product above or add an item manually"
                    : "No items added yet"}
                </p>
              </div>
            )}
            {generateError?.tab === "items" ? (
              <p className="text-xs text-destructive">{generateError.message}</p>
            ) : null}
          </div>
        </TabsContent>

        <TabsContent value="returns" className="h-full">
          <div className="h-full min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar p-6 space-y-8">
            <section className="space-y-4">
              <h3 className="border-b border-slate-200 pb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:text-white/50">
                Return & Refund Policy
              </h3>

              {isPolicyDisabled && (
                <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-700 flex gap-3 items-start dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400">
                  <StoreIcon size={16} className="shrink-0 mt-0.5" />
                  <p className="leading-snug text-xs">
                    Store return policy applied automatically.{" "}
                    <Link href={`/dashboard/stores/${data.storeId}`} className="font-semibold underline hover:text-blue-800 dark:hover:text-blue-300">
                      Modify defaults in your Store settings
                    </Link>.
                  </p>
                </div>
              )}

              {/* Return Window */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-600 dark:text-white/60">
                  Return Window
                </Label>
                <Select
                  disabled={isPolicyDisabled}
                  value={data.returnWindow}
                  onValueChange={(value) => handleChange("returnWindow", value)}
                >
                  <SelectTrigger className="w-full bg-slate-50 border-slate-200 text-slate-900 focus:ring-blue-400 focus:ring-offset-0 focus:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white">
                    <SelectValue placeholder="Select return window" />
                  </SelectTrigger>
                  <SelectContent>
                    {RETURN_WINDOWS.map((w) => (
                      <SelectItem key={w} value={w}>
                        {w}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Custom Window Input - conditionally rendered */}
              {data.returnWindow === "Custom" && (
                <div
                  className={
                    !isExiting && !isOpening
                      ? "animate-in slide-in-from-top-2 fade-in space-y-1.5"
                      : "space-y-1.5"
                  }
                >
                  <Label className="text-xs font-medium text-slate-600 dark:text-white/60">
                    Specify Custom Duration
                  </Label>
                  <Input
                    disabled={isPolicyDisabled}
                    type="text"
                    value={data.customReturnWindow}
                    onChange={(e) =>
                      handleChange("customReturnWindow", e.target.value)
                    }
                    placeholder="e.g. 45 days, 3 months..."
                    className="w-full bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white dark:placeholder:text-white/20"
                  />
                </div>
              )}

              {/* Return Condition */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-600 dark:text-white/60">
                  Return Condition
                </Label>
                <Select
                  disabled={isPolicyDisabled}
                  value={data.returnCondition}
                  onValueChange={(value) =>
                    handleChange("returnCondition", value)
                  }
                >
                  <SelectTrigger className="w-full bg-slate-50 border-slate-200 text-slate-900 focus:ring-blue-400 focus:ring-offset-0 focus:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white">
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

              {/* Refund Type */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-600 dark:text-white/60">
                  Refund Type
                </Label>
                <Select
                  disabled={isPolicyDisabled}
                  value={data.refundType}
                  onValueChange={(value) => handleChange("refundType", value)}
                >
                  <SelectTrigger className="w-full bg-slate-50 border-slate-200 text-slate-900 focus:ring-blue-400 focus:ring-offset-0 focus:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white">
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

              {/* Extra Details */}
              {/* <div className="space-y-1.5">
                <Label className="text-xs font-medium text-white/60">
                  QR Code URL (Returns Page)
                </Label>
                <Input
                  type="text"
                  value={data.qrUrl}
                  onChange={(e) => handleChange("qrUrl", e.target.value)}
                  className="w-full bg-white/5 border-white/10 text-white placeholder:text-white/20 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400"
                />
                <p className="text-[10px] text-white/45">
                  The QR code on the receipt will link to this URL.
                </p>
              </div> */}

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-600 dark:text-white/60">
                  Marketing / Additional Note
                </Label>
                <Textarea
                  value={data.marketingText}
                  onChange={(e) =>
                    handleChange("marketingText", e.target.value)
                  }
                  className="h-16 w-full resize-none bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-blue-400 focus-visible:ring-offset-0 focus-visible:border-blue-400 dark:bg-white/5 dark:border-white/10 dark:text-white dark:placeholder:text-white/20"
                  placeholder="Optional extra text..."
                />
              </div>
            </section>
          </div>
        </TabsContent>
      </TabsContents>
    </Tabs>
  );
};
