"use client";

import { useExpandableScreen } from "@/components/ui/expandable-screen";
import { trackCtaClick } from "@/lib/analytics";
import { cn } from "@/lib/utils";

export function ReceiptFormTrigger({
  className,
  onBeforeOpen,
}: {
  className?: string;
  onBeforeOpen?: () => void;
}) {
  const { expand, isExpanded } = useExpandableScreen();

  if (isExpanded) return null;

  return (
    <button
      type="button"
      onClick={() => {
        onBeforeOpen?.();
        trackCtaClick("create_receipt_open");
        expand();
      }}
      className={cn(
        "rounded-full bg-primary px-6 py-3 font-semibold text-white ring-1 ring-black/10 transition-colors hover:bg-[#10365F]",
        className,
      )}
    >
      Create Receipt
    </button>
  );
}
