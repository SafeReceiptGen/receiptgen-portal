"use client";

import Link from "next/link";
import { RotateCcw } from "lucide-react";

export function StorePickerStatus({
  storesLoading,
  storesError,
  storeCount,
  onRetryStores,
  loadingLabel,
}: {
  storesLoading: boolean;
  storesError: boolean;
  storeCount: number;
  onRetryStores?: () => void;
  loadingLabel: string;
}) {
  if (storesLoading) {
    return (
      <div className="flex items-center gap-2 text-xs text-slate-400 dark:text-white/35">
        <div className="h-3 w-3 animate-spin rounded-full border border-current border-t-transparent" />
        {loadingLabel}
      </div>
    );
  }

  if (storesError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
        <p>Could not load stores.</p>
        {onRetryStores ? (
          <button
            type="button"
            onClick={onRetryStores}
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold underline-offset-2 hover:underline"
          >
            <RotateCcw size={12} />
            Retry
          </button>
        ) : null}
      </div>
    );
  }

  if (storeCount === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 px-4 py-3 text-sm text-slate-500 dark:border-white/10 dark:text-white/50">
        No stores yet.{" "}
        <Link
          href="/dashboard/stores/new"
          className="font-medium text-blue-600 underline-offset-2 hover:underline dark:text-blue-400"
        >
          Create a store
        </Link>{" "}
        before issuing a receipt.
      </p>
    );
  }

  return null;
}
