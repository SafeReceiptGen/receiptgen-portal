"use client";

import { ReceiptFormTrigger } from "@/components/form/receipt-form-trigger";
import { useSidebar } from "@/components/ui/sidebar";

export function DashboardHeaderReceiptCta() {
  const { setOpenMobile } = useSidebar();

  return (
    <div className="ml-auto md:hidden">
      <ReceiptFormTrigger
        className="px-3 py-1.5 text-sm"
        onBeforeOpen={() => setOpenMobile(false)}
      />
    </div>
  );
}
