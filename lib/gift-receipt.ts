import { differenceInCalendarDays } from "date-fns";
import type { GiftVerifiedReceipt, VerifiedReceipt } from "@/lib/api";
import { formatReturnDeadline } from "@/lib/receipt-display-labels";
import { INITIAL_RECEIPT_DATA, type ReceiptData } from "@/types";

const GIFT_CONDITION_LABELS: Record<string, string> = {
  unused: "Unused",
  "original packaging": "Original Packaging",
  original_packaging: "Original Packaging",
  "any condition": "Any Condition",
  any_condition: "Any Condition",
  "defective only": "Defective Only",
  defective_only: "Defective Only",
};

export type GiftReceiptPolicyNote = {
  summary: string;
  condition: string | null;
};

/** Short in-store note for a gift receipt. Omits refund type and online-return wording. */
export function giftReceiptPolicyNote(input: {
  receiptNumber: string;
  returnWindow: string;
  returnDeadline?: string | null;
  returnCondition?: string | null;
}): GiftReceiptPolicyNote {
  const condition = giftConditionLine(input.returnCondition);
  if (input.returnWindow.trim() === "No returns") {
    return {
      summary:
        "This store does not accept returns or exchanges on this purchase.",
      condition: null,
    };
  }

  const closesOn = formatReturnDeadline(input.returnDeadline);
  const summary = closesOn
    ? `Returns and exchanges are handled in store with receipt number ${input.receiptNumber}. The window closes on ${closesOn}.`
    : `Returns and exchanges are handled in store with receipt number ${input.receiptNumber}.`;

  return { summary, condition };
}

function giftConditionLine(raw: string | null | undefined): string | null {
  const key = raw?.trim().toLowerCase() ?? "";
  const label = GIFT_CONDITION_LABELS[key];
  if (!label) return null;
  return `Condition: ${label}.`;
}

export function isGiftVerifiedReceipt(
  receipt: VerifiedReceipt | GiftVerifiedReceipt,
): receipt is GiftVerifiedReceipt {
  return receipt.view === "gift";
}

/**
 * ReceiptData for a gift PDF. Prices stay zero because the gift renderer
 * hides money; the source payload does not include them.
 */
export function giftVerifiedToReceiptData(
  receipt: GiftVerifiedReceipt,
  shareUrl: string,
): ReceiptData {
  let returnWindow = "No returns";
  if (receipt.returnDeadline && receipt.status !== "voided") {
    const windowDays = differenceInCalendarDays(
      new Date(receipt.returnDeadline),
      new Date(receipt.date),
    );
    if (windowDays > 0) {
      returnWindow = `${windowDays} days`;
    }
  }

  return {
    ...INITIAL_RECEIPT_DATA,
    storeName: receipt.retailerName?.trim() || receipt.storeName,
    storeLocation: receipt.storeName,
    storePhone: receipt.storePhone?.trim() ?? "",
    receiptNumber: receipt.receiptNumber,
    date: receipt.date,
    items: receipt.items.map((item, index) => ({
      id: `gift-item-${index}`,
      name: item.name,
      sku: item.sku ?? null,
      category: item.category ?? null,
      detail: item.detail ?? "",
      quantity: item.quantity,
      price: 0,
      originalPrice: 0,
    })),
    customerName: "",
    customerPhone: "",
    logoUrl: receipt.retailerLogoUrl?.trim() ?? "",
    qrUrl: shareUrl,
    includeGiftReceipt: true,
    giftUrl: shareUrl,
    returnWindow,
    returnDeadline: receipt.returnDeadline,
    returnCondition: receipt.returnCondition?.trim() || "See store policy",
    refundType: "See store policy",
    status: receipt.status,
    marketingText: "",
    paymentMethod: "",
    amountPaid: 0,
    currency: "GHS",
  };
}
