"use client";

import { useMemo, useSyncExternalStore, type RefObject } from "react";
import { createPortal } from "react-dom";
import html2canvas from "html2canvas-pro";
import { QRCodeSVG } from "qrcode.react";
import { ReceiptCard } from "@/components/receipt/receipt-card";
import { receiptDataToCardModel } from "@/lib/receipt-card-model";
import type { ReceiptData } from "@/types";

export function giftReceiptImageFilename(receiptNumber: string) {
  const safe = receiptNumber.trim() || "receipt";
  return `GiftReceipt-${safe}.png`;
}

export async function downloadGiftReceiptImage(
  node: HTMLElement,
  receiptNumber: string,
) {
  const canvas = await html2canvas(node, {
    scale: 2,
    backgroundColor: null,
    logging: false,
    useCORS: true,
  });
  const link = document.createElement("a");
  link.download = giftReceiptImageFilename(receiptNumber);
  link.href = canvas.toDataURL("image/png");
  link.click();
}

/** Off-screen gift card used for the PNG download. Includes the gift QR when a link exists. */
export function GiftReceiptImageCapture({
  data,
  shareUrl,
  captureRef,
}: {
  data: ReceiptData;
  shareUrl: string;
  captureRef: RefObject<HTMLDivElement | null>;
}) {
  const model = useMemo(() => receiptDataToCardModel(data), [data]);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  if (!mounted) return null;

  return createPortal(
    <div
      className="pointer-events-none fixed left-[-10000px] top-0"
      aria-hidden
    >
      <div ref={captureRef} className="rounded-[24px] p-4">
        <div className="relative flex w-[380px] min-w-[320px] flex-col">
          <ReceiptCard
            model={model}
            variant="gift"
            footerSlot={
              shareUrl ? (
                <div className="flex w-full flex-col items-end gap-2">
                  <p className="text-[10px] font-medium text-slate-500">
                    Scan to view gift receipt
                  </p>
                  <div className="shrink-0 rounded-lg border border-slate-200 bg-white p-2">
                    <QRCodeSVG
                      value={shareUrl}
                      size={80}
                      level="M"
                      fgColor="#18181b"
                    />
                  </div>
                </div>
              ) : null
            }
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
