import React, { useMemo } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ReceiptData } from "@/types";
import { ReceiptCard } from "@/components/receipt/receipt-card";
import { receiptDataToCardModel } from "@/lib/receipt-card-model";
import { rewritePortalUrl } from "@/lib/portal-public-url";
import { usePortalPublicOrigin } from "@/lib/use-portal-public-origin";
import type { ReceiptPriceVariant } from "@/lib/receipt-price-variant";

interface ReceiptPreviewProps {
  data: ReceiptData;
  ref: React.Ref<HTMLDivElement>;
  /** Only show QR when the user is authenticated and a real qrUrl exists from the server */
  showQr?: boolean;
  variant?: ReceiptPriceVariant;
  onVariantChange?: (variant: ReceiptPriceVariant) => void;
  /** Builder preview: hide Paid in Full until the draft has items. */
  draft?: boolean;
  isAuthenticated?: boolean;
}

export const ReceiptPreview: React.FC<ReceiptPreviewProps> = ({
  data,
  ref,
  showQr = false,
  variant = "priced",
  onVariantChange,
  draft = false,
  isAuthenticated = false,
}) => {
  const model = useMemo(() => receiptDataToCardModel(data), [data]);
  const isGift = variant === "gift" && data.includeGiftReceipt === true;

  const portalOrigin = usePortalPublicOrigin();
  const dynamicQrUrl = useMemo(() => {
    const token = data.qrCodeToken?.trim();
    if (token) return `${portalOrigin}/receipt/${token}`;
    const existing = data.qrUrl?.trim();
    if (existing) return rewritePortalUrl(existing, portalOrigin);
    return "";
  }, [data.qrUrl, data.qrCodeToken, portalOrigin]);

  const giftQrUrl = useMemo(() => {
    const token = data.giftQrToken?.trim();
    if (token) return `${portalOrigin}/receipt/${token}`;
    const existing = data.giftUrl?.trim();
    if (existing) return rewritePortalUrl(existing, portalOrigin);
    return "";
  }, [data.giftUrl, data.giftQrToken, portalOrigin]);

  const qrValue = isGift ? giftQrUrl : dynamicQrUrl;
  const showThisQr = isGift ? !!giftQrUrl : showQr && !!dynamicQrUrl;

  const footerSlot = (
    <div className="w-full">
      {showThisQr ? (
        <div className="flex flex-col items-end gap-2">
          <p className="text-[10px] font-medium text-slate-500">
            {isGift
              ? "Scan to view gift receipt"
              : "Scan to view receipt or start a return"}
          </p>
          <div className="shrink-0 rounded-lg border border-slate-200 bg-white p-2">
            <QRCodeSVG
              value={qrValue}
              size={80}
              level="M"
              fgColor="#18181b"
            />
          </div>
        </div>
      ) : isGift ? (
        <p className="text-right text-[10px] font-medium leading-snug text-slate-400">
          Gift link is created when you generate this receipt.
        </p>
      ) : (
        <div className="ml-auto flex h-[96px] w-[96px] shrink-0 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-2">
          <div className="grid grid-cols-3 gap-0.5 opacity-20">
            {Array.from({ length: 9 }).map((_, i) => (
              <div
                key={i}
                className={`h-2 w-2 rounded-[2px] bg-slate-400 ${[0, 2, 6, 8].includes(i) ? "opacity-100" : "opacity-40"}`}
              />
            ))}
          </div>
          <p className="text-center text-[8px] font-medium uppercase leading-tight tracking-wide text-slate-400">
            {isAuthenticated ? (
              <>
                QR appears
                <br />
                after you generate
              </>
            ) : (
              <>
                QR on
                <br />
                sign in
              </>
            )}
          </p>
        </div>
      )}
    </div>
  );

  return (
    <div className="custom-scrollbar flex h-full w-full flex-col items-center overflow-auto overscroll-contain p-8">
      {data.includeGiftReceipt && onVariantChange ? (
        <div className="mb-4 flex shrink-0 rounded-full bg-white p-1 shadow-sm ring-1 ring-slate-200 dark:bg-white/10 dark:ring-white/10">
          {(
            [
              ["priced", "Priced"],
              ["gift", "Gift"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => onVariantChange(value)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
                (isGift ? "gift" : "priced") === value
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "text-slate-500 dark:text-white/60"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}
      {/*
          Wrapper for Screenshot Capture.
          We use id="receipt-capture-target" to identify this specific DOM node.
          The padding ensures the shadow is captured.
      */}
      <div id="receipt-capture-target" ref={ref} className="rounded-[24px] p-4">
        <div className="relative my-auto flex w-full min-w-[320px] max-w-[380px] flex-col filter drop-shadow-[0_20px_25px_rgba(0,0,0,0.25)] transition-all duration-300">
          <ReceiptCard
            model={model}
            footerSlot={footerSlot}
            variant={isGift ? "gift" : "priced"}
            hidePaymentStatus={draft && data.items.length === 0}
          />
        </div>
      </div>
    </div>
  );
};
