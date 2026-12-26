import type { ReceiptData } from "@/types";

export type ReceiptDraftStep = "general" | "items" | "policy" | "preview";

export function validateReceiptDraftStep(
  data: ReceiptData,
  step: ReceiptDraftStep,
  options: {
    isAuthenticated: boolean;
    storesLoaded: boolean;
    storeCount: number;
    storesError: boolean;
  },
): string | null {
  switch (step) {
    case "general":
      return validateGeneralStep(data, options);
    case "items":
      return validateItemsStep(data);
    case "policy":
      return null;
    case "preview":
      return (
        validateGeneralStep(data, options) ?? validateItemsStep(data)
      );
    default: {
      const _exhaustive: never = step;
      return _exhaustive;
    }
  }
}

function validateGeneralStep(
  data: ReceiptData,
  options: {
    isAuthenticated: boolean;
    storesLoaded: boolean;
    storeCount: number;
    storesError: boolean;
  },
): string | null {
  if (options.isAuthenticated && options.storesError) {
    return "Could not load stores. Retry before continuing.";
  }
  if (
    options.isAuthenticated &&
    options.storesLoaded &&
    options.storeCount > 0 &&
    !data.storeId.trim()
  ) {
    return "Select a store before continuing.";
  }
  if (!data.customerName.trim()) {
    return "Customer name is required";
  }
  if (data.customerPhone.trim().length < 7) {
    return "Customer phone is required";
  }
  return null;
}

function validateItemsStep(data: ReceiptData): string | null {
  if (data.items.length === 0) {
    return "At least one item is required";
  }
  for (const item of data.items) {
    if (!item.name.trim()) {
      return "Item name is required";
    }
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      return "Quantity must be at least 1";
    }
  }
  return null;
}
