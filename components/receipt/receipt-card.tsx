import type { ReactNode } from "react";
import { format } from "date-fns";
import { Calendar, RotateCcw, ShieldCheck } from "lucide-react";
import { BrandLogoImage } from "@/components/receipt/brand-logo-image";
import { formatCurrency } from "@/lib/currency";
import {
  getLineItemDiscountTotals,
  isLineItemDiscounted,
} from "@/lib/discount";
import { giftReceiptPolicyNote } from "@/lib/gift-receipt";
import { formatPaymentLedgerDetails } from "@/lib/payment-ledger-display";
import {
  formatLoyaltyPoints,
  formatNextReward,
  type ReceiptCardItem,
  type ReceiptCardModel,
} from "@/lib/receipt-card-model";
import {
  formatPaymentMethodLabel,
  formatReceiptPaymentStatusLabel,
  formatReturnDeadline,
} from "@/lib/receipt-display-labels";
import { RECEIPT_LOGO_SLOT_PX } from "@/lib/receipt-logo-display";
import type { ReceiptPriceVariant } from "@/lib/receipt-price-variant";
import { shouldShowPaymentHistory } from "@/lib/receipt-payment";
import { cn } from "@/lib/utils";

export type ReceiptCardProps = {
  model: ReceiptCardModel;
  /** Optional footer slot (e.g. QR on PNG/preview). Live page omits this. */
  footerSlot?: ReactNode;
  className?: string;
  /** Gift receipts reuse this layout with prices, payment, and loyalty hidden. */
  variant?: ReceiptPriceVariant;
  /** Draft preview with no items: hide the payment status pill. */
  hidePaymentStatus?: boolean;
};

function ReceiptLineList({
  items,
  currency,
  hidePrices = false,
}: {
  items: ReceiptCardItem[];
  currency: string;
  hidePrices?: boolean;
}) {
  return (
    <>
      {items.map((item, idx) => {
        const originalPrice = item.originalPrice ?? item.price;
        const discounted = isLineItemDiscounted(originalPrice, item.price);
        const {
          originalUnit,
          saleUnit,
          savedUnit,
          originalTotal,
          paidTotal,
          savedTotal,
        } = getLineItemDiscountTotals(
          originalPrice,
          item.price,
          item.quantity,
        );

        return (
          <div key={item.id} className="flex items-start py-1 text-sm">
            <span className="w-6 shrink-0 pt-0.5 font-medium text-slate-400">
              {idx + 1}.
            </span>
            <div className="flex-1 space-y-1">
              <div className="flex items-start justify-between gap-4">
                <span className="pr-4 font-bold leading-snug text-slate-900">
                  {item.name}
                </span>
                {hidePrices ? null : (
                  <span className="whitespace-nowrap font-bold text-slate-900">
                    {formatCurrency(item.price * item.quantity, currency)}
                  </span>
                )}
              </div>
              {item.detail ? (
                <p className="mt-2 text-xs leading-relaxed text-slate-500">
                  {item.detail}
                </p>
              ) : null}
              {hidePrices ? (
                <p className="mt-2 text-xs font-medium text-slate-400">
                  Qty {item.quantity}
                </p>
              ) : discounted ? (
                <div className="mt-2 space-y-2 text-xs text-slate-500">
                  <div>
                    <div className="flex justify-between gap-3">
                      <span>Original Price</span>
                      <span className="whitespace-nowrap">
                        {formatCurrency(originalTotal, currency)}
                      </span>
                    </div>
                    <p className="mt-0.5 font-medium text-slate-400">
                      {item.quantity} × {formatCurrency(originalUnit, currency)}
                    </p>
                  </div>
                  <div>
                    <div className="flex justify-between gap-3">
                      <span>You Paid</span>
                      <span className="whitespace-nowrap">
                        {formatCurrency(paidTotal, currency)}
                      </span>
                    </div>
                    <p className="mt-0.5 font-medium text-slate-400">
                      {item.quantity} × {formatCurrency(saleUnit, currency)}
                    </p>
                  </div>
                  <div>
                    <div className="flex justify-between gap-3 text-emerald-600">
                      <span>You Saved</span>
                      <span className="whitespace-nowrap">
                        {formatCurrency(savedTotal, currency)}
                      </span>
                    </div>
                    <p className="mt-0.5 font-medium text-emerald-600/70">
                      {item.quantity} × {formatCurrency(savedUnit, currency)}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs font-medium text-slate-400">
                  {item.quantity} × {formatCurrency(item.price, currency)}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}

function sectionTitle(label: string) {
  return (
    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
      {label}
    </p>
  );
}

/**
 * Shared torn-receipt card used by the public receipt page and the builder
 * preview (PNG capture). PDF recreates this layout in react-pdf separately.
 */
export function ReceiptCard({
  model,
  footerSlot,
  className,
  variant = "priced",
  hidePaymentStatus = false,
}: ReceiptCardProps) {
  const isGift = variant === "gift";
  const subtotal = model.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );
  const loyaltyDiscount = model.loyaltyDiscount ?? 0;
  const total = Math.max(0, subtotal - loyaltyDiscount);
  const hasPolicy = model.returnWindow !== "No returns";
  const returnDeadlineLabel = formatReturnDeadline(model.returnDeadline);
  const giftPolicy = isGift ? giftReceiptPolicyNote(model) : null;
  const hasBrandName = Boolean(model.retailerName.trim());
  const brandName = hasBrandName ? model.retailerName.trim() : "Store name";
  const receiptNumberLabel = model.receiptNumber.trim()
    ? `Receipt No. ${model.receiptNumber}`
    : "Assigned when issued";
  const location = model.storeLocation?.trim();
  const showLocation = !!location && location !== brandName;
  const paymentStatus = model.paymentStatus;
  const showPaymentHistory = shouldShowPaymentHistory({
    paymentStatus,
    payments: model.payments,
  });

  return (
    <div className={className}>
      {/* Header */}
      <div
        className="relative rounded-t-3xl bg-white px-8 pb-6 pt-10 text-slate-900 shadow-xl shadow-slate-200/40 ring-1 ring-slate-100"
        style={{
          background:
            "radial-gradient(circle at bottom left, transparent 12px, #ffffff 12.5px) top left / 51% 100% no-repeat, radial-gradient(circle at bottom right, transparent 12px, #ffffff 12.5px) top right / 51% 100% no-repeat",
        }}
      >
        <div className="mb-8 flex items-start justify-between">
          <div>
            <BrandLogoImage
              url={model.retailerLogoUrl}
              alt={`${brandName} logo`}
              className="mb-3 rounded-md object-contain ring-1 ring-slate-200"
              style={{
                width: RECEIPT_LOGO_SLOT_PX,
                height: RECEIPT_LOGO_SLOT_PX,
              }}
            />
            <h1
              className={cn(
                "text-2xl font-bold tracking-tight",
                hasBrandName ? "text-slate-900" : "text-slate-400",
              )}
            >
              {brandName}
            </h1>
            {showLocation ? (
              <p className="mt-1 text-sm text-slate-500">{location}</p>
            ) : null}
            <div className="mt-2 flex flex-col gap-2">
              <div className="inline-flex items-center gap-2">
                <ShieldCheck size={14} className="text-emerald-600" />
                <span className="text-xs font-semibold text-emerald-700">
                  Verified by SafeReceipts
                </span>
              </div>
            </div>
            {model.storePhone ? (
              <p className="mt-3 text-sm text-slate-500">{model.storePhone}</p>
            ) : null}
          </div>

          <div className="text-right leading-tight">
            <p className="text-sm font-medium text-slate-500">
              {receiptNumberLabel}
            </p>
            <p className="mt-2 text-sm text-slate-400">
              {format(new Date(model.purchasedAt), "MMM d, yyyy")}
            </p>
            <p className="text-sm text-slate-400">
              {format(new Date(model.purchasedAt), "h:mm a")}
            </p>
          </div>
        </div>

        <div className="mb-4 text-center">
          {model.statusLabel ? (
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-700">
              {model.statusLabel}
            </p>
          ) : null}
          {!isGift && model.adjustment ? (
            <p className="mb-2 text-xs text-slate-500">
              Original receipt {model.adjustment.originalReceiptNumber}
            </p>
          ) : null}

          {isGift ? (
            <p className="mb-5 text-xs font-bold uppercase tracking-wide text-slate-700">
              Gift receipt
            </p>
          ) : hidePaymentStatus ? null : (
            <div className="mb-5 flex justify-center">
              <div
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-5 py-2",
                  paymentStatus === "paid_in_full" && "bg-emerald-100",
                  paymentStatus === "partially_paid" && "bg-amber-100",
                  paymentStatus === "unpaid" && "bg-rose-100",
                )}
              >
                <div
                  className={cn(
                    "h-2.5 w-2.5 rounded-full",
                    paymentStatus === "paid_in_full" && "bg-emerald-500",
                    paymentStatus === "partially_paid" && "bg-amber-500",
                    paymentStatus === "unpaid" && "bg-rose-500",
                  )}
                />
                <span
                  className={cn(
                    "text-sm font-bold uppercase tracking-wide",
                    paymentStatus === "paid_in_full" && "text-emerald-700",
                    paymentStatus === "partially_paid" && "text-amber-800",
                    paymentStatus === "unpaid" && "text-rose-700",
                  )}
                >
                  {formatReceiptPaymentStatusLabel(paymentStatus)}
                </span>
              </div>
            </div>
          )}

          <h2 className="text-lg font-bold text-slate-900">
            {isGift
              ? "Enjoy your gift!"
              : `Thank you for your purchase${model.customerName ? `, ${model.customerName}` : ""}!`}
          </h2>
        </div>

        <div className="absolute bottom-0 left-3 right-3 border-b-2 border-dashed border-slate-200/80" />
      </div>

      {/* Body */}
      <div
        className="relative rounded-b-3xl bg-white px-8 pb-10 pt-8 text-slate-900 shadow-xl shadow-slate-200/40 ring-1 ring-slate-100"
        style={{
          background:
            "radial-gradient(circle at top left, transparent 12px, #ffffff 12.5px) bottom left / 51% 100% no-repeat, radial-gradient(circle at top right, transparent 12px, #ffffff 12.5px) bottom right / 51% 100% no-repeat",
        }}
      >
        <div className="mb-10 space-y-8">
          {!isGift && model.adjustment ? (
            <>
              {model.adjustment.returned.length > 0 ? (
                <div className="space-y-2">
                  {sectionTitle("Returned")}
                  <ul className="space-y-2">
                    {model.adjustment.returned.map((item) => (
                      <li
                        key={`${item.name}-${item.quantity}`}
                        className="flex items-start justify-between gap-4 text-sm"
                      >
                        <span className="font-bold text-slate-900">
                          {item.name}
                          <span className="ml-1 font-medium text-slate-400">
                            × {item.quantity}
                          </span>
                        </span>
                        <span className="whitespace-nowrap font-bold text-slate-900">
                          {formatCurrency(item.amount, model.currency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {model.items.some((item) => item.role !== "replacement") ? (
                <div className="space-y-2">
                  {sectionTitle("Remaining")}
                  <ReceiptLineList
                    items={model.items.filter((item) => item.role !== "replacement")}
                    currency={model.currency}
                  />
                </div>
              ) : null}
              {model.items.some((item) => item.role === "replacement") ? (
                <div className="space-y-2">
                  {sectionTitle("Replacement")}
                  <ReceiptLineList
                    items={model.items.filter((item) => item.role === "replacement")}
                    currency={model.currency}
                  />
                </div>
              ) : null}
            </>
          ) : (
            <ReceiptLineList
              items={model.items}
              currency={model.currency}
              hidePrices={isGift}
            />
          )}
        </div>

        {isGift ? null : (
        <div className="mb-8 space-y-3 rounded-3xl bg-slate-50 px-6 py-6 ring-1 ring-slate-100/80">
          {loyaltyDiscount > 0 ? (
            <>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Subtotal</span>
                <span className="font-semibold text-slate-700">
                  {formatCurrency(subtotal, model.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Loyalty discount</span>
                <span className="font-semibold text-emerald-700">
                  −{formatCurrency(loyaltyDiscount, model.currency)}
                </span>
              </div>
            </>
          ) : null}
          {model.adjustment && model.adjustment.refundAmount > 0 ? (
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500">Refund</span>
              <span className="font-semibold text-slate-700">
                {formatCurrency(model.adjustment.refundAmount, model.currency)}
              </span>
            </div>
          ) : null}
          {model.adjustment && model.adjustment.additionalPayment > 0 ? (
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500">Additional payment</span>
              <span className="font-semibold text-slate-700">
                {formatCurrency(
                  model.adjustment.additionalPayment,
                  model.currency,
                )}
              </span>
            </div>
          ) : null}
          <div className="flex items-baseline justify-between">
            <span className="text-base font-bold text-slate-600">
              {model.adjustment ? "Final total" : "Total"}
            </span>
            <span className="text-2xl font-bold tracking-tight text-slate-900">
              {formatCurrency(total, model.currency)}
            </span>
          </div>
          {paymentStatus !== "paid_in_full" ? (
            <>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Amount paid</span>
                <span className="font-semibold text-slate-700">
                  {formatCurrency(model.amountPaid, model.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Balance due</span>
                <span className="font-semibold text-amber-700">
                  {formatCurrency(model.balanceDue, model.currency)}
                </span>
              </div>
            </>
          ) : null}
          <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-sm">
            <span className="text-slate-500">Payment method</span>
            <span className="font-semibold text-slate-700">
              {formatPaymentMethodLabel(model.paymentMethod)}
            </span>
          </div>
        </div>
        )}

        {!isGift && model.loyalty ? (
          <div className="mb-8 space-y-3 rounded-3xl bg-slate-50 px-6 py-6 ring-1 ring-slate-100/80">
            {(model.loyalty.pointsRedeemed ?? 0) > 0 ? (
              <>
                <p className="text-base font-bold tracking-tight text-slate-900">
                  You redeemed {formatLoyaltyPoints(model.loyalty.pointsRedeemed)}
                </p>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Discount applied</span>
                  <span className="font-semibold text-emerald-700">
                    {formatCurrency(
                      Number(model.loyalty.discountApplied ?? 0),
                      model.currency,
                    )}
                  </span>
                </div>
              </>
            ) : null}
            <p className="text-base font-bold tracking-tight text-slate-900">
              You earned {formatLoyaltyPoints(model.loyalty.pointsEarned)}
            </p>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500">Current Balance</span>
              <span className="font-semibold text-slate-700">
                {formatLoyaltyPoints(model.loyalty.pointsBalance)}
              </span>
            </div>
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Next Reward
              </div>
              <p className="text-sm font-semibold text-slate-800">
                {formatNextReward(
                  model.loyalty.rewardThreshold,
                  model.loyalty.rewardAmount,
                )}
              </p>
            </div>
            <p className="text-sm font-medium text-slate-600">
              {model.loyalty.pointsToGo === 0
                ? "Reward reached"
                : `${model.loyalty.pointsToGo} ${model.loyalty.pointsToGo === 1 ? "point" : "points"} to go`}
            </p>
          </div>
        ) : null}

        {!isGift && showPaymentHistory ? (
          <div className="mb-8 space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Payment history
            </div>
            <div className="space-y-2">
              {model.payments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex justify-between gap-3 rounded-xl border border-slate-100 bg-white px-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900">
                      {formatCurrency(payment.amount, model.currency)}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {formatPaymentLedgerDetails(payment)}
                    </div>
                  </div>
                  <div className="shrink-0 text-right text-xs text-slate-400">
                    <div>
                      {format(new Date(payment.createdAt), "MMM d, yyyy")}
                    </div>
                    <div>
                      {format(new Date(payment.createdAt), "h:mm a")}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-slate-500">
              Every payment toward this receipt is recorded here so you can see
              a complete history of what has been received.
            </p>
          </div>
        ) : null}

        {giftPolicy ? (
          <div className="mb-6 space-y-2 text-sm leading-snug text-slate-600">
            <p>{giftPolicy.summary}</p>
            {giftPolicy.condition ? (
              <p className="font-medium text-slate-900">{giftPolicy.condition}</p>
            ) : null}
          </div>
        ) : null}

        {!isGift && hasPolicy ? (
          <div className="mb-6 rounded-2xl border border-blue-100 bg-blue-50/50 p-4">
            <div className="mb-2 flex items-center gap-2 text-blue-700">
              <RotateCcw size={16} strokeWidth={2.5} />
              <span className="text-xs font-bold uppercase tracking-wider">
                Return Policy
              </span>
            </div>
            <div className="space-y-1 text-sm leading-snug">
              <p className="text-slate-700">
                You can request a return within{" "}
                <span className="font-semibold">
                  {model.returnWindow || "7 days"}
                </span>{" "}
                of purchase.
              </p>

              {returnDeadlineLabel ? (
                <>
                  <p className="mt-4 text-sm text-slate-500">
                    Return window closes on:
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <Calendar size={16} className="shrink-0 text-slate-400" />
                    <span className="font-semibold text-slate-900">
                      {returnDeadlineLabel}
                    </span>
                  </div>
                </>
              ) : null}

              {model.returnCondition !== "See store policy" ? (
                <p>
                  <span className="font-medium text-slate-500">Condition:</span>{" "}
                  <span className="font-semibold text-slate-900">
                    {model.returnCondition}
                  </span>
                </p>
              ) : null}
              {model.refundType !== "See store policy" ? (
                <p>
                  <span className="font-medium text-slate-500">Refund:</span>{" "}
                  <span className="font-semibold text-slate-900">
                    {model.refundType}
                  </span>
                </p>
              ) : null}
              {model.marketingText?.trim() ? (
                <p className="mt-2 border-t border-blue-100/80 pt-2 text-[10px] italic text-slate-500">
                  &ldquo;{model.marketingText.trim()}&rdquo;
                </p>
              ) : null}
            </div>
          </div>
        ) : !isGift && model.marketingText?.trim() ? (
          <div className="mb-6">
            <p className="text-sm font-semibold leading-snug text-slate-800">
              {model.marketingText.trim()}
            </p>
          </div>
        ) : null}

        {footerSlot ? (
          <div className="mb-6 flex items-start justify-end">{footerSlot}</div>
        ) : null}

        <div className="mt-10 border-t border-slate-100 pt-6">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-xs font-bold tracking-wide text-slate-500">
                GETSAFERECEIPTS.COM
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Securely verified and stored
              </p>
            </div>
            <p className="text-xs font-bold tracking-wide text-slate-400">
              AUTHENTIC RECORD
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
