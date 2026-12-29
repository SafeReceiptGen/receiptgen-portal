export type ReceiptFormTab = "general" | "items" | "returns";

export type ReceiptFieldError = {
  field: string;
  message: string;
  tab: ReceiptFormTab;
};

const ITEM_FIELDS = new Set(["items", "name", "quantity", "price"]);
const POLICY_FIELDS = new Set([
  "returnWindow",
  "customReturnWindow",
  "returnCondition",
  "refundType",
]);

export function receiptErrorTarget(actionState: {
  message?: string;
  errors?: Record<string, string[] | undefined>;
}): ReceiptFieldError | null {
  const fromFields = firstReceiptFieldError(actionState.errors);
  if (fromFields) return fromFields;

  const message = actionState.message?.trim();
  if (!message) return null;
  if (/store/i.test(message)) {
    return { field: "storeId", message, tab: "general" };
  }
  if (/customer name/i.test(message)) {
    return { field: "customerName", message, tab: "general" };
  }
  if (/phone/i.test(message)) {
    return { field: "customerPhone", message, tab: "general" };
  }
  if (/item|quantity/i.test(message)) {
    return { field: "items", message, tab: "items" };
  }
  return { field: "form", message, tab: "general" };
}

export function firstReceiptFieldError(
  errors?: Record<string, string[] | undefined>,
): ReceiptFieldError | null {
  if (!errors) return null;

  for (const [field, messages] of Object.entries(errors)) {
    const message = messages?.find((value) => Boolean(value?.trim()));
    if (!message) continue;
    return {
      field,
      message,
      tab: tabForField(field),
    };
  }

  return null;
}

export function fieldErrorMessage(
  errors: Record<string, string[] | undefined> | undefined,
  field: string,
): string | undefined {
  return errors?.[field]?.find((value) => Boolean(value?.trim()));
}

function tabForField(field: string): ReceiptFormTab {
  if (ITEM_FIELDS.has(field) || field.startsWith("items")) return "items";
  if (POLICY_FIELDS.has(field)) return "returns";
  return "general";
}

export function mobileStepForTab(tab: ReceiptFormTab): number {
  switch (tab) {
    case "general":
      return 0;
    case "items":
      return 1;
    case "returns":
      return 2;
    default: {
      const _exhaustive: never = tab;
      return _exhaustive;
    }
  }
}
