"use client";
import {
  ExpandableScreen,
  ExpandableScreenContent,
  ExpandableScreenTrigger,
} from "@/components/ui/expandable-screen";
import { ReceiptCent, Loader2, LogIn, Save } from "lucide-react";
import { ReceiptPreview } from "./receipt-preview";
import { INITIAL_RECEIPT_DATA, ReceiptData } from "@/types";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { retailerQueryOptions } from "@/lib/queries/retailer";
import { ReceiptForm } from "./receipt-form";
import html2canvas from "html2canvas-pro";
import ConversionDialog from "./conversion-dialog";
import { MobileWizard } from "./form-mobile";
import Image from "next/image";
import Link from "next/link";
import { generateReceipt, ActionState } from "./actions";
import { draftPayableTotal } from "@/lib/loyalty-redeem";
import { useStores } from "@/hooks/use-stores";
import { trackCtaClick } from "@/lib/analytics";
import type { ReceiptPriceVariant } from "@/lib/receipt-price-variant";

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const LS_KEY = "sr_drafts";
const MAX_DRAFTS = 20;
const RECEIPT_IDEMPOTENCY_STORAGE_KEY = "sr_receipt_idempotency_key";

function subscribeToNothing() {
  return () => {};
}

function getClientMountedSnapshot() {
  return true;
}

function getServerMountedSnapshot() {
  return false;
}

function readStoredReceiptKey(): string | null {
  try {
    return sessionStorage.getItem(RECEIPT_IDEMPOTENCY_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredReceiptKey(key: string | null) {
  try {
    if (key) sessionStorage.setItem(RECEIPT_IDEMPOTENCY_STORAGE_KEY, key);
    else sessionStorage.removeItem(RECEIPT_IDEMPOTENCY_STORAGE_KEY);
  } catch {
    // sessionStorage may be unavailable in private browsing.
  }
}

const initialActionState: ActionState = { success: false, message: "" };

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function saveToLocalStorage(receipt: ReceiptData) {
  try {
    const raw = localStorage.getItem(LS_KEY);
    const drafts: ReceiptData[] = raw ? JSON.parse(raw) : [];
    // Prepend newest, cap at MAX_DRAFTS
    const updated = [
      { ...receipt, savedAt: new Date().toISOString() } as ReceiptData,
      ...drafts,
    ].slice(0, MAX_DRAFTS);
    localStorage.setItem(LS_KEY, JSON.stringify(updated));
  } catch {
    // Storage might be full or disabled — silently ignore
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export default function ReceiptFormScreen({
  isAuthenticated,
  layoutId = "cta-card",
  showTrigger = true,
  presentation = "overlay",
  initialDate,
  children,
}: {
  isAuthenticated: boolean;
  layoutId?: string;
  showTrigger?: boolean;
  presentation?: "overlay" | "page";
  initialDate?: string;
  children?: ReactNode;
}) {
  const [data, setData] = useState<ReceiptData>(() => ({
    ...INITIAL_RECEIPT_DATA,
    date: initialDate ?? INITIAL_RECEIPT_DATA.date,
  }));
  const [showConversionDialog, setShowConversionDialog] = useState(false);
  const [previewVariant, setPreviewVariant] =
    useState<ReceiptPriceVariant>("priced");
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string>("");
  const [guestSaved, setGuestSaved] = useState(false);
  const receiptRef = useRef<HTMLDivElement>(null);
  const idempotencyKeyRef = useRef<string | null>(null);
  const [generateLocked, setGenerateLocked] = useState(false);
  const hasMounted = useSyncExternalStore(
    subscribeToNothing,
    getClientMountedSnapshot,
    getServerMountedSnapshot,
  );

  const {
    stores,
    isLoading: storesQueryLoading,
    isError: storesError,
    refetch: refetchStores,
  } = useStores(isAuthenticated);
  // Query cache can differ between SSR and the first client render.
  // Keep the store picker on the loading state until after mount.
  const storesLoading = !hasMounted || storesQueryLoading;
  const userStores = hasMounted ? stores : [];
  const onRetryStores = () => {
    void refetchStores();
  };

  const { data: retailer } = useQuery({
    ...retailerQueryOptions,
    enabled: isAuthenticated,
  });
  const hydratedRetailerProfile = useRef(false);
  useEffect(() => {
    if (!isAuthenticated || !retailer || hydratedRetailerProfile.current) return;
    hydratedRetailerProfile.current = true;
    setData((prev) => ({
      ...prev,
      // Brand / trading name belongs on the receipt header — not the location name.
      storeName: retailer.name?.trim() || prev.storeName,
      logoUrl: retailer.logoUrl?.trim() ?? "",
      companyName: retailer.companyName ?? prev.companyName,
      website: retailer.website ?? prev.website,
    }));
  }, [isAuthenticated, retailer]);

  // Keep amount paid synced to the payable total until the retailer edits it.
  useEffect(() => {
    if (data.amountPaidTouched) return;
    const rounded = draftPayableTotal(data);
    if (Math.round(data.amountPaid * 100) === Math.round(rounded * 100)) return;
    setData((prev) => ({ ...prev, amountPaid: rounded }));
  }, [
    data.items,
    data.redeemRewards,
    data.loyaltyDiscount,
    data.amountPaidTouched,
    data.amountPaid,
  ]);

  useEffect(() => {
    idempotencyKeyRef.current = readStoredReceiptKey();
  }, []);

  const ensureReceiptKey = () => {
    if (idempotencyKeyRef.current) return idempotencyKeyRef.current;
    const key = crypto.randomUUID();
    idempotencyKeyRef.current = key;
    writeStoredReceiptKey(key);
    return key;
  };

  const beginGenerate = () => {
    ensureReceiptKey();
    setGenerateLocked(true);
    setPreviewVariant("priced");
  };

  // ── Server action (authenticated only) ──────────────────────────────────
  const [state, formAction, pending] = useActionState(
    (prev: ActionState, formData: FormData) => {
      const key = ensureReceiptKey();
      setGenerateLocked(true);
      return generateReceipt(data, key, prev, formData);
    },
    initialActionState,
  );
  const generating = pending || generateLocked;

  const shownPreviewVariant: ReceiptPriceVariant =
    data.includeGiftReceipt && previewVariant === "gift" ? "gift" : "priced";

  // When server action succeeds: update qr fields then capture the priced receipt.
  useEffect(() => {
    if (state.success) {
      if (state.qrCodeToken || state.qrUrl || state.giftUrl) {
        setData((prev) => ({
          ...prev,
          qrCodeToken: state.qrCodeToken ?? prev.qrCodeToken,
          qrUrl: state.qrUrl ?? prev.qrUrl,
          giftQrToken: state.giftQrToken ?? prev.giftQrToken,
          giftUrl: state.giftUrl ?? prev.giftUrl,
        }));
      }
      // Wait a frame after state flush so the preview QR is painted before capture.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => captureReceipt());
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  useEffect(() => {
    if (pending || state.success || !state.message) return;
    if (!state.retryable) {
      idempotencyKeyRef.current = null;
      writeStoredReceiptKey(null);
    }
    setGenerateLocked(false);
  }, [pending, state]);

  useEffect(() => {
    if (!showConversionDialog) return;
    idempotencyKeyRef.current = null;
    writeStoredReceiptKey(null);
    setGenerateLocked(false);
  }, [showConversionDialog]);

  // ── Guest: save to localStorage ──────────────────────────────────────────
  const handleGuestSave = () => {
    trackCtaClick("save_download");
    saveToLocalStorage(data);
    setGuestSaved(true);
    // Capture snapshot as download regardless (no QR code in it)
    captureReceipt();
    setTimeout(() => setGuestSaved(false), 3000);
  };

  // ── Canvas capture ───────────────────────────────────────────────────────
  const captureReceipt = async () => {
    if (!receiptRef.current || !html2canvas) {
      console.error("Capture target or library not found");
      setGenerateLocked(false);
      return;
    }
    try {
      const canvas = await html2canvas(receiptRef.current, {
        scale: 2,
        backgroundColor: null,
        logging: false,
        useCORS: true,
      });
      const imgData = canvas.toDataURL("image/png");
      setGeneratedImageUrl(imgData);
      setShowConversionDialog(true);
    } catch (err) {
      console.error("Download failed:", err);
      setGenerateLocked(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Render helpers
  // ─────────────────────────────────────────────────────────────────────────

  /** Guest CTA banner shown at the top of the form panel */
  const GuestBanner = (
    <div className="flex text-left items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-500/20 dark:bg-amber-500/10">
      <p className="text-xs text-amber-700 dark:text-amber-300">
        <span className="font-semibold">You&apos;re not signed in.</span>{" "}
        Receipts will be saved locally on this device only. Sign in to unlock
        full features, QR codes, and cloud sync.
      </p>
      <Link
        href="/login"
        onClick={() =>
          trackCtaClick("sign_in_from_guest_banner", { destination: "login" })
        }
        className="flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-400"
      >
        <LogIn size={12} />
        Sign In
      </Link>
    </div>
  );

  /** Action bar button (changes based on auth state) */
  const ActionButton = isAuthenticated ? (
    // Authenticated: submit to server action
    <form
      action={formAction}
      className="w-full"
      onSubmit={() => {
        beginGenerate();
        trackCtaClick("generate_receipt");
      }}
    >
      <button
        type="submit"
        disabled={generating}
        className="group w-full flex flex-1 items-center justify-center gap-2 rounded-xl bg-linear-to-b from-blue-600 to-blue-700 py-2.5 text-sm font-semibold text-white shadow-[0_18px_45px_rgba(37,99,235,0.28)] ring-1 ring-black/5 transition-transform duration-150 hover:from-blue-500 hover:to-blue-700 active:scale-[0.97] motion-reduce:active:scale-100 disabled:opacity-60 disabled:cursor-not-allowed dark:from-blue-500 dark:ring-white/10 dark:hover:from-blue-400"
      >
        {generating ? (
          <>
            <Loader2 size={16} className="animate-spin opacity-95" />
            Generating…
          </>
        ) : (
          <>
            <ReceiptCent size={16} className="opacity-95" />
            Generate Receipt
          </>
        )}
      </button>
    </form>
  ) : (
    // Guest: save to localStorage + capture
    <button
      type="button"
      onClick={handleGuestSave}
      className="group flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 transition-all hover:bg-slate-200 active:scale-[0.99] disabled:opacity-60 dark:border-white/10 dark:bg-white/5 dark:text-white/80 dark:ring-white/10 dark:hover:bg-white/10"
    >
      {guestSaved ? (
        <>
          <Save size={16} className="text-green-500" />
          Saved to device!
        </>
      ) : (
        <>
          <Save size={16} />
          Save & Download
        </>
      )}
    </button>
  );

  // ─────────────────────────────────────────────────────────────────────────
  // JSX
  // ─────────────────────────────────────────────────────────────────────────

  const builder = (
        <>
          {/* ── Mobile wizard ── */}
          <MobileWizard
            data={data}
            ref={receiptRef}
            onChange={setData}
            formAction={formAction}
            pending={pending}
            generateLocked={generateLocked}
            onGenerateStart={beginGenerate}
            actionState={state}
            isAuthenticated={isAuthenticated}
            onGuestSave={handleGuestSave}
            guestSaved={guestSaved}
            userStores={userStores}
            storesLoading={storesLoading}
            previewVariant={shownPreviewVariant}
            onPreviewVariantChange={setPreviewVariant}
            storesError={storesError}
            onRetryStores={onRetryStores}
          />

          {/* ── Desktop layout ── */}
          <div className="relative hidden h-full w-full overflow-hidden md:flex">
            {/* Background atmosphere */}
            <div className="pointer-events-none absolute inset-0 hidden bg-[radial-gradient(1200px_circle_at_20%_0%,rgba(59,130,246,0.18),transparent_50%),radial-gradient(900px_circle_at_80%_10%,rgba(99,102,241,0.12),transparent_55%),radial-gradient(800px_circle_at_50%_100%,rgba(255,255,255,0.04),transparent_55%)] dark:block" />
            <div
              className="pointer-events-none absolute inset-0 opacity-20 hidden dark:block"
              style={{
                backgroundImage:
                  "radial-gradient(rgba(255,255,255,0.18) 1px, transparent 1px)",
                backgroundSize: "28px 28px",
              }}
            />

            <div className="relative z-10 flex h-full w-full min-w-0 gap-6 p-6 lg:p-8">
              {/* Left Panel: Configuration */}
              <div className="flex h-full w-[520px] max-w-[46%] min-w-0 flex-col overflow-hidden rounded-3xl bg-white ring-1 ring-slate-200 backdrop-blur dark:bg-white/4 dark:ring-white/10">
                {/* Header */}
                <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-5 dark:border-white/10">
                  <div className="flex items-center gap-2.5">
                    <Image
                      src="/logo.jpg"
                      alt="SafeReceipts Logo"
                      width={24}
                      height={24}
                    />
                    <div className="leading-tight">
                      <div className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
                        SafeReceipts
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-white/60">
                        Receipt builder
                      </div>
                    </div>
                  </div>
                </header>

                {/* Guest banner */}
                {!isAuthenticated && (
                  <div className="shrink-0 p-4 pb-0">{GuestBanner}</div>
                )}

                {/* Form */}
                <div className="min-h-0 flex-1">
                  <ReceiptForm
                    data={data}
                    onChange={setData}
                    actionState={state}
                    isAuthenticated={isAuthenticated}
                    userStores={userStores}
                    storesLoading={storesLoading}
                    storesError={storesError}
                    onRetryStores={onRetryStores}
                  />
                </div>

                {/* Action Bar */}
                <div className="shrink-0 border-t border-slate-200 p-4 dark:border-white/10">
                  {state.message && !state.success && (
                    <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400">
                      {state.message}
                    </div>
                  )}
                  <div className="flex gap-3 ">{ActionButton}</div>
                </div>
              </div>

              {/* Right Panel: Preview */}
              <div className="relative flex h-full min-w-0 flex-1 overflow-hidden rounded-3xl bg-slate-100 ring-1 ring-slate-200 dark:bg-linear-to-b dark:from-white/6 dark:to-white/2 dark:ring-white/10">
                <div className="pointer-events-none absolute top-[-18%] right-[-10%] h-[620px] w-[620px] rounded-full bg-blue-500/10 blur-[120px] hidden dark:block" />
                <div className="pointer-events-none absolute bottom-[-12%] left-[8%] h-[520px] w-[520px] rounded-full bg-indigo-500/10 blur-[110px] hidden dark:block" />
                <div className="relative h-full w-full min-w-0">
                  <ReceiptPreview
                    data={data}
                    ref={receiptRef}
                    variant={shownPreviewVariant}
                    onVariantChange={setPreviewVariant}
                    draft
                    isAuthenticated={isAuthenticated}
                    showQr={
                      isAuthenticated &&
                      !!(data.qrCodeToken?.trim() || data.qrUrl?.trim())
                    }
                  />
                </div>
              </div>
            </div>
          </div>

          {showConversionDialog && (
            <ConversionDialog
              onClose={() => setShowConversionDialog(false)}
              imgUrl={generatedImageUrl}
              qrCodeToken={data.qrCodeToken?.trim() || undefined}
              receiptData={data}
              storeCatalog={userStores.find((s) => s.id === data.storeId)?.storeCatalog || []}
            />
          )}
        </>
  );

  if (presentation === "page") {
    return (
      <ExpandableScreen
        defaultExpanded
        lockScroll={false}
        layoutId={layoutId}
        animationDuration={0}
      >
        <div className="flex h-[calc(100dvh-var(--header-height))] min-h-[640px] flex-col bg-slate-50 text-slate-900 dark:bg-[#050B16] dark:text-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-white/10">
            <Link
              href="/dashboard/receipts"
              className="inline-flex min-h-11 items-center text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-white/70 dark:hover:text-white"
            >
              Back to receipts
            </Link>
          </div>
          <div className="min-h-0 flex-1 overflow-hidden">{builder}</div>
        </div>
      </ExpandableScreen>
    );
  }

  return (
    <ExpandableScreen
      layoutId={layoutId}
      triggerRadius="100px"
      contentRadius="24px"
      animationDuration={0.3}
    >
      {children}
      {showTrigger ? (
        <ExpandableScreenTrigger
          onOpen={() => trackCtaClick("create_receipt_open")}
          className="rounded-full bg-primary px-6 py-3 font-semibold text-white  ring-1 ring-black/10 transition-colors hover:bg-[#10365F]"
        >
          Create Receipt
        </ExpandableScreenTrigger>
      ) : null}

      <ExpandableScreenContent
        className="bg-slate-50 text-slate-900 shadow-2xl ring-1 ring-slate-200 dark:bg-[#050B16] dark:text-white dark:ring-white/10"
        closeButtonClassName="text-slate-500 bg-slate-100 hover:bg-slate-200 ring-1 ring-slate-200 backdrop-blur dark:text-white dark:bg-white/5 dark:hover:bg-white/10 dark:ring-white/10"
      >
        {builder}
      </ExpandableScreenContent>
    </ExpandableScreen>
  );
}
