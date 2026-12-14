import { verifyApi, ApiRequestError, returnsApi } from "@/lib/api";
import ReturnRequestClient from "@/components/returns/return-request-client";
import { Package } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { mapToReceiptForReturn } from "@/lib/utils";
import { isGiftVerifiedReceipt } from "@/lib/gift-receipt";

export default async function ReturnRequestServerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const unwrappedParams = await params;
  const token = unwrappedParams.id;

  // Fetch receipt from the real backend via QR token
  let receipt;
  let giftReceiptNumber: string | null = null;
  try {
    const { receipt: verified } = await verifyApi.getByToken(token);
    if (isGiftVerifiedReceipt(verified)) {
      giftReceiptNumber = verified.receiptNumber;
    } else {
      receipt = mapToReceiptForReturn(verified, token);
    }
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) {
      receipt = null;
    } else {
      throw error;
    }
  }

  if (giftReceiptNumber) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <Package size={28} className="text-slate-400 dark:text-white/40" />
        <h1 className="mt-4 font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Returns are handled in store
        </h1>
        <p className="mt-2 max-w-sm text-sm text-slate-500 dark:text-white/50">
          Show receipt number {giftReceiptNumber} at the store. This gift link
          cannot start an online return.
        </p>
        <Link
          href={`/receipt/${token}`}
          className="mt-4 text-sm font-medium text-primary hover:underline dark:text-blue-400"
        >
          Back to gift receipt
        </Link>
      </div>
    );
  }

  if (!receipt) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <Package size={28} className="text-slate-400 dark:text-white/40" />
        <h1 className="mt-4 font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Receipt Not Found
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-white/50">
          We couldn't find this receipt.
        </p>
        <Link
          href={`/receipt/${token}`}
          className="mt-4 text-sm font-medium text-primary hover:underline dark:text-blue-400"
        >
          Back to Receipt
        </Link>
      </div>
    );
  }

  let activeReturnId: string | null = null;
  let availableByLineId: Record<string, number> | undefined;
  let photoRequired = true;
  try {
    const eligibility = await returnsApi.getEligibility(token);
    photoRequired = eligibility.photoRequired === true;
    activeReturnId = eligibility.activeReturn?.id ?? null;
    availableByLineId = Object.fromEntries(
      eligibility.items.map((item) => [item.id, item.returnable]),
    );
  } catch {
    // Ignore eligibility fetch failures; submit still enforces the lock.
  }

  if (activeReturnId) {
    redirect(
      `/return/${activeReturnId}?token=${encodeURIComponent(token)}`,
    );
  }

  return (
    <ReturnRequestClient
      receipt={receipt}
      receiptId={token}
      availableByLineId={availableByLineId}
      photoRequired={photoRequired}
    />
  );
}
