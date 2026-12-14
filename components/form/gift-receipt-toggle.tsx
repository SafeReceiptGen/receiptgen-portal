"use client";

type GiftReceiptToggleProps = {
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
};

export function GiftReceiptToggle({
  checked,
  onCheckedChange,
}: GiftReceiptToggleProps) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-white/4">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-900 dark:text-white">
          Include gift receipt
        </p>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-white/50">
          Also create a price-free copy with the items, date, and receipt
          number. A shareable gift link is created when you generate while
          signed in.
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label="Include gift receipt"
        onClick={() => onCheckedChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors ${
          checked ? "bg-blue-600" : "bg-slate-200 dark:bg-white/15"
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}
