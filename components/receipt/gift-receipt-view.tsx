"use client";

import { useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Check, Copy, Download, ImageIcon } from "lucide-react";
import { ReceiptCard } from "@/components/receipt/receipt-card";
import {
  downloadGiftReceiptImage,
  GiftReceiptImageCapture,
} from "@/components/receipt/gift-receipt-image";
import type { GiftVerifiedReceipt } from "@/lib/api";
import { giftVerifiedToReceiptData } from "@/lib/gift-receipt";
import { receiptDataToCardModel } from "@/lib/receipt-card-model";
import { downloadReceiptPdf } from "@/lib/receipt-pdf-download";

type GiftReceiptViewProps = {
  receipt: GiftVerifiedReceipt;
  shareUrl: string;
};

export function GiftReceiptView({ receipt, shareUrl }: GiftReceiptViewProps) {
  const receiptData = giftVerifiedToReceiptData(receipt, shareUrl);
  const model = receiptDataToCardModel(receiptData);
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);
  const imageCaptureRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [downloadKind, setDownloadKind] = useState<"image" | "pdf" | null>(
    null,
  );
  const downloading = downloadKind !== null;

  const copyLink = () => {
    void navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const downloadPdf = async () => {
    if (downloading) return;
    setDownloadKind("pdf");
    try {
      await downloadReceiptPdf(receiptData, {
        qrDataUrl: qrCanvasRef.current?.toDataURL("image/png"),
        showQr: true,
        variant: "gift",
      });
    } catch (error) {
      console.error("Failed to generate gift receipt PDF", error);
    } finally {
      setDownloadKind(null);
    }
  };

  const downloadImage = async () => {
    if (downloading || !imageCaptureRef.current) return;
    setDownloadKind("image");
    try {
      await downloadGiftReceiptImage(
        imageCaptureRef.current,
        receipt.receiptNumber,
      );
    } catch (error) {
      console.error("Failed to generate gift receipt image", error);
    } finally {
      setDownloadKind(null);
    }
  };

  return (
    <>
      <ReceiptCard model={model} variant="gift" />
      <GiftReceiptImageCapture
        data={receiptData}
        shareUrl={shareUrl}
        captureRef={imageCaptureRef}
      />
      <div className="hidden" aria-hidden>
        <QRCodeCanvas
          value={shareUrl}
          size={160}
          level="M"
          fgColor="#18181b"
          ref={qrCanvasRef}
        />
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-slate-200/80 bg-white/95 px-4 pb-safe pt-4 shadow-[0_-8px_30px_-15px_rgba(0,0,0,0.1)] backdrop-blur-xl dark:border-white/10 dark:bg-[#071427]/95">
        <div className="mx-auto flex max-w-lg flex-col gap-3 pb-4">
          <div>
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              Share gift receipt
            </p>
            <p className="mt-0.5 text-[10px] leading-snug text-slate-400 dark:text-white/40">
              Copy the link, or download an image or PDF.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={copyLink}
              className="flex flex-1 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
            >
              {copied ? (
                <Check size={16} className="text-emerald-600" />
              ) : (
                <Copy size={16} />
              )}
              {copied ? "Copied" : "Copy link"}
            </button>
            <button
              type="button"
              onClick={() => void downloadImage()}
              disabled={downloading}
              className="flex flex-1 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-900 disabled:opacity-60 dark:border-white/10 dark:bg-white/5 dark:text-white"
            >
              <ImageIcon size={16} />
              {downloadKind === "image" ? "Preparing…" : "Image"}
            </button>
            <button
              type="button"
              onClick={() => void downloadPdf()}
              disabled={downloading}
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-slate-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60 dark:bg-white dark:text-slate-900"
            >
              <Download size={16} />
              {downloadKind === "pdf" ? "Preparing…" : "PDF"}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
